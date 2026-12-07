// Pure analytics for the SOLTREASURY desk. No I/O, no platform APIs.
// Integrity rule: total_entry_value_usd === 0 means UNDISCLOSED cost, never $0 cost.

import { safeNum } from './format.mjs';

const DAY_MS = 86_400_000;

export function computeCompanyMetrics(company, spotPrice) {
  const spot = safeNum(spotPrice);
  const holdings = Math.max(0, safeNum(company?.total_holdings));
  const entryUsd = Math.max(0, safeNum(company?.total_entry_value_usd));
  const currentUsd = safeNum(company?.total_current_value_usd);
  const costDisclosed = entryUsd > 0;

  const base = {
    name: String(company?.name ?? ''),
    symbol: String(company?.symbol ?? ''),
    country: String(company?.country ?? ''),
    totalHoldings: holdings,
    entryUsd,
    currentUsd,
    percentageOfTotalSupply: safeNum(company?.percentage_of_total_supply),
    costDisclosed,
    costLabel: costDisclosed ? 'Disclosed' : 'Undisclosed',
  };

  if (!costDisclosed) {
    return {
      ...base,
      avgEntryPrice: null,
      breakEvenSolPrice: null,
      unrealizedPnlUsd: null,
      unrealizedPnlPct: null,
      rallyToBreakevenPct: null,
      drawdownPct: null,
      riskTier: 'undisclosed',
      hasPosition: holdings > 0,
    };
  }

  if (holdings <= 0) {
    return {
      ...base,
      avgEntryPrice: null,
      breakEvenSolPrice: null,
      unrealizedPnlUsd: null,
      unrealizedPnlPct: null,
      rallyToBreakevenPct: null,
      drawdownPct: null,
      riskTier: 'disclosed_no_holdings',
      hasPosition: false,
    };
  }

  const breakEven = entryUsd / holdings;
  const pnlUsd = holdings * spot - entryUsd;
  const pnlPct = breakEven > 0 ? (spot / breakEven - 1) * 100 : null;
  const rally = breakEven > 0 ? (breakEven / spot - 1) * 100 : null;
  const drawdown = breakEven > 0 ? (spot / breakEven - 1) * 100 : null;
  const riskTier = spot >= breakEven
    ? 'above_cost'
    : drawdown <= -50
      ? 'underwater_deep'
      : 'underwater_mild';

  return {
    ...base,
    avgEntryPrice: breakEven,
    breakEvenSolPrice: breakEven,
    unrealizedPnlUsd: pnlUsd,
    unrealizedPnlPct: pnlPct,
    rallyToBreakevenPct: rally,
    drawdownPct: drawdown,
    riskTier,
    hasPosition: true,
  };
}

export function computeStressScenario(companies, simulatedSolPrice) {
  const price = Math.max(0, safeNum(simulatedSolPrice));
  const rows = (companies ?? []).map((c) => {
    const metrics = c.breakEvenSolPrice === undefined
      ? computeCompanyMetrics(c, price)
      : { ...c, statusAtPrice: null };
    const be = metrics.breakEvenSolPrice;
    const holdings = safeNum(metrics.totalHoldings);
    const cost = safeNum(metrics.entryUsd);
    const value = holdings * price;
    let statusAtPrice = 'undisclosed';
    if (metrics.costDisclosed && metrics.hasPosition && be !== null) {
      statusAtPrice = price >= be ? 'above' : 'below';
    } else if (metrics.costDisclosed && !metrics.hasPosition) {
      statusAtPrice = 'no_position';
    }
    return {
      name: metrics.name,
      symbol: metrics.symbol,
      totalHoldings: holdings,
      breakEvenSolPrice: be,
      costDisclosed: metrics.costDisclosed,
      hasPosition: metrics.hasPosition,
      statusAtPrice,
      valueAtPrice: value,
      pnlAtPrice: metrics.costDisclosed && metrics.hasPosition ? value - cost : null,
      pnlPctAtPrice: metrics.costDisclosed && metrics.hasPosition && cost > 0 ? (value / cost - 1) * 100 : null,
    };
  });

  const disclosedWithPosition = rows.filter((r) => r.costDisclosed && r.hasPosition);
  const totalHoldings = rows.reduce((s, r) => s + r.totalHoldings, 0);
  const disclosedHoldings = disclosedWithPosition.reduce((s, r) => s + r.totalHoldings, 0);
  const disclosedCost = disclosedWithPosition.reduce((s, r) => s + safeNum(companies.find((c) => c.name === r.name)?.entryUsd), 0);

  return {
    simulatedSolPrice: price,
    totalTreasuryValueUsd: totalHoldings * price,
    disclosedCohortValueUsd: disclosedHoldings * price,
    disclosedCohortCostUsd: disclosedCost,
    disclosedCohortPnlUsd: disclosedHoldings * price - disclosedCost,
    disclosedCohortPnlPct: disclosedCost > 0 ? ((disclosedHoldings * price) / disclosedCost - 1) * 100 : null,
    countAboveBreakeven: disclosedWithPosition.filter((r) => r.statusAtPrice === 'above').length,
    countBelowBreakeven: disclosedWithPosition.filter((r) => r.statusAtPrice === 'below').length,
    countDisclosedWithPosition: disclosedWithPosition.length,
    countUndisclosed: rows.filter((r) => !r.costDisclosed).length,
    companies: rows,
  };
}

