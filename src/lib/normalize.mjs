// Canonical snapshot shape shared by the capture script and live mode.
// This module is runtime-safe: no node: imports, no network calls.

import { safeNum } from './format.mjs';

function trimTreasury(raw, topN = 5) {
  const companies = Array.isArray(raw?.companies) ? raw.companies : [];
  const sorted = [...companies].sort((a, b) => safeNum(b.total_holdings) - safeNum(a.total_holdings));
  return {
    total_holdings: safeNum(raw?.total_holdings),
    total_value_usd: safeNum(raw?.total_value_usd),
    market_cap_dominance: safeNum(raw?.market_cap_dominance),
    company_count: companies.length,
    top_companies: sorted.slice(0, topN).map((c) => ({
      name: String(c.name ?? ''),
      symbol: String(c.symbol ?? ''),
      country: String(c.country ?? ''),
      total_holdings: safeNum(c.total_holdings),
      total_entry_value_usd: safeNum(c.total_entry_value_usd),
      total_current_value_usd: safeNum(c.total_current_value_usd),
      percentage_of_total_supply: safeNum(c.percentage_of_total_supply),
    })),
  };
}

function normalizeCompanies(raw) {
  const companies = Array.isArray(raw?.companies) ? raw.companies : [];
  return companies.map((c) => ({
    name: String(c.name ?? ''),
    symbol: String(c.symbol ?? ''),
    country: String(c.country ?? ''),
    total_holdings: safeNum(c.total_holdings),
    total_entry_value_usd: safeNum(c.total_entry_value_usd),
    total_current_value_usd: safeNum(c.total_current_value_usd),
    percentage_of_total_supply: safeNum(c.percentage_of_total_supply),
  }));
}

export function buildSnapshot({
  capturedAt,
  solanaTreasury,
  bitcoinTreasury,
  ethereumTreasury,
  prices,
  marketChart,
  transactions,
  rpc,
  sourceNotes = [],
}) {
  const supply = rpc?.supply?.result?.value ?? rpc?.supply?.value ?? {};
  const inflation = rpc?.inflation?.result ?? rpc?.inflation ?? {};
  const epoch = rpc?.epoch?.result ?? rpc?.epoch ?? {};
  // Solana RPC reports supply in lamports; normalize to whole SOL.
  const LAMPORTS = 1_000_000_000;
  const circulating = safeNum(supply.circulating) / LAMPORTS;
  const nonCirculating = safeNum(supply.nonCirculating) / LAMPORTS;
  const total = (safeNum(supply.total) / LAMPORTS) || circulating + nonCirculating;
  const inflationRate = safeNum(inflation.total);
  const annualIssuance = total * inflationRate;

  const txEntities = {};
  const txMeta = {};
  for (const [slug, entry] of Object.entries(transactions ?? {})) {
    const list = Array.isArray(entry) ? entry : Array.isArray(entry?.transactions) ? entry.transactions : [];
    txEntities[slug] = list.map((t) => ({
      date: safeNum(t.date),
      source_url: String(t.source_url ?? ''),
      coin_id: String(t.coin_id ?? 'solana'),
      type: t.type === 'sell' ? 'sell' : 'buy',
      holding_net_change: safeNum(t.holding_net_change),
      transaction_value_usd: safeNum(t.transaction_value_usd),
      holding_balance: safeNum(t.holding_balance),
      average_entry_value_usd: safeNum(t.average_entry_value_usd),
    }));
    txMeta[slug] = {
      name: String(entry?.company ?? entry?.name ?? ''),
      symbol: String(entry?.symbol ?? ''),
      count: txEntities[slug].length,
    };
  }

  const chartPrices = Array.isArray(marketChart?.prices)
    ? marketChart.prices.filter((p) => Array.isArray(p) && p.length >= 2).map(([t, v]) => [safeNum(t), safeNum(v)])
    : [];

  return {
    schema_version: 1,
    captured_at: capturedAt,
    coingecko: {
      solana_treasury: {
        total_holdings: safeNum(solanaTreasury?.total_holdings),
        total_value_usd: safeNum(solanaTreasury?.total_value_usd),
        market_cap_dominance: safeNum(solanaTreasury?.market_cap_dominance),
        company_count: Array.isArray(solanaTreasury?.companies) ? solanaTreasury.companies.length : 0,
        companies: normalizeCompanies(solanaTreasury),
      },
      bitcoin_treasury: trimTreasury(bitcoinTreasury),
      ethereum_treasury: trimTreasury(ethereumTreasury),
      prices: {
        solana: {
          usd: safeNum(prices?.solana?.usd),
          usd_market_cap: safeNum(prices?.solana?.usd_market_cap),
          usd_24h_change: safeNum(prices?.solana?.usd_24h_change),
        },
        bitcoin: {
          usd: safeNum(prices?.bitcoin?.usd),
          usd_market_cap: safeNum(prices?.bitcoin?.usd_market_cap),
          usd_24h_change: safeNum(prices?.bitcoin?.usd_24h_change),
        },
        ethereum: {
          usd: safeNum(prices?.ethereum?.usd),
          usd_market_cap: safeNum(prices?.ethereum?.usd_market_cap),
          usd_24h_change: safeNum(prices?.ethereum?.usd_24h_change),
        },
      },
      solana_market_chart: {
        prices: chartPrices,
      },
      transactions: txEntities,
      transaction_meta: txMeta,
    },
    solana: {
      slot: safeNum(epoch.absoluteSlot),
      block_height: safeNum(epoch.blockHeight),
      epoch: safeNum(epoch.epoch),
      slot_index: safeNum(epoch.slotIndex),
      slots_in_epoch: safeNum(epoch.slotsInEpoch),
      circulating_supply: circulating,
      non_circulating_supply: nonCirculating,
      total_supply: total,
      inflation_rate: inflationRate,
      annual_issuance_sol: annualIssuance,
      rpc_endpoint: 'https://api.mainnet-beta.solana.com',
    },
    sources: [
      'CoinGecko Pro /companies/public_treasury/solana',
      'CoinGecko Pro /companies/public_treasury/bitcoin',
      'CoinGecko Pro /companies/public_treasury/ethereum',
      'CoinGecko Pro /simple/price',
      'CoinGecko Pro /coins/solana/market_chart (90d, daily)',
      'CoinGecko Pro /public_treasury/{entity}/transaction_history (8 filers)',
      'Solana Mainnet RPC getSupply, getInflationRate, getEpochInfo',
      ...sourceNotes,
    ],
  };
}
