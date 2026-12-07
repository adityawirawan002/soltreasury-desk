// Zero-dependency editorial SVG chart generators.
// Pure functions: deterministic output from analytics input, no I/O, no DOM.

import { esc, fmtInt, fmtOne, fmtTwo, fmtUsd, fmtPct, shortCompanyName } from './format.mjs';

const INK = '#1c1917';
const PAPER = '#ffffff';
const CRIMSON = '#b91c1c';
const TEAL = '#0f766e';
const NAVY = '#1e3a5f';
const RULE = '#d8cfc0';
const MUTED = '#6b6257';
const SERIF = 'Georgia, "Times New Roman", serif';
const SANS = '"Helvetica Neue", Arial, sans-serif';
const MONO = '"SFMono-Regular", "Roboto Mono", Menlo, monospace';

const svgOpen = (w, h, label) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">`;

function defs() {
  return `<defs><style>
    .t-serif{font-family:${SERIF};fill:${INK}}
    .t-sans{font-family:${SANS};fill:${INK}}
    .t-mono{font-family:${MONO};fill:${INK};font-variant-numeric:tabular-nums}
    .muted{fill:${MUTED}}
    .rule{stroke:${RULE};stroke-width:1}
    .ink{fill:${INK}}
  </style></defs>`;
}

function footer(w, h, label) {
  return `<line x1="28" y1="${h - 34}" x2="${w - 28}" y2="${h - 34}" class="rule"/>
  <text x="28" y="${h - 15}" class="t-sans" font-size="10.5" fill="${MUTED}">Data provided by CoinGecko · On-chain supply via Solana Mainnet RPC · ${esc(label)}</text>
  <text x="${w - 28}" y="${h - 15}" text-anchor="end" class="t-mono" font-size="10.5" fill="${MUTED}">soltreasury</text>`;
}