function holdingsOf(c) {
  return Math.max(0, safeNum(c?.totalHoldings ?? c?.total_holdings));
}

export function computeConcentration(companies, solanaSupply) {
  const list = companies ?? [];
  const total = list.reduce((s, c) => s + holdingsOf(c), 0);
  const shares = list
    .map((c) => ({
      name: String(c.name ?? ''),
      symbol: String(c.symbol ?? ''),
      holdings: holdingsOf(c),
      sharePct: total > 0 ? (holdingsOf(c) / total) * 100 : 0,
    }))
    .sort((a, b) => b.holdings - a.holdings);

  const circulating = Math.max(0, safeNum(solanaSupply?.circulating_supply));
  const totalSupply = Math.max(0, safeNum(solanaSupply?.total_supply));
  const annualIssuance = Math.max(0, safeNum(solanaSupply?.annual_issuance_sol));
  const hhi = shares.reduce((s, x) => s + x.sharePct * x.sharePct, 0);

  return {
    companyCount: list.length,
    totalHoldings: total,
    circulatingSupply: circulating,
    totalSupply,
    circulatingPct: circulating > 0 ? (total / circulating) * 100 : 0,
    totalSupplyPct: totalSupply > 0 ? (total / totalSupply) * 100 : 0,
    top1SharePct: shares.slice(0, 1).reduce((s, x) => s + x.sharePct, 0),
    top3SharePct: shares.slice(0, 3).reduce((s, x) => s + x.sharePct, 0),
    top5SharePct: shares.slice(0, 5).reduce((s, x) => s + x.sharePct, 0),
    top6SharePct: shares.slice(0, 6).reduce((s, x) => s + x.sharePct, 0),
    hhiIndex: hhi,
    annualIssuanceSol: annualIssuance,
    daysOfInflationHeld: annualIssuance > 0 ? total / (annualIssuance / 365) : null,
    shares,
    top6: shares.slice(0, 6),
  };
}

export function computeCrossChainBenchmark(solanaTreasury, bitcoinTreasury, ethereumTreasury) {
  const row = (label, coin, raw) => ({
    label,
    coin,
    companyCount: safeNum(raw?.company_count ?? (Array.isArray(raw?.companies) ? raw.companies.length : 0)),
    totalHoldings: safeNum(raw?.total_holdings),
    totalValueUsd: safeNum(raw?.total_value_usd),
    circulatingSupplyPct: safeNum(raw?.market_cap_dominance),
    topCompanies: Array.isArray(raw?.top_companies) ? raw.top_companies : [],
  });
  return {
    solana: row('Solana', 'SOL', solanaTreasury),
    bitcoin: row('Bitcoin', 'BTC', bitcoinTreasury),
    ethereum: row('Ethereum', 'ETH', ethereumTreasury),
  };
}

