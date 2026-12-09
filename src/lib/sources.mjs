// Snapshot source resolution: frozen demo snapshot vs live CoinGecko Pro + Solana RPC.
// Runtime-safe for Cloudflare Workers: static imports only, arrow-wrapped fetch,
// Cache API with a 120s TTL, and graceful degradation to the frozen snapshot.

import { SNAPSHOT } from './snapshot-data.mjs';
import { buildSnapshot } from './normalize.mjs';
import { buildAnalytics } from './analytics.mjs';

const CG_BASE = 'https://pro-api.coingecko.com/api/v3';
const DEFAULT_RPC = 'https://api.mainnet-beta.solana.com';
const SUPPLY_RPC_FALLBACKS = [
  'https://api.mainnet-beta.solana.com',
  'https://solana.api.pocket.network',
  'https://solana-rpc.publicnode.com',
];
const CACHE_TTL_SECONDS = 120;
const CORE_CACHE_KEY = 'live-core-v3';
const FETCH_TIMEOUT_MS = 9000;

const ENTITIES = [
  ['forward-industries', 'Forward Industries', 'FWDI.US'],
  ['defi-dev', 'DeFi Development Corp.', 'DFDV.US'],
  ['upexi', 'Upexi', 'UPXI.US'],
  ['solana-company', 'Solana Company', 'HSDT.US'],
  ['galaxy-digital-holdings-ltd', 'Galaxy Digital Holdings Ltd', 'GLXY.US'],
  ['yueda-digital-holding', 'Yueda Digital Holding', 'YDKG.US'],
  ['sol-strategies', 'SOL Strategies', 'HODL.CN'],
  ['bitgo-holdings', 'BitGo Holdings', 'BTGO.US'],
];

const fetchImpl = (...args) => globalThis.fetch(...args);

