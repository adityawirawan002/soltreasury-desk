import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { SNAPSHOT } from '../src/lib/snapshot-data.mjs';
import {
  buildAnalytics,
  computeCompanyMetrics,
  computeStressScenario,
  computeConcentration,
  generateBrief,
} from '../src/lib/analytics.mjs';
import { breakevenLadderSvg, concentrationSvg, solHistorySvg } from '../src/lib/charts.mjs';
import { handleRequest } from '../src/app.mjs';
import { liveAnalytics } from '../src/lib/sources.mjs';
import worker from '../dist/worker.mjs';

const req = (path, init = {}) => new Request(`https://soltreasury.example${path}`, init);

test('snapshot fixture contains 24 Solana treasury companies, cross-chain benchmarks & Solana RPC supply', () => {
  assert.ok(Array.isArray(SNAPSHOT.coingecko.solana_treasury.companies));
  assert.equal(SNAPSHOT.coingecko.solana_treasury.companies.length, 24);
  assert.ok(SNAPSHOT.coingecko.bitcoin_treasury.total_holdings > 1_000_000);
  assert.ok(SNAPSHOT.coingecko.ethereum_treasury.total_holdings > 1_000_000);
  assert.ok((SNAPSHOT.solana.slot ?? SNAPSHOT.solana.epoch_info?.absoluteSlot) > 400_000_000);
  assert.ok(SNAPSHOT.solana.circulating_supply > 500_000_000);
  assert.ok((SNAPSHOT.solana.inflation_rate ?? SNAPSHOT.solana.inflation?.total) > 0.01);
});

test('integrity rule: entry_usd === 0 is strictly classified as undisclosed, never $0 cost basis or fake profit', () => {
  const undisclosed = computeCompanyMetrics(
    { name: 'Forward Industries', symbol: 'FWDI.US', country: 'US', total_holdings: 8727694, total_entry_value_usd: 0, total_current_value_usd: 520000000 },
    60
  );
  assert.equal(undisclosed.costDisclosed, false);
  assert.equal(undisclosed.costLabel, 'Undisclosed');
  assert.equal(undisclosed.breakEvenSolPrice, null);
  assert.equal(undisclosed.unrealizedPnlUsd, null);
  assert.equal(undisclosed.unrealizedPnlPct, null);
  assert.equal(undisclosed.riskTier, 'undisclosed');

  const disclosed = computeCompanyMetrics(
    { name: 'Upexi', symbol: 'UPXI.US', country: 'US', total_holdings: 2000000, total_entry_value_usd: 300000000, total_current_value_usd: 120000000 },
    60
  );
  assert.equal(disclosed.costDisclosed, true);
  assert.equal(disclosed.breakEvenSolPrice, 150);
  assert.equal(disclosed.unrealizedPnlUsd, -180000000);
  assert.ok(Math.abs(disclosed.unrealizedPnlPct - (-60)) < 0.001);
  assert.equal(disclosed.riskTier, 'underwater_deep');
});

test('zero-position disclosed company does not divide by zero', () => {
  const empty = computeCompanyMetrics(
    { name: 'Remixpoint', symbol: '3825.T', country: 'JP', total_holdings: 0, total_entry_value_usd: 1000000, total_current_value_usd: 0 },
    60
  );
  assert.equal(empty.hasPosition, false);
  assert.equal(empty.breakEvenSolPrice, null);
});

test('stress-test scenario is monotonic in simulated SOL price', () => {
  const a = buildAnalytics(SNAPSHOT);
  const s30 = computeStressScenario(a.companies, 30);
  const s60 = computeStressScenario(a.companies, 60);
  const s150 = computeStressScenario(a.companies, 150);
  const s250 = computeStressScenario(a.companies, 250);

  assert.ok(s30.totalTreasuryValueUsd < s60.totalTreasuryValueUsd);
  assert.ok(s60.totalTreasuryValueUsd < s150.totalTreasuryValueUsd);
  assert.ok(s150.totalTreasuryValueUsd < s250.totalTreasuryValueUsd);
  assert.ok(s60.countAboveBreakeven <= s150.countAboveBreakeven);
  assert.ok(s150.countAboveBreakeven <= s250.countAboveBreakeven);
  assert.equal(s250.countAboveBreakeven, a.headline.disclosedWithPositionCount);
  assert.ok(s250.disclosedCohortPnlUsd > 0);
});

test('concentration and Solana inflation-absorption math are accurate', () => {
  const a = buildAnalytics(SNAPSHOT);
  const c = computeConcentration(a.companies, SNAPSHOT.solana);
  assert.ok(c.circulatingPct > 3.0 && c.circulatingPct < 4.0);
  assert.ok(c.daysOfInflationHeld > 250 && c.daysOfInflationHeld < 400);
  assert.ok(c.top3SharePct > 65 && c.top3SharePct < 80);
  assert.ok(c.hhiIndex > 2000 && c.hhiIndex <= 10000);
});