export function buildTimeline(transactionsByEntity, meta = {}) {
  const rows = [];
  for (const [slug, entry] of Object.entries(transactionsByEntity ?? {})) {
    const list = Array.isArray(entry) ? entry : Array.isArray(entry?.transactions) ? entry.transactions : [];
    const companyName = String(entry?.company ?? meta?.[slug]?.name ?? slug);
    const symbol = String(entry?.symbol ?? meta?.[slug]?.symbol ?? '');
    for (const tx of list) {
      const date = safeNum(tx.date);
      if (!date) continue;
      const change = safeNum(tx.holding_net_change);
      const type = tx.type === 'sell' ? 'sell' : 'buy';
      const valueUsd = Math.abs(safeNum(tx.transaction_value_usd));
      const execPrice = valueUsd > 0 && Math.abs(change) > 0 ? valueUsd / Math.abs(change) : null;
      rows.push({
        slug,
        company: companyName,
        symbol,
        date,
        isoDate: new Date(date).toISOString(),
        type,
        netSolDelta: change,
        absSol: Math.abs(change),
        transactionValueUsd: valueUsd,
        execPriceUsd: execPrice,
        holdingBalance: safeNum(tx.holding_balance),
        sourceUrl: String(tx.source_url ?? ''),
        costDisclosed: valueUsd > 0,
      });
    }
  }
  rows.sort((a, b) => b.date - a.date || a.company.localeCompare(b.company));
  const buys = rows.filter((r) => r.type === 'buy');
  const sells = rows.filter((r) => r.type === 'sell');
  return {
    rows,
    count: rows.length,
    buyCount: buys.length,
    sellCount: sells.length,
    netSolDelta: rows.reduce((s, r) => s + r.netSolDelta, 0),
    boughtSol: buys.reduce((s, r) => s + r.absSol, 0),
    soldSol: sells.reduce((s, r) => s + r.absSol, 0),
    pricedCount: rows.filter((r) => r.execPriceUsd !== null).length,
    lastFilingDate: rows[0]?.isoDate ?? null,
  };
}