async function getJson(url, { headers = {}, timeout = FETCH_TIMEOUT_MS } = {}) {
  const res = await fetchImpl(url, {
    headers: { accept: 'application/json', ...headers },
    signal: AbortSignal.timeout(timeout),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function cachedJson(cache, key, producer) {
  if (!cache) return producer();
  const cacheKey = new Request(`https://soltreasury.cache/${key}`, { method: 'GET' });
  try {
    const hit = await cache.match(cacheKey);
    if (hit) {
      const body = await hit.json();
      if (body && body.__ok) return body.data;
    }
  } catch {
    /* cache read is best-effort */
  }
  const data = await producer();
  try {
    await cache.put(
      cacheKey,
      new Response(JSON.stringify({ __ok: true, data }), {
        headers: {
          'content-type': 'application/json',
          'cache-control': `public, max-age=${CACHE_TTL_SECONDS}`,
        },
      }),
    );
  } catch {
    /* cache write is best-effort */
  }
  return data;
}

export function demoAnalytics() {
  const analytics = buildAnalytics(SNAPSHOT);
  analytics.mode = 'demo';
  analytics.notice = null;
  analytics.live = { attempted: false, ok: true, degraded: false, error: null };
  return analytics;
}

export async function liveAnalytics(env = {}, ctx = {}) {
  const apiKey = String(env.COINGECKO_API_KEY ?? '').trim();
  const rpcUrl = String(env.SOLANA_RPC_URL ?? DEFAULT_RPC).trim() || DEFAULT_RPC;
  if (!apiKey) {
    const analytics = demoAnalytics();
    analytics.mode = 'live';
    analytics.live = { attempted: false, ok: false, degraded: true, error: 'COINGECKO_API_KEY is not configured' };
    analytics.notice = 'Live mode is not configured on this deployment. Showing the frozen CoinGecko snapshot captured at ' + analytics.captured_at + '.';
    return analytics;
  }

  const cache = typeof caches !== 'undefined' && caches?.default ? caches.default : null;
  const cgHeaders = { 'x-cg-pro-api-key': apiKey };

  const rpc = async (method, params, urls = [rpcUrl, 'https://solana-rpc.publicnode.com']) => {
    let lastErr = null;
    for (const u of urls) {
      try {
        const res = await fetchImpl(u, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
          signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        });
        if (!res.ok) { lastErr = new Error(`RPC HTTP ${res.status}`); continue; }
        const body = await res.json();
        if (body?.error) { lastErr = new Error(body.error.message || 'RPC error'); continue; }
        return body;
      } catch (e) {
        lastErr = e;
      }
    }
    throw lastErr || new Error('RPC unavailable');
  };

  const supplyRpcUrls = [...new Set([rpcUrl, ...SUPPLY_RPC_FALLBACKS])];
  const supplyCacheKey = CORE_CACHE_KEY + '-supply-' + supplyRpcUrls.join('|');
  let supplyFallback = null;

  try {
    const [solanaTreasury, bitcoinTreasury, ethereumTreasury, prices, marketChart, supply, inflation, epoch] =
      await cachedJson(cache, supplyCacheKey, async () => {
        // Wave 1: 5 CoinGecko Pro endpoints (within CF Workers 6-connection budget)
        const [a, b, c, d, e] = await Promise.all([
          getJson(`${CG_BASE}/companies/public_treasury/solana`, { headers: cgHeaders }),
          getJson(`${CG_BASE}/companies/public_treasury/bitcoin`, { headers: cgHeaders }),
          getJson(`${CG_BASE}/companies/public_treasury/ethereum`, { headers: cgHeaders }),
          getJson(`${CG_BASE}/simple/price?ids=solana,bitcoin,ethereum&vs_currencies=usd&include_24hr_change=true&include_market_cap=true`, { headers: cgHeaders }),
          getJson(`${CG_BASE}/coins/solana/market_chart?vs_currency=usd&days=90&interval=daily`, { headers: cgHeaders }),
        ]);
        // Wave 2: Solana Mainnet RPC with resilient fallback per method
        const [fRes, gRes, hRes] = await Promise.allSettled([
          rpc('getSupply', [{ excludeNonCirculatingAccountsList: true }], supplyRpcUrls),
          rpc('getInflationRate', []),
          rpc('getEpochInfo', [{ commitment: 'confirmed' }]),
        ]);
        const h = hRes.status === 'fulfilled' ? hRes.value : { result: { absoluteSlot: SNAPSHOT.solana.slot, blockHeight: SNAPSHOT.solana.block_height, epoch: SNAPSHOT.solana.epoch, slotIndex: SNAPSHOT.solana.slot_index, slotsInEpoch: SNAPSHOT.solana.slots_in_epoch } };
        const g = gRes.status === 'fulfilled' ? gRes.value : { result: { epoch: SNAPSHOT.solana.epoch, total: SNAPSHOT.solana.inflation_rate } };
        let f;
        if (fRes.status === 'fulfilled') {
          f = fRes.value;
        } else {
          // Fallback to live CoinGecko Pro /coins/solana market_data supply when public RPCs rate-limit/block getSupply from edge IPs
          try {
            const coinMeta = await getJson(
              `${CG_BASE}/coins/solana?localization=false&tickers=false&market_data=true&community_data=false&developer_data=false&sparkline=false`,
              { headers: cgHeaders },
            );
            const circ = Number(coinMeta?.market_data?.circulating_supply);
            const tot = Number(coinMeta?.market_data?.total_supply);
            if (Number.isFinite(circ) && circ > 0 && Number.isFinite(tot) && tot >= circ) {
              f = {
                result: {
                  value: {
                    circulating: Math.round(circ * 1e9),
                    total: Math.round(tot * 1e9),
                    nonCirculating: Math.round((tot - circ) * 1e9),
                  },
                },
                _source: 'coingecko-pro:/coins/solana',
              };
            } else {
              throw new Error('CoinGecko /coins/solana missing circulating_supply/total_supply');
            }
          } catch (cgErr) {
            const attempted = supplyRpcUrls.join(', ');
            const reason = String(fRes.reason?.message ?? fRes.reason ?? 'unknown error').slice(0, 160);
            supplyFallback = `Live Solana getSupply failed across ${attempted}: ${reason}. The cached response may include frozen snapshot supply; check live.degraded and notice.`;
            throw new Error(`getSupply failed across all ${supplyRpcUrls.length} RPC endpoints (${reason}) and CoinGecko supply fallback (${String(cgErr?.message ?? cgErr).slice(0, 80)})`);
          }
        }
        return [a, b, c, d, e, f, g, h];
      });

    if (!Array.isArray(solanaTreasury?.companies) || solanaTreasury.companies.length === 0) {
      throw new Error('CoinGecko returned no Solana treasury companies');
    }

    // Wave 3 & 4: 8 primary-filing feeds in waves of 4 (CF Workers safe)
    const txWave1 = await Promise.allSettled(
      ENTITIES.slice(0, 4).map(([slug]) =>
        getJson(`${CG_BASE}/public_treasury/${slug}/transaction_history?coin_ids=solana&per_page=10`, { headers: cgHeaders }),
      ),
    );
    const txWave2 = await Promise.allSettled(
      ENTITIES.slice(4).map(([slug]) =>
        getJson(`${CG_BASE}/public_treasury/${slug}/transaction_history?coin_ids=solana&per_page=10`, { headers: cgHeaders }),
      ),
    );
    const txSettled = [...txWave1, ...txWave2];

    const transactions = {};
    const failures = [];
    txSettled.forEach((result, i) => {
      const [slug, name, symbol] = ENTITIES[i];
      if (result.status === 'fulfilled') {
        transactions[slug] = { company: name, symbol, transactions: Array.isArray(result.value?.transactions) ? result.value.transactions : [] };
      } else {
        failures.push(slug);
        transactions[slug] = { company: name, symbol, transactions: [] };
      }
    });

    const snapshot = buildSnapshot({
      capturedAt: new Date().toISOString(),
      solanaTreasury,
      bitcoinTreasury,
      ethereumTreasury,
      prices,
      marketChart,
      transactions,
      rpc: { supply, inflation, epoch },
      sourceNotes: failures.length ? [`Unavailable filing feeds at live fetch: ${failures.join(', ')}`] : [],
    });

    const analytics = buildAnalytics(snapshot);
    analytics.mode = 'live';
    analytics.live = { attempted: true, ok: true, degraded: false, error: null };
    const notices = [];
    if (supplyFallback) notices.push(supplyFallback);
    if (failures.length) notices.push(`Live CoinGecko + Solana RPC data loaded. ${failures.length} filing feed(s) unavailable: ${failures.join(', ')}.`);
    analytics.notice = notices.length ? notices.join(' ') : null;
    return analytics;
  } catch (err) {
    const analytics = demoAnalytics();
    analytics.mode = 'live';
    analytics.live = {
      attempted: true,
      ok: false,
      degraded: true,
      error: String(err?.message ?? err).slice(0, 160),
    };
    analytics.notice = (supplyFallback || 'Live data is temporarily unavailable.') + ' Showing the frozen CoinGecko snapshot captured at ' + analytics.captured_at + '.';
    return analytics;
  }
}

export async function resolveAnalytics(mode, env = {}, ctx = {}) {
  if (mode === 'live') return liveAnalytics(env, ctx);
  return demoAnalytics();
}