test('SVG chart generators render valid deterministic SVGs with CoinGecko attribution', () => {
  const a = buildAnalytics(SNAPSHOT);
  const be1 = breakevenLadderSvg(a);
  const be2 = breakevenLadderSvg(a);
  assert.equal(be1, be2);
  assert.match(be1, /^<svg\b/);
  assert.match(be1, /<\/svg>$/);
  assert.match(be1, /UPXI\.US/);
  assert.match(be1, /HSDT\.US/);
  assert.match(be1, /Data provided by CoinGecko/);

  const conc = concentrationSvg(a);
  assert.match(conc, /^<svg\b/);
  assert.match(conc, /Data provided by CoinGecko/);

  const hist = solHistorySvg(a);
  assert.match(hist, /^<svg\b/);
  assert.match(hist, /Data provided by CoinGecko/);
});

test('auto-generated research brief contains Markdown bullets and X thread with real metrics', () => {
  const a = buildAnalytics(SNAPSHOT);
  const brief = generateBrief(a);
  assert.ok(brief.markdown.includes('SOLTREASURY'));
  assert.ok(brief.markdown.includes('CoinGecko'));
  assert.equal(typeof brief.thread, 'string');
  assert.ok(brief.thread.includes('1/') && brief.thread.includes('2/'));
});

test('HTTP endpoints return expected status, content-types, and CORS headers', async () => {
  const h = await handleRequest(req('/api/health'), {});
  assert.equal(h.status, 200);
  const hj = await h.json();
  assert.equal(hj.status, 'ok');
  assert.equal(hj.companies, 24);

  const a = await handleRequest(req('/api/analytics'), {});
  assert.equal(a.status, 200);
  const aj = await a.json();
  assert.equal(aj.headline.companyCount, 24);
  assert.equal(aj.headline.undisclosedCount, 14);

  const b = await handleRequest(req('/api/brief'), {});
  assert.equal(b.status, 200);
  const bj = await b.json();
  assert.ok(bj.markdown.length > 100);

  for (const path of ['/embed/breakeven.svg', '/embed/concentration.svg']) {
    const r = await handleRequest(req(path), {});
    assert.equal(r.status, 200);
    assert.match(r.headers.get('content-type'), /image\/svg\+xml/);
    assert.equal(r.headers.get('access-control-allow-origin'), '*');
    const svg = await r.text();
    assert.match(svg, /^<svg\b/);
  }

  const card = await handleRequest(req('/embed/card'), {});
  assert.equal(card.status, 200);
  assert.match(card.headers.get('content-type'), /text\/html/);

  const vid = await handleRequest(req('/video'), {});
  assert.equal(vid.status, 200);
  assert.match(await vid.text(), /soltreasury-demo\.webm/);

  const nf = await handleRequest(req('/does-not-exist'), {});
  assert.equal(nf.status, 404);
});

test('HTML renders editorial broadsheet with CoinGecko attribution and zero leaked secrets', async () => {
  const r = await handleRequest(req('/?mode=demo'), {});
  assert.equal(r.status, 200);
  const html = await r.text();
  assert.match(html, /SOLTREASURY/);
  assert.match(html, /Data provided by CoinGecko/);
  assert.match(html, /stress-slider/);
  assert.doesNotMatch(html, /CG-[A-Za-z0-9]{15,}/);
});