export function buildAnalytics(snapshot) {
  const spot = safeNum(snapshot?.coingecko?.prices?.solana?.usd);
  const rawCompanies = snapshot?.coingecko?.solana_treasury?.companies ?? [];
  const companies = rawCompanies.map((c) => computeCompanyMetrics(c, spot));
  const disclosed = companies.filter((c) => c.costDisclosed);
  const disclosedWithPosition = disclosed.filter((c) => c.hasPosition);
  const undisclosed = companies.filter((c) => !c.costDisclosed);
  const totalCorporateSol = companies.reduce((s, c) => s + c.totalHoldings, 0);
  const disclosedHoldings = disclosedWithPosition.reduce((s, c) => s + c.totalHoldings, 0);
  const disclosedCost = disclosedWithPosition.reduce((s, c) => s + c.entryUsd, 0);
  const weightedAvgEntry = disclosedHoldings > 0 ? disclosedCost / disclosedHoldings : null;
  const disclosedValueAtSpot = disclosedHoldings * spot;
  const pnlUsd = disclosedValueAtSpot - disclosedCost;
  const pnlPct = disclosedCost > 0 ? (disclosedValueAtSpot / disclosedCost - 1) * 100 : null;

  const sortedByBreakEven = [...disclosedWithPosition].sort((a, b) => a.breakEvenSolPrice - b.breakEvenSolPrice);
  const breakEvens = sortedByBreakEven.map((c) => c.breakEvenSolPrice);

  const concentration = computeConcentration(rawCompanies, snapshot?.solana);
  const crossChain = computeCrossChainBenchmark(
    snapshot?.coingecko?.solana_treasury,
    snapshot?.coingecko?.bitcoin_treasury,
    snapshot?.coingecko?.ethereum_treasury,
  );
  const timeline = buildTimeline(snapshot?.coingecko?.transactions, snapshot?.coingecko?.transaction_meta);
  const chart = Array.isArray(snapshot?.coingecko?.solana_market_chart?.prices)
    ? snapshot.coingecko.solana_market_chart.prices
    : [];
  const solHistory = chart.map(([t, v]) => ({ t, v }));

  const headline = {
    totalCorporateSol,
    companyCount: companies.length,
    disclosedCount: disclosed.length,
    disclosedWithPositionCount: disclosedWithPosition.length,
    undisclosedCount: undisclosed.length,
    circulatingPct: concentration.circulatingPct,
    totalSupplyPct: concentration.totalSupplyPct,
    daysOfInflationHeld: concentration.daysOfInflationHeld,
    annualIssuanceSol: concentration.annualIssuanceSol,
    weightedAvgEntry,
    spotPrice: spot,
    spotChange24h: safeNum(snapshot?.coingecko?.prices?.solana?.usd_24h_change),
    disclosedHoldings,
    undisclosedHoldings: totalCorporateSol - disclosedHoldings,
    disclosedCost,
    disclosedValueAtSpot,
    pnlUsd,
    pnlPct,
    underwaterCount: disclosedWithPosition.filter((c) => c.breakEvenSolPrice > spot).length,
    aboveCostCount: disclosedWithPosition.filter((c) => c.breakEvenSolPrice <= spot).length,
    top3SharePct: concentration.top3SharePct,
    top5SharePct: concentration.top5SharePct,
    hhiIndex: concentration.hhiIndex,
    breakEvenMin: breakEvens.length ? Math.min(...breakEvens) : null,
    breakEvenMax: breakEvens.length ? Math.max(...breakEvens) : null,
    breakEvenMedian: breakEvens.length ? breakEvens[Math.floor(breakEvens.length / 2)] : null,
    filingCount: timeline.count,
    lastFilingDate: timeline.lastFilingDate,
    capturedAt: snapshot?.captured_at ?? null,
    slot: safeNum(snapshot?.solana?.slot),
    epoch: safeNum(snapshot?.solana?.epoch),
    circulatingSupply: concentration.circulatingSupply,
    totalSupply: concentration.totalSupply,
    inflationRate: safeNum(snapshot?.solana?.inflation_rate),
    rpcEndpoint: String(snapshot?.solana?.rpc_endpoint ?? 'https://api.mainnet-beta.solana.com'),
  };

  return {
    schema_version: 1,
    mode: 'demo',
    generated_at: snapshot.captured_at,
    captured_at: headline.capturedAt,
    headline,
    companies,
    disclosed,
    undisclosed,
    concentration,
    crossChain,
    timeline,
    solHistory,
    sources: snapshot?.sources ?? [],
    attribution: 'Data provided by CoinGecko · On-chain supply verified via Solana Mainnet RPC',
  };
}

export function stressCurve(companies, { min = 25, max = 300, step = 5 } = {}) {
  const points = [];
  for (let price = min; price <= max; price += step) {
    const s = computeStressScenario(companies, price);
    points.push({
      price,
      totalTreasuryValueUsd: s.totalTreasuryValueUsd,
      disclosedCohortPnlUsd: s.disclosedCohortPnlUsd,
      countAboveBreakeven: s.countAboveBreakeven,
      countBelowBreakeven: s.countBelowBreakeven,
    });
  }
  return points;
}