export function breakevenLadderSvg(analytics, { spotPrice, width = 1000 } = {}) {
  const spot = Number.isFinite(spotPrice) ? spotPrice : analytics.headline.spotPrice;
  const rows = analytics.disclosed
    .filter((c) => c.hasPosition && c.breakEvenSolPrice !== null)
    .sort((a, b) => a.breakEvenSolPrice - b.breakEvenSolPrice);
  const rowH = 34;
  const top = 96;
  const height = top + rows.length * rowH + 78;
  const left = 214;
  const right = width - 92;
  const maxBe = Math.max(275, Math.ceil(Math.max(...rows.map((r) => r.breakEvenSolPrice)) / 25) * 25 + 35);
  const x = (v) => left + (v / maxBe) * (right - left);

  const grid = [];
  for (let p = 0; p <= maxBe; p += 50) {
    grid.push(`<line x1="${x(p).toFixed(1)}" y1="${top - 16}" x2="${x(p).toFixed(1)}" y2="${top + rows.length * rowH - 4}" class="rule" stroke-dasharray="2 5"/>`);
    grid.push(`<text x="${x(p).toFixed(1)}" y="${top + rows.length * rowH + 16}" text-anchor="middle" class="t-mono" font-size="10.5" fill="${MUTED}">$${p}</text>`);
  }

  const bars = rows.map((r, i) => {
    const y = top + i * rowH;
    const be = r.breakEvenSolPrice;
    const gap = be - spot;
    const x0 = x(Math.min(spot, be));
    const x1 = x(Math.max(spot, be));
    const color = gap > 0 ? CRIMSON : TEAL;
    const label = shortCompanyName(r.name);
    return `<g>
      <text x="28" y="${y + 15}" class="t-sans" font-size="12.5" fill="${INK}">${esc(label)}</text>
      <text x="28" y="${y + 28}" class="t-mono" font-size="9.5" fill="${MUTED}">${esc(r.symbol)}</text>
      <line x1="${left}" y1="${y + 10}" x2="${right}" y2="${y + 10}" stroke="#efe9df" stroke-width="1"/>
      <rect x="${x0.toFixed(1)}" y="${y + 3}" width="${Math.max(2, x1 - x0).toFixed(1)}" height="14" fill="${color}" opacity="0.88"/>
      <circle cx="${x(be).toFixed(1)}" cy="${y + 10}" r="4.6" fill="${PAPER}" stroke="${color}" stroke-width="2.4"/>
      ${x(be) > right - 108
        ? `<rect x="${(x(be) - 62).toFixed(1)}" y="${y + 2}" width="50" height="15" fill="${PAPER}" opacity="0.92"/>
           <text x="${(x(be) - 16).toFixed(1)}" y="${y + 14}" text-anchor="end" class="t-mono" font-size="10.5" fill="${color}">$${fmtTwo(be)}</text>`
        : `<text x="${(x(be) + 9).toFixed(1)}" y="${y + 14}" class="t-mono" font-size="10.5" fill="${color}">$${fmtTwo(be)}</text>`}
      <text x="${right + 4}" y="${y + 14}" text-anchor="start" class="t-mono" font-size="10" fill="${gap > 0 ? CRIMSON : TEAL}">${gap > 0 ? '−' : '+'}${Math.abs(r.drawdownPct).toFixed(0)}%</text>
    </g>`;
  }).join('');

  return `${svgOpen(width, height, 'Solana corporate treasury break-even ladder')}${defs()}
  <rect width="${width}" height="${height}" fill="${PAPER}"/>
  <text x="28" y="34" class="t-sans" font-size="10.5" letter-spacing="2.4" fill="${CRIMSON}">SOLTREASURY · CHART PLATE 01</text>
  <text x="28" y="60" class="t-serif" font-size="24" font-weight="700">The Break-Even Ladder</text>
  <text x="28" y="80" class="t-sans" font-size="12" fill="${MUTED}">Disclosed cost basis only · ${rows.length} filers with positions · spot $${fmtTwo(spot)}</text>
  <line x1="${x(spot).toFixed(1)}" y1="${top - 10}" x2="${x(spot).toFixed(1)}" y2="${top + rows.length * rowH - 4}" stroke="${INK}" stroke-width="1.6" stroke-dasharray="5 4"/>
  <rect x="${right - 92}" y="34" width="92" height="20" fill="${INK}"/>
  <text x="${right - 46}" y="48" text-anchor="middle" class="t-mono" font-size="9.5" style="fill:#ffffff">SPOT $${fmtTwo(spot)}</text>
  ${grid.join('')}
  ${bars}
  <text x="28" y="${top + rows.length * rowH + 36}" class="t-sans" font-size="10.5" fill="${MUTED}">Crimson: break-even above spot (underwater). Teal: break-even below spot. 14 companies with undisclosed cost are excluded — not treated as $0.</text>
  ${footer(width, height, 'Break-Even Ladder')}
</svg>`;
}