test('demo determinism: identical requests return byte-identical analytics and open zero sockets', async () => {
  const origFetch = globalThis.fetch;
  let called = 0;
  globalThis.fetch = () => { called++; throw new Error('network forbidden in demo'); };
  try {
    const r1 = await (await handleRequest(req('/api/analytics?mode=demo'), {})).text();
    const r2 = await (await handleRequest(req('/api/analytics?mode=demo'), {})).text();
    assert.equal(r1, r2);
    assert.equal(called, 0);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('live mode without API key degrades gracefully to snapshot with explicit notice', async () => {
  const r = await handleRequest(req('/api/analytics?mode=live'), {});
  assert.equal(r.status, 200);
  const d = await r.json();
  assert.equal(d.headline.companyCount, 24);
  assert.ok(d.live.degraded || d.notice);
});

test('live supply RPC failover returns live values and never silently serves frozen supply', async () => {
  const origFetch = globalThis.fetch;
  const liveCirculating = 593866235;
  const liveTotal = 638952662;
  const calls = [];

  const cgRespond = (url) => {
    if (url.includes('/companies/public_treasury/solana')) return { companies: [{ total_holdings: 18820000 }] };
    if (url.includes('/companies/public_treasury/bitcoin')) return { companies: [] };
    if (url.includes('/companies/public_treasury/ethereum')) return { companies: [] };
    if (url.includes('/simple/price')) return { solana: { usd: 59.58 } };
    if (url.includes('/market_chart')) return { prices: [[1, 59.58]] };
    if (url.includes('/transaction_history')) return { transactions: [] };
    return {};
  };

  const mockFetch = async (url, init = {}) => {
    const target = String(url);
    if (target.startsWith('https://pro-api.coingecko.com/')) {
      return new Response(JSON.stringify(cgRespond(target)), { status: 200, headers: { 'content-type': 'application/json' } });
    }
    const method = JSON.parse(init.body).method;
    calls.push({ target, method });
    let result;
    if (method === 'getSupply' && (target === 'https://bad-rpc.example' || target === 'https://api.mainnet-beta.solana.com')) {
      result = { error: { code: -32000, message: 'blocked' } };
    } else if (method === 'getSupply') {
      result = { result: { context: { slot: 479000000 }, value: {
        circulating: liveCirculating * 1e9,
        nonCirculating: (liveTotal - liveCirculating) * 1e9,
        total: liveTotal * 1e9,
      } } };
    } else if (method === 'getInflationRate') {
      result = { result: { epoch: 900, total: 0.0352 } };
    } else if (method === 'getEpochInfo') {
      result = { result: { absoluteSlot: 479000000, blockHeight: 300000000, epoch: 900, slotIndex: 1, slotsInEpoch: 432000 } };
    } else {
      result = { result: {} };
    }
    return new Response(JSON.stringify(result), { status: 200, headers: { 'content-type': 'application/json' } });
  };

  globalThis.fetch = mockFetch;
  const cacheHits = [];
  globalThis.caches = { default: { match: async () => undefined, put: async (key) => { cacheHits.push(String(key.url)); } } };
  try {
    const ok = await liveAnalytics(
      { COINGECKO_API_KEY: 'CG-test-key-1234567890', SOLANA_RPC_URL: 'https://bad-rpc.example' },
      {},
    );
    assert.equal(ok.live.ok, true);
    assert.equal(ok.live.degraded, false);
    assert.ok(ok.headline.circulatingSupply > SNAPSHOT.solana.circulating_supply + 1000);
    assert.equal(Math.round(ok.headline.circulatingSupply), liveCirculating);
    assert.equal(Math.round(ok.concentration.totalSupply), liveTotal);
    assert.ok(calls.some((c) => c.method === 'getSupply' && c.target === 'https://bad-rpc.example'));
    assert.ok(calls.some((c) => c.method === 'getSupply' && c.target === 'https://solana.api.pocket.network'));
    assert.match(cacheHits[0] ?? '', /live-core-v3-supply-/);

    calls.length = 0;
    globalThis.fetch = async (url, init = {}) => {
      const target = String(url);
      if (target.startsWith('https://pro-api.coingecko.com/')) {
        return new Response(JSON.stringify(cgRespond(target)), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      calls.push({ target, method: JSON.parse(init.body).method });
      return new Response(JSON.stringify({ error: { code: -32000, message: 'RPC unavailable' } }), { status: 200, headers: { 'content-type': 'application/json' } });
    };
    const degraded = await liveAnalytics(
      { COINGECKO_API_KEY: 'CG-test-key-1234567890', SOLANA_RPC_URL: 'https://bad-rpc.example' },
      {},
    );
    assert.equal(degraded.live.ok, false);
    assert.equal(degraded.live.degraded, true);
    assert.match(degraded.live.error ?? '', /getSupply/);
    assert.match(degraded.notice ?? '', /getSupply/);
    assert.ok(degraded.notice.includes('frozen CoinGecko snapshot'));
    assert.equal(calls.filter((c) => c.method === 'getSupply').length, 4);
  } finally {
    globalThis.fetch = origFetch;
    delete globalThis.caches;
  }
});

test('live health endpoint reports the resolved live data state, not demo values', async () => {
  const origFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('network unavailable in health test'); };
  try {
    const withKey = await handleRequest(req('/api/health?mode=live'), { COINGECKO_API_KEY: 'CG-test-key-1234567890' });
    const body = await withKey.json();
    assert.equal(body.mode, 'live');
    assert.equal(body.status, 'degraded');
    assert.equal(body.live.ok, false);
    assert.equal(body.live.degraded, true);
    assert.ok(body.notice);
    assert.ok(body.notice.includes('frozen CoinGecko snapshot'));

    const withoutKey = await handleRequest(req('/api/health?mode=live'), {});
    const fallback = await withoutKey.json();
    assert.equal(fallback.mode, 'live');
    assert.equal(fallback.status, 'degraded');
    assert.equal(fallback.live.degraded, true);
  } finally {
    globalThis.fetch = origFetch;
  }

  const demo = await (await handleRequest(req('/api/health'), {})).json();
  assert.equal(demo.mode, 'demo');
  assert.equal(demo.status, 'ok');
  assert.equal(demo.live.degraded, false);
});

test('worker bundle exports fetch handler and contains zero dynamic imports or node:fs', async () => {
  const r = await worker.fetch(req('/api/health'), {}, {});
  assert.equal(r.status, 200);
  const dist = fs.readFileSync(new URL('../dist/worker.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(dist, /\bimport\s*\(/);
  assert.doesNotMatch(dist, /node:fs|readFileSync|writeFileSync/);
});

test('no committed secrets in source or fixtures', () => {
  const snap = fs.readFileSync(new URL('../fixtures/snapshot.json', import.meta.url), 'utf8');
  assert.doesNotMatch(snap, /CG-[A-Za-z0-9]{15,}/);
});