export function generateBrief(analytics) {
  const h = analytics.headline;
  const spot = h.spotPrice;
  const be = h.weightedAvgEntry;
  const pnl = h.pnlUsd;
  const pnlPct = h.pnlPct;
  const undisc = h.undisclosedCount;
  const disclosed = h.disclosedCount;
  const days = h.daysOfInflationHeld;
  const top3 = h.top3SharePct;
  const top1 = analytics.concentration.top1SharePct;
  const topCompany = analytics.concentration.shares[0];
  const cheapest = [...analytics.disclosedWithPosition ?? analytics.disclosed.filter((c) => c.hasPosition)]
    .sort((a, b) => a.breakEvenSolPrice - b.breakEvenSolPrice)[0];
  const expensive = [...analytics.disclosed.filter((c) => c.hasPosition)]
    .sort((a, b) => b.breakEvenSolPrice - a.breakEvenSolPrice)[0];
  const usd = (n) => {
    const abs = Math.abs(n);
    if (abs >= 1e9) return `${n < 0 ? '−' : ''}$${(abs / 1e9).toFixed(2)}B`;
    if (abs >= 1e6) return `${n < 0 ? '−' : ''}$${(abs / 1e6).toFixed(1)}M`;
    return `${n < 0 ? '−' : ''}$${abs.toFixed(0)}`;
  };
  const sol = (n) => `${(n / 1e6).toFixed(2)}M SOL`;

  const markdown = `# SOLTREASURY — Solana Corporate Float & Break-Even Risk Desk

**Snapshot:** ${analytics.captured_at} · **Spot SOL:** $${spot.toFixed(2)} · **Source:** CoinGecko Pro + Solana Mainnet RPC

## The five numbers that matter

1. **${sol(h.totalCorporateSol)}** sits on ${h.companyCount} public-company balance sheets — **${h.circulatingPct.toFixed(2)}%** of circulating supply, and **${days.toFixed(0)} days** of network inflation absorbed.
2. **${disclosed} of ${h.companyCount}** companies disclose a cost basis; **${undisc}** do not. We do not manufacture a $0 cost for the ${undisc} undisclosed filers.
3. The disclosed cohort paid a weighted **$${be.toFixed(2)}/SOL** for **${sol(h.disclosedHoldings)}**. At $${spot.toFixed(2)}, that is **${usd(pnl)}** unrealized (${pnlPct.toFixed(1)}%) — a **${Math.abs(pnlPct).toFixed(0)}% drawdown** on cost.
4. **${h.underwaterCount} of ${h.disclosedWithPositionCount}** disclosed filers with a position are underwater. The cheapest break-even is **${cheapest ? cheapest.name : 'n/a'}** at **$${cheapest ? cheapest.breakEvenSolPrice.toFixed(2) : '—'}**; the most expensive is **${expensive ? expensive.name : 'n/a'}** at **$${expensive ? expensive.breakEvenSolPrice.toFixed(2) : '—'}**.
5. **${topCompany ? topCompany.name : 'n/a'}** alone holds **${top1.toFixed(1)}%** of the corporate float; the top three hold **${top3.toFixed(1)}%** (HHI **${h.hhiIndex.toFixed(0)}**). Concentration is the hidden risk behind the headline.

**Bottom line:** the corporate float is large enough to matter (${h.circulatingPct.toFixed(2)}% of circulating SOL) but opaque enough to mislead (${undisc}/${h.companyCount} costs undisclosed). Break-even discipline, not aggregate holdings, is the real test.

*Data provided by CoinGecko. On-chain supply verified via Solana Mainnet RPC. Research analytics only, not investment advice.*
`;

  const thread = `1/ Solana's public companies hold ${sol(h.totalCorporateSol)} — ${h.circulatingPct.toFixed(2)}% of circulating supply. That is ${days.toFixed(0)} days of network inflation absorbed. But ${undisc} of ${h.companyCount} won't disclose what they paid. 🧵

2/ The ${disclosed} that do disclose paid a weighted $${be.toFixed(2)}/SOL for ${sol(h.disclosedHoldings)}. Spot is $${spot.toFixed(2)}. Unrealized: ${usd(pnl)} (${pnlPct.toFixed(1)}%). That is a ${Math.abs(pnlPct).toFixed(0)}% drawdown on cost.

3/ ${h.underwaterCount} of ${h.disclosedWithPositionCount} disclosed filers with a position are underwater. Break-evens run from $${cheapest ? cheapest.breakEvenSolPrice.toFixed(2) : '—'} (${cheapest ? cheapest.name : '—'}) to $${expensive ? expensive.breakEvenSolPrice.toFixed(2) : '—'} (${expensive ? expensive.name : '—'}).

4/ Concentration is the hidden risk: ${topCompany ? topCompany.name : '—'} holds ${top1.toFixed(1)}% of the corporate float; top three hold ${top3.toFixed(1)}% (HHI ${h.hhiIndex.toFixed(0)}).

5/ The ${undisc} undisclosed filers are not "$0 cost." They are unknown. Any dashboard that computes profit on entry=0 is inventing numbers. We classify them honestly and show the disclosed cohort separately.

Data provided by CoinGecko · On-chain supply via Solana Mainnet RPC · Research, not investment advice.`;

  return { markdown, thread };
}