export function concentrationSvg(analytics, { width = 1000 } = {}) {
  const height = 470;
  const conc = analytics.concentration;
  const cross = analytics.crossChain;
  const top = conc.top6;
  const barX = 28;
  const barW = width - 56;
  const barY = 132;
  const barH = 34;
  const total = conc.totalHoldings || 1;
  const palette = [NAVY, '#2f5d7c', '#4a7a96', '#6d95ab', '#93b3c3', '#b9cdd8'];
  let cursor = barX;
  const segments = top.map((c, i) => {
    const w = (c.holdings / total) * barW;
    const seg = `<g>
      <rect x="${cursor.toFixed(1)}" y="${barY}" width="${Math.max(0, w).toFixed(1)}" height="${barH}" fill="${palette[i]}"/>
      ${w >= 34 ? `<text x="${(cursor + w / 2).toFixed(1)}" y="${barY + 21}" text-anchor="middle" class="t-mono" font-size="10.5" style="fill:#ffffff">${c.sharePct.toFixed(1)}%</text>` : ''}
    </g>`;
    cursor += w;
    return seg;
  }).join('') + `<g>
      <rect x="${cursor.toFixed(1)}" y="${barY}" width="${Math.max(0, barX + barW - cursor).toFixed(1)}" height="${barH}" fill="#e7dfd2"/>
      ${barX + barW - cursor >= 60 ? `<text x="${(cursor + (barX + barW - cursor) / 2).toFixed(1)}" y="${barY + 21}" text-anchor="middle" class="t-mono" font-size="10" fill="${MUTED}">Other ${conc.companyCount - top.length}</text>` : ''}
    </g>`;

  const legend = top.map((c, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const lx = 28 + col * 322;
    const ly = 196 + row * 22;
    return `<g><rect x="${lx}" y="${ly - 8}" width="9" height="9" fill="${palette[i]}"/>
      <text x="${lx + 15}" y="${ly}" class="t-sans" font-size="11" fill="${INK}">${esc(shortCompanyName(c.name))}</text>
      <text x="${lx + 288}" y="${ly}" text-anchor="end" class="t-mono" font-size="10" fill="${MUTED}">${fmtOne(c.holdings / 1e6)}M</text></g>`;
  }).join('');

  const rows = [
    ['Solana', cross.solana, TEAL],
    ['Bitcoin', cross.bitcoin, '#b45309'],
    ['Ethereum', cross.ethereum, NAVY],
  ];
  const maxPct = Math.max(...rows.map(([, r]) => r.circulatingSupplyPct), 1);
  const compY = 292;
  const comp = rows.map(([label, r, color], i) => {
    const y = compY + i * 46;
    const w = (r.circulatingSupplyPct / maxPct) * 340;
    return `<g>
      <text x="28" y="${y + 14}" class="t-serif" font-size="14" font-weight="700">${label}</text>
      <text x="110" y="${y + 13}" class="t-mono" font-size="10" fill="${MUTED}">${r.companyCount} cos</text>
      <rect x="190" y="${y}" width="${Math.max(3, w).toFixed(1)}" height="18" fill="${color}" opacity="0.9"/>
      <text x="${(190 + Math.max(3, w) + 10).toFixed(1)}" y="${y + 13}" class="t-mono" font-size="11" fill="${color}">${r.circulatingSupplyPct.toFixed(2)}% of supply</text>
      <text x="${width - 28}" y="${y + 13}" text-anchor="end" class="t-mono" font-size="11" fill="${INK}">${fmtUsd(r.totalValueUsd)}</text>
    </g>`;
  }).join('');

  return `${svgOpen(width, height, 'Corporate float concentration: SOL vs BTC vs ETH')}${defs()}
  <rect width="${width}" height="${height}" fill="${PAPER}"/>
  <text x="28" y="34" class="t-sans" font-size="10.5" letter-spacing="2.4" fill="${CRIMSON}">SOLTREASURY · CHART PLATE 03</text>
  <text x="28" y="62" class="t-serif" font-size="24" font-weight="700">Corporate Float: Who Owns It</text>
  <text x="28" y="82" class="t-sans" font-size="12" fill="${MUTED}">Top six SOL holders = ${conc.top6SharePct.toFixed(1)}% of the corporate float · HHI ${fmtInt(conc.hhiIndex)}</text>
  <text x="28" y="118" class="t-sans" font-size="10.5" letter-spacing="1.4" fill="${MUTED}">TOP-6 SOL TREASURY HOLDERS · SHARE OF ${fmtInt(conc.totalHoldings)} SOL</text>
  ${segments}
  ${legend}
  <line x1="28" y1="262" x2="${width - 28}" y2="262" class="rule"/>
  <text x="28" y="284" class="t-sans" font-size="10.5" letter-spacing="1.4" fill="${MUTED}">CROSS-CHAIN BENCHMARK · PUBLIC-COMPANY HOLDINGS AS % OF CIRCULATING SUPPLY</text>
  ${comp}
  ${footer(width, height, 'Corporate Float')}
</svg>`;
}

