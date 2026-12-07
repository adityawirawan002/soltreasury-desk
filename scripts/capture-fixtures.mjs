#!/usr/bin/env node
// Capture a live, key-free snapshot of CoinGecko Pro + Solana Mainnet RPC.
// The API key is read from COINGECKO_API_KEY or .secrets/coingecko_hackathon.json.
// It is never written to the snapshot, the generated module, or stdout.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setDefaultResultOrder } from 'node:dns';
import { buildSnapshot } from '../src/lib/normalize.mjs';

setDefaultResultOrder('ipv4first');

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SECRETS_PATH = process.env.COINGECKO_SECRETS_PATH
  || '/home/kkali/Pictures/moni/.secrets/coingecko_hackathon.json';
const RPC_URL = process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com';
const CG_BASE = 'https://pro-api.coingecko.com/api/v3';

function readKey() {
  if (process.env.COINGECKO_API_KEY) return process.env.COINGECKO_API_KEY.trim();
  try {
    const raw = JSON.parse(readFileSync(SECRETS_PATH, 'utf8'));
    return String(raw.api_key || '').trim();
  } catch {
    return '';
  }
}

const KEY = readKey();
if (!KEY) {
  console.error('No CoinGecko API key found. Set COINGECKO_API_KEY or COINGECKO_SECRETS_PATH.');
  process.exit(1);
}

const fetchImpl = (...args) => globalThis.fetch(...args);

async function getJson(url, init = {}, attempt = 0) {
  try {
    const res = await fetchImpl(url, {
      ...init,
      signal: AbortSignal.timeout(20000),
      headers: {
        accept: 'application/json',
        ...(url.startsWith(CG_BASE) ? { 'x-cg-pro-api-key': KEY } : {}),
        ...(init.headers || {}),
      },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url.replace(CG_BASE, 'CoinGecko')}`);
    return await res.json();
  } catch (err) {
    if (attempt < 2) {
      await new Promise((r) => setTimeout(r, 700 * (attempt + 1)));
      return getJson(url, init, attempt + 1);
    }
    throw new Error(String(err.message || err).replaceAll(KEY, '[redacted]'));
  }
}

async function rpc(method, params) {
  return getJson(RPC_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
}

const ENTITIES = [
  'forward-industries',
  'defi-dev',
  'upexi',
  'solana-company',
  'galaxy-digital-holdings-ltd',
  'yueda-digital-holding',
  'sol-strategies',
  'bitgo-holdings',
];

const ENTITY_META = {
  'forward-industries': ['Forward Industries', 'FWDI.US'],
  'defi-dev': ['DeFi Development Corp.', 'DFDV.US'],
  upexi: ['Upexi', 'UPXI.US'],
  'solana-company': ['Solana Company', 'HSDT.US'],
  'galaxy-digital-holdings-ltd': ['Galaxy Digital Holdings Ltd', 'GLXY.US'],
  'yueda-digital-holding': ['Yueda Digital Holding', 'YDKG.US'],
  'sol-strategies': ['SOL Strategies', 'HODL.CN'],
  'bitgo-holdings': ['BitGo Holdings', 'BTGO.US'],
};

async function main() {
  console.log('Capturing CoinGecko Pro + Solana Mainnet RPC…');
  const [solanaTreasury, bitcoinTreasury, ethereumTreasury, prices, marketChart, supply, inflation, epoch] =
    await Promise.all([
      getJson(`${CG_BASE}/companies/public_treasury/solana`),
      getJson(`${CG_BASE}/companies/public_treasury/bitcoin`),
      getJson(`${CG_BASE}/companies/public_treasury/ethereum`),
      getJson(`${CG_BASE}/simple/price?ids=solana,bitcoin,ethereum&vs_currencies=usd&include_24hr_change=true&include_market_cap=true`),
      getJson(`${CG_BASE}/coins/solana/market_chart?vs_currency=usd&days=90&interval=daily`),
      rpc('getSupply', [{ excludeNonCirculatingAccountsList: true }]),
      rpc('getInflationRate', []),
      rpc('getEpochInfo', [{ commitment: 'confirmed' }]),
    ]);

  const txResults = await Promise.allSettled(
    ENTITIES.map((slug) =>
      getJson(`${CG_BASE}/public_treasury/${slug}/transaction_history?coin_ids=solana&per_page=10`),
    ),
  );

  const transactions = {};
  const failures = [];
  txResults.forEach((result, i) => {
    const slug = ENTITIES[i];
    const [name, symbol] = ENTITY_META[slug];
    if (result.status === 'fulfilled') {
      const list = Array.isArray(result.value?.transactions) ? result.value.transactions : [];
      transactions[slug] = { company: name, symbol, transactions: list };
    } else {
      failures.push(slug);
      transactions[slug] = { company: name, symbol, transactions: [] };
    }
  });

  if (!Array.isArray(solanaTreasury?.companies) || solanaTreasury.companies.length === 0) {
    throw new Error('CoinGecko returned no Solana treasury companies.');
  }

  const snapshot = buildSnapshot({
    capturedAt: new Date().toISOString(),
    solanaTreasury,
    bitcoinTreasury,
    ethereumTreasury,
    prices,
    marketChart,
    transactions,
    rpc: { supply, inflation, epoch },
    sourceNotes: failures.length ? [`Unavailable filing feeds at capture: ${failures.join(', ')}`] : [],
  });

  mkdirSync(resolve(ROOT, 'fixtures'), { recursive: true });
  mkdirSync(resolve(ROOT, 'src/lib'), { recursive: true });
  writeFileSync(resolve(ROOT, 'fixtures/snapshot.json'), `${JSON.stringify(snapshot, null, 2)}\n`);
  writeFileSync(
    resolve(ROOT, 'src/lib/snapshot-data.mjs'),
    `// Generated by scripts/capture-fixtures.mjs on ${snapshot.captured_at}.\n`
      + '// Frozen, key-free demo snapshot. Do not hand-edit; re-run `npm run capture`.\n'
      + `export const SNAPSHOT = Object.freeze(${JSON.stringify(snapshot, null, 2)});\n`
      + `export const SNAPSHOT_CAPTURED_AT = ${JSON.stringify(snapshot.captured_at)};\n`,
  );

  const companies = snapshot.coingecko.solana_treasury.companies;
  const disclosed = companies.filter((c) => c.total_entry_value_usd > 0);
  const total = companies.reduce((s, c) => s + c.total_holdings, 0);
  console.log(`Captured ${snapshot.captured_at}`);
  console.log(`Companies: ${companies.length} · disclosed cost: ${disclosed.length} · undisclosed: ${companies.length - disclosed.length}`);
  console.log(`Corporate SOL: ${total.toFixed(2)} · spot: $${snapshot.coingecko.prices.solana.usd}`);
  console.log(`Supply: ${snapshot.solana.circulating_supply.toFixed(2)} circulating · inflation ${(snapshot.solana.inflation_rate * 100).toFixed(4)}%`);
  console.log(`Wrote fixtures/snapshot.json and src/lib/snapshot-data.mjs (no key).`);
}

main().catch((err) => {
  console.error(`Capture failed: ${String(err.message || err).replaceAll(KEY, '[redacted]')}`);
  process.exit(1);
});