export function solHistorySvg(analytics, { width = 1000 } = {}) {
  const height = 430;
  const history = analytics.solHistory;
  const rows = analytics.disclosed.filter((c) => c.hasPosition);
  const weighted = analytics.headline.weightedAvgEntry;
  const upexi = rows.find((c) => c.symbol === 'UPXI.US');
  const solco = rows.find((c) => c.symbol === 'HSDT.US');
  const left = 66;
  const right = width - 186;
  const top = 96;
  const bottom = height - 78;
  const values = history.map((p) => p.v);
  const refs = [weighted, upexi?.breakEvenSolPrice, solco?.breakEvenSolPrice].filter((v) => Number.isFinite(v));
  const minV = Math.min(0, ...values, ...refs);
  const maxV = Math.max(120, ...values, ...refs);
  const x = (i) => left + (i / Math.max(1, history.length - 1)) * (right - left);
  const y = (v) => bottom - ((v - minV) / (maxV - minV)) * (bottom - top);
  const path = history.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ');
  const area = `${path} L${x(history.length - 1).toFixed(1)},${bottom} L${left},${bottom} Z`;

  const gridVals = [];
  const step = maxV > 200 ? 50 : maxV > 100 ? 25 : 20;
  for (let v = 0; v <= maxV; v += step) gridVals.push(v);
  const grid = gridVals.map((v) => `<g>
    <line x1="${left}" y1="${y(v).toFixed(1)}" x2="${right}" y2="${y(v).toFixed(1)}" class="rule" stroke-dasharray="${v === 0 ? '0' : '2 5'}"/>
    <text x="${left - 10}" y="${(y(v) + 3.5).toFixed(1)}" text-anchor="end" class="t-mono" font-size="10" fill="${MUTED}">$${v}</text>
  </g>`).join('');

  const refLine = (v, label, color, dash) => `<g>
    <line x1="${left}" y1="${y(v).toFixed(1)}" x2="${right}" y2="${y(v).toFixed(1)}" stroke="${color}" stroke-width="1.5" stroke-dasharray="${dash}"/>
    <rect x="${right + 8}" y="${(y(v) - 9).toFixed(1)}" width="170" height="18" fill="${color}"/>
    <text x="${right + 14}" y="${(y(v) + 4).toFixed(1)}" class="t-mono" font-size="9" style="fill:#ffffff">${esc(label)} $${fmtTwo(v)}</text>
  </g>`;

  const xLabels = [0, Math.floor(history.length / 3), Math.floor((2 * history.length) / 3), history.length - 1].map((i) => {
    if (!history[i]) return '';
    const d = new Date(history[i].t);
    const label = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(d);
    return `<text x="${x(i).toFixed(1)}" y="${bottom + 18}" text-anchor="middle" class="t-mono" font-size="10" fill="${MUTED}">${label}</text>`;
  }).join('');

  const last = history[history.length - 1];
  return `${svgOpen(width, height, '90-day SOL price versus corporate entry bands')}${defs()}
  <rect width="${width}" height="${height}" fill="${PAPER}"/>
  <text x="28" y="34" class="t-sans" font-size="10.5" letter-spacing="2.4" fill="${CRIMSON}">SOLTREASURY · CHART PLATE 02</text>
  <text x="28" y="62" class="t-serif" font-size="24" font-weight="700">90 Days of SOL vs Corporate Cost Bands</text>
  <text x="28" y="82" class="t-sans" font-size="12" fill="${MUTED}">Daily close · reference lines are disclosed break-even prices, not targets</text>
  ${grid}
  <path d="${area}" fill="${TEAL}" opacity="0.08"/>
  <path d="${path}" fill="none" stroke="${INK}" stroke-width="1.8"/>
  ${Number.isFinite(weighted) ? refLine(weighted, 'Weighted avg cost', CRIMSON, '6 4') : ''}
  ${upexi ? refLine(upexi.breakEvenSolPrice, 'Upexi', NAVY, '3 4') : ''}
  ${solco ? refLine(solco.breakEvenSolPrice, 'Solana Company', '#7c3aed', '3 4') : ''}
  ${last ? `<circle cx="${x(history.length - 1).toFixed(1)}" cy="${y(last.v).toFixed(1)}" r="4" fill="${PAPER}" stroke="${INK}" stroke-width="2"/>
  <text x="${(x(history.length - 1) - 8).toFixed(1)}" y="${(y(last.v) - 12).toFixed(1)}" text-anchor="end" class="t-mono" font-size="11" fill="${INK}">$${fmtTwo(last.v)}</text>` : ''}
  ${xLabels}
  ${footer(width, height, '90-Day SOL vs Cost Bands')}
</svg>`;
}

export const PALETTE = { INK, PAPER, CRIMSON, TEAL, NAVY, RULE, MUTED, SERIF, SANS, MONO };
