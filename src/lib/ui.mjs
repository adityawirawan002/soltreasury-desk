// FT / Economist editorial broadsheet UI. Server-rendered HTML + inline CSS + vanilla JS.
// All interpolated strings are escaped. No external fonts, scripts, or network requests.

import {
  esc, fmtInt, fmtOne, fmtTwo, fmtUsd, fmtUsdExact, fmtPct, fmtSignedPct,
  formatDate, formatDateTime, shortCompanyName,
} from './format.mjs';
import { breakevenLadderSvg, concentrationSvg, solHistorySvg } from './charts.mjs';
import { generateBrief } from './analytics.mjs';

function css() {
  return `
:root{
  --paper:#f6f1e9; --plate:#ffffff; --ink:#1c1917; --ink-2:#3f3a34; --muted:#6b6257;
  --rule:#d8cfc0; --rule-strong:#b9ad99; --crimson:#b91c1c; --teal:#0f766e; --navy:#1e3a5f;
  --serif:Georgia,"Times New Roman",serif;
  --sans:"Helvetica Neue",Helvetica,Arial,sans-serif;
  --mono:"SFMono-Regular","Roboto Mono",Menlo,Consolas,monospace;
}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;scroll-behavior:smooth}
body{margin:0;background:var(--paper);color:var(--ink);font-family:var(--serif);font-size:17px;line-height:1.55;
  background-image:radial-gradient(rgba(28,25,23,.035) 1px,transparent 1px);background-size:4px 4px}
::selection{background:#f3d5c8;color:#1c1917}
a{color:inherit}
a:focus-visible,button:focus-visible,input:focus-visible,[tabindex]:focus-visible{outline:2px solid var(--crimson);outline-offset:3px}
button{font:inherit;color:inherit}
.wrap{max-width:1240px;margin:0 auto;padding:0 28px}
.mono{font-family:var(--mono);font-variant-numeric:tabular-nums}
.sans{font-family:var(--sans)}
.smallcaps{font-family:var(--sans);text-transform:uppercase;letter-spacing:.14em;font-size:11px;font-weight:700}
.rule{border:0;border-top:1px solid var(--rule);margin:0}
.rule-thick{border:0;border-top:3px double var(--ink);margin:0}

/* Masthead */
.masthead{padding:20px 0 0}
.mast-top{display:flex;justify-content:space-between;align-items:flex-start;gap:18px;padding-bottom:12px}
.mast-date{font-family:var(--sans);font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--muted);line-height:1.7}
.mast-date b{color:var(--ink);font-weight:700}
.mast-actions{display:flex;gap:8px;align-items:center;flex-wrap:wrap;justify-content:flex-end}
.toggle{display:inline-flex;border:1px solid var(--ink);background:transparent}
.toggle a{font-family:var(--sans);font-size:11px;letter-spacing:.12em;text-transform:uppercase;text-decoration:none;padding:7px 12px;font-weight:700}
.toggle a+a{border-left:1px solid var(--ink)}
.toggle a[aria-current="page"]{background:var(--ink);color:var(--paper)}
.chip{font-family:var(--mono);font-size:10.5px;border:1px solid var(--rule-strong);padding:6px 9px;color:var(--ink-2);background:rgba(255,255,255,.45)}
.mast-title{display:flex;align-items:flex-end;justify-content:space-between;gap:24px;border-top:3px solid var(--ink);border-bottom:1px solid var(--ink);padding:14px 0 12px}
.wordmark{font-family:var(--serif);font-weight:700;font-size:clamp(38px,7.2vw,82px);letter-spacing:-.035em;line-height:.92;margin:0}
.wordmark span{color:var(--crimson)}
.mast-sub{max-width:372px;text-align:right;font-family:var(--sans);font-size:11px;line-height:1.55;letter-spacing:.02em;color:var(--ink-2)}
.mast-sub b{display:block;text-transform:uppercase;letter-spacing:.11em;font-size:10px;color:var(--crimson);margin-bottom:4px}
.mast-rule{display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px 12px;font-family:var(--sans);font-size:10px;letter-spacing:.1em;text-transform:uppercase;color:var(--muted);padding:7px 0;border-bottom:1px solid var(--rule)}
.mast-rule span{white-space:normal}

/* Lead */
.lead{display:grid;grid-template-columns:minmax(0,1.55fr) minmax(0,1fr);gap:34px;padding:30px 0 8px;align-items:start}
.lead h1{font-size:clamp(30px,4.3vw,54px);line-height:1.02;letter-spacing:-.03em;margin:0 0 16px;font-weight:700;text-wrap:balance}
.lead h1 em{font-style:italic;color:var(--crimson)}
.deck{font-size:19px;line-height:1.5;color:var(--ink-2);margin:0 0 16px;max-width:62ch}
.byline{font-family:var(--sans);font-size:10.5px;letter-spacing:.12em;text-transform:uppercase;color:var(--muted);border-top:1px solid var(--rule);padding-top:10px;display:flex;gap:14px;flex-wrap:wrap}
.lead-note{border-left:3px solid var(--crimson);padding:2px 0 2px 14px;font-size:14.5px;line-height:1.5;color:var(--ink-2)}
.lead-note b{color:var(--ink)}

/* KPI strip */
.kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));border-top:3px solid var(--ink);border-bottom:1px solid var(--ink);margin-top:8px}
.kpi{padding:16px 18px 18px;border-right:1px solid var(--rule)}
.kpi:first-child{padding-left:0}
.kpi:last-child{border-right:0;padding-right:0}
.kpi-label{font-family:var(--sans);text-transform:uppercase;letter-spacing:.12em;font-size:10px;font-weight:700;color:var(--muted);min-height:26px;display:block}
.kpi-value{font-family:var(--mono);font-variant-numeric:tabular-nums;font-size:clamp(24px,3.1vw,38px);font-weight:700;letter-spacing:-.03em;line-height:1.05;display:block;margin:4px 0 4px}
.kpi-value.teal{color:var(--teal)} .kpi-value.crimson{color:var(--crimson)} .kpi-value.navy{color:var(--navy)}
.kpi-note{font-family:var(--sans);font-size:11.5px;line-height:1.45;color:var(--ink-2);display:block}
.kpi-note b{font-weight:700}

/* Sections */
.section{padding:34px 0 8px}
.section-head{display:flex;justify-content:space-between;align-items:flex-end;gap:18px;border-bottom:1px solid var(--ink);padding-bottom:8px;margin-bottom:18px}
.section-head h2{font-size:clamp(24px,3vw,34px);line-height:1.05;letter-spacing:-.025em;margin:0;font-weight:700}
.section-head .dek{font-family:var(--sans);font-size:12px;color:var(--muted);max-width:46ch;text-align:right;line-height:1.5}
.plate-label{font-family:var(--sans);text-transform:uppercase;letter-spacing:.14em;font-size:10px;font-weight:700;color:var(--crimson)}

/* Stress desk */
.stress{background:var(--ink);color:var(--paper);padding:0;margin-top:22px}
.stress-inner{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:0}
.stress-main{padding:24px 26px 22px}
.stress-side{padding:24px 26px 22px;border-left:1px solid rgba(246,241,233,.22);background:rgba(255,255,255,.03)}
.stress h3{margin:0 0 4px;font-size:24px;letter-spacing:-.02em;line-height:1.1}
.stress .stress-sub{font-family:var(--sans);font-size:12px;color:#d6cdbf;margin:0 0 18px;line-height:1.5;max-width:60ch}
.stress-readout{display:flex;align-items:baseline;gap:10px;margin-bottom:2px}
.stress-price{font-family:var(--mono);font-variant-numeric:tabular-nums;font-size:clamp(40px,6vw,64px);font-weight:700;letter-spacing:-.04em;line-height:1;color:#fff}
.stress-price small{font-size:18px;letter-spacing:0;color:#d6cdbf;font-weight:400}
.stress-delta{font-family:var(--mono);font-size:13px;color:#f0b4a8}
.stress-delta.pos{color:#8fd3c7}
input[type=range]{-webkit-appearance:none;appearance:none;width:100%;height:26px;background:transparent;margin:12px 0 2px;cursor:ew-resize}
input[type=range]::-webkit-slider-runnable-track{height:4px;background:linear-gradient(90deg,var(--crimson) 0%,#8a6a4f 48%,var(--teal) 100%)}
input[type=range]::-moz-range-track{height:4px;background:linear-gradient(90deg,var(--crimson) 0%,#8a6a4f 48%,var(--teal) 100%)}
input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:18px;height:18px;margin-top:-7px;border-radius:50%;background:var(--paper);border:3px solid var(--ink);box-shadow:0 0 0 1px var(--paper)}
input[type=range]::-moz-range-thumb{width:14px;height:14px;border-radius:50%;background:var(--paper);border:3px solid var(--ink)}
.range-scale{display:flex;justify-content:space-between;font-family:var(--mono);font-size:10px;color:#b8ae9f;margin-top:2px}
.presets{display:flex;gap:6px;flex-wrap:wrap;margin-top:14px}
.presets button{font-family:var(--mono);font-size:11px;padding:5px 9px;background:transparent;border:1px solid rgba(246,241,233,.35);color:var(--paper);cursor:pointer}
.presets button:hover,.presets button[aria-pressed="true"]{background:var(--paper);color:var(--ink);border-color:var(--paper)}
.stress-stat{display:flex;justify-content:space-between;gap:12px;padding:9px 0;border-bottom:1px solid rgba(246,241,233,.18);font-family:var(--sans);font-size:12px;color:#d6cdbf}
.stress-stat b{font-family:var(--mono);font-size:14px;color:#fff;font-weight:700;font-variant-numeric:tabular-nums;text-align:right}
.stress-stat:last-of-type{border-bottom:0}
.stress-counter{font-family:var(--mono);font-size:clamp(28px,4vw,40px);font-weight:700;line-height:1;margin:6px 0 2px;color:#fff}
.stress-counter small{font-family:var(--sans);font-size:12px;font-weight:400;color:#d6cdbf;letter-spacing:.02em}
.stress-meter{height:6px;background:rgba(246,241,233,.18);margin:10px 0 14px;overflow:hidden}
.stress-meter i{display:block;height:100%;background:var(--teal);width:0%;transition:width .18s ease-out}

/* Charts */
.plate{background:var(--plate);border:1px solid var(--rule);padding:10px;margin:18px 0;overflow:hidden}
.plate svg{display:block;width:100%;height:auto}
.plate figcaption{font-family:var(--sans);font-size:11px;color:var(--muted);padding:8px 6px 2px;line-height:1.5;border-top:1px solid var(--rule);margin-top:8px}
.two-col{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:22px;align-items:start}

/* Ledger */
.ledger-tools{display:flex;justify-content:space-between;gap:14px;align-items:center;flex-wrap:wrap;margin-bottom:10px}
.tabs{display:flex;flex-wrap:wrap;border:1px solid var(--ink);background:rgba(255,255,255,.4)}
.tabs button{font-family:var(--sans);font-size:11px;letter-spacing:.06em;text-transform:uppercase;font-weight:700;padding:8px 12px;background:transparent;border:0;border-right:1px solid var(--rule-strong);cursor:pointer}
.tabs button:last-child{border-right:0}
.tabs button[aria-selected="true"]{background:var(--ink);color:var(--paper)}
.sort-note{font-family:var(--sans);font-size:11px;color:var(--muted)}
.table-scroll{overflow-x:auto;border-top:2px solid var(--ink);border-bottom:1px solid var(--ink);background:rgba(255,255,255,.45);-webkit-overflow-scrolling:touch}
table.ledger{width:100%;border-collapse:collapse;font-family:var(--sans);font-size:12.5px;min-width:860px}
table.ledger thead th{font-size:10px;text-transform:uppercase;letter-spacing:.1em;text-align:right;padding:9px 10px;border-bottom:1px solid var(--ink);color:var(--ink-2);white-space:nowrap;background:rgba(246,241,233,.8)}
table.ledger thead th:first-child,table.ledger thead th:nth-child(2){text-align:left}
table.ledger thead th button{background:none;border:0;padding:0;font:inherit;color:inherit;cursor:pointer;text-transform:inherit;letter-spacing:inherit}
table.ledger thead th button:hover{color:var(--crimson)}
table.ledger thead th button[data-active="true"]{color:var(--crimson);text-decoration:underline;text-underline-offset:3px}
table.ledger tbody td{padding:9px 10px;border-bottom:1px solid #e7dfd2;text-align:right;font-family:var(--mono);font-variant-numeric:tabular-nums;white-space:nowrap}
table.ledger tbody td:first-child{text-align:left;font-family:var(--serif);font-size:14px;white-space:normal;min-width:190px}
table.ledger tbody td:nth-child(2){text-align:left;font-family:var(--mono);font-size:10.5px;color:var(--muted)}
table.ledger tbody tr:hover{background:#fbf7f0}
table.ledger tbody tr.is-undisclosed{background:rgba(107,98,87,.045)}
.tag{display:inline-block;font-family:var(--sans);font-size:9.5px;text-transform:uppercase;letter-spacing:.1em;font-weight:700;padding:2px 6px;border:1px solid currentColor;line-height:1.5}
.tag.disc{color:var(--teal)} .tag.undisc{color:var(--muted)} .tag.deep{color:var(--crimson)} .tag.mild{color:#a16207} .tag.above{color:var(--teal)}
.status-cell{text-align:right}
.num-neg{color:var(--crimson)} .num-pos{color:var(--teal)} .num-muted{color:var(--muted)}
.ledger-foot{display:flex;justify-content:space-between;gap:14px;flex-wrap:wrap;font-family:var(--sans);font-size:11px;color:var(--muted);padding:10px 0 0;line-height:1.5}

/* Filings */
.filings{background:var(--plate);border:1px solid var(--rule);padding:18px 20px}
.filings h3{margin:0 0 2px;font-size:22px;letter-spacing:-.02em}
.filings .sub{font-family:var(--sans);font-size:11.5px;color:var(--muted);margin:0 0 14px}
.filing-list{list-style:none;margin:0;padding:0;max-height:520px;overflow-y:auto;scrollbar-width:thin;scrollbar-color:var(--rule-strong) transparent}
.filing-list li{display:grid;grid-template-columns:64px 1fr auto;gap:10px;padding:9px 0;border-bottom:1px solid #e7dfd2;align-items:baseline}
.filing-list li:last-child{border-bottom:0}
.filing-date{font-family:var(--mono);font-size:10.5px;color:var(--muted);white-space:nowrap}
.filing-body{min-width:0}
.filing-body a{text-decoration:none;font-family:var(--sans);font-size:12px;font-weight:700;line-height:1.35;display:inline-block}
.filing-body a:hover{color:var(--crimson);text-decoration:underline;text-underline-offset:2px}
.filing-body span{display:block;font-family:var(--mono);font-size:10px;color:var(--muted);margin-top:1px}
.filing-amt{font-family:var(--mono);font-size:11.5px;text-align:right;white-space:nowrap}
.filing-amt .buy{color:var(--teal)} .filing-amt .sell{color:var(--crimson)}
.filing-amt small{display:block;font-size:9.5px;color:var(--muted)}

/* Embed studio */
.studio{background:var(--plate);border:1px solid var(--ink);margin-top:24px}
.studio-head{padding:18px 22px;border-bottom:1px solid var(--ink);display:flex;justify-content:space-between;gap:16px;align-items:flex-end;flex-wrap:wrap}
.studio-head h3{margin:0;font-size:26px;letter-spacing:-.025em}
.studio-head p{margin:3px 0 0;font-family:var(--sans);font-size:12px;color:var(--muted);max-width:70ch}
.studio-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr)}
.studio-tabs{display:flex;flex-wrap:wrap;border-bottom:1px solid var(--rule);padding:10px 14px 0;gap:2px}
.studio-tabs button{font-family:var(--sans);font-size:10.5px;letter-spacing:.08em;text-transform:uppercase;font-weight:700;background:none;border:0;border-bottom:2px solid transparent;padding:7px 10px;cursor:pointer;color:var(--muted)}
.studio-tabs button[aria-selected="true"]{color:var(--ink);border-bottom-color:var(--crimson)}
.studio-code{grid-column:1;padding:14px 16px 18px;min-width:0;border-right:1px solid var(--rule)}
.studio-code pre{margin:0;background:var(--ink);color:#f6f1e9;padding:14px;font-family:var(--mono);font-size:11px;line-height:1.55;overflow:auto;max-height:270px;white-space:pre-wrap;word-break:break-word}
.copy-row{display:flex;gap:8px;align-items:center;margin-top:10px;flex-wrap:wrap}
.copy-btn{font-family:var(--sans);font-size:10.5px;text-transform:uppercase;letter-spacing:.1em;font-weight:700;background:var(--crimson);color:#fff;border:1px solid var(--crimson);padding:7px 12px;cursor:pointer}
.copy-btn:hover{background:#8f1515;border-color:#8f1515}
.copy-btn.secondary{background:transparent;color:var(--ink);border-color:var(--ink)}
.copy-btn.secondary:hover{background:var(--ink);color:var(--paper)}
.copy-note{font-family:var(--sans);font-size:10.5px;color:var(--muted)}
.studio-preview{grid-column:2;padding:14px 16px 18px;background:#faf7f1;min-width:0}
.preview-label{font-family:var(--sans);font-size:10px;text-transform:uppercase;letter-spacing:.12em;color:var(--muted);margin-bottom:8px;font-weight:700}
.preview-frame{border:1px solid var(--rule);background:var(--paper);min-height:220px;display:grid;place-items:center;overflow:hidden;padding:8px}
.preview-frame img{display:block;width:100%;height:auto}
.preview-frame iframe{display:block;width:100%;height:280px;border:0;background:var(--paper)}
.preview-text{font-family:var(--mono);font-size:11px;line-height:1.6;white-space:pre-wrap;max-height:300px;overflow:auto;text-align:left;width:100%;margin:0}
[hidden]{display:none !important}

/* Footer */
.footer{margin-top:44px;border-top:3px double var(--ink);padding:20px 0 42px}
.footer-grid{display:grid;grid-template-columns:1.5fr 1fr 1fr;gap:26px}
.footer p{font-family:var(--sans);font-size:11.5px;line-height:1.65;color:var(--muted);margin:0 0 6px}
.footer b{color:var(--ink)}
.footer .mark{font-family:var(--serif);font-size:20px;font-weight:700;letter-spacing:-.02em;color:var(--ink)}
.footer .mark span{color:var(--crimson)}
.notice{border:1px solid #d9b48f;background:#fbefe2;padding:10px 14px;font-family:var(--sans);font-size:12px;line-height:1.5;color:#6b3f1d;margin:14px 0 0}
.notice b{color:#4a2a10}

/* Responsive */
@media (max-width:1000px){
  .lead{grid-template-columns:1fr;gap:18px}
  .mast-sub{display:none}
  .kpis{grid-template-columns:repeat(2,minmax(0,1fr))}
  .kpi:nth-child(2){border-right:0;padding-right:0}
  .kpi:nth-child(3){padding-left:0;border-top:1px solid var(--rule)}
  .kpi:nth-child(4){border-top:1px solid var(--rule);border-right:0;padding-right:0}
  .stress-inner{grid-template-columns:1fr}
  .stress-side{border-left:0;border-top:1px solid rgba(246,241,233,.22)}
  .two-col{grid-template-columns:1fr}
  .studio-grid{grid-template-columns:1fr}
  .studio-code{grid-column:1;border-right:0;border-bottom:1px solid var(--rule)}
  .studio-preview{grid-column:1}
  .footer-grid{grid-template-columns:1fr 1fr}
}
@media (max-width:640px){
  body{font-size:16px}
  .wrap{padding:0 16px}
  .masthead{padding-top:12px}
  .mast-top{flex-direction:column;gap:8px}
  .mast-actions{justify-content:flex-start}
  .mast-title{flex-direction:column;align-items:flex-start;gap:8px}
  .mast-rule span:nth-child(2){display:none}
  .lead{padding-top:20px}
  .lead h1{font-size:clamp(30px,9vw,40px)}
  .deck{font-size:17px}
  .kpis{grid-template-columns:1fr 1fr}
  .kpi{padding:12px 12px 14px}
  .kpi:first-child{padding-left:12px}
  .kpi-value{font-size:26px}
  .section{padding-top:26px}
  .section-head{flex-direction:column;align-items:flex-start;gap:4px}
  .section-head .dek{text-align:left}
  .stress-main,.stress-side{padding:20px 18px}
  .stress-price{font-size:46px}
  .plate{padding:6px}
  .filing-list li{grid-template-columns:52px 1fr;row-gap:2px}
  .filing-amt{grid-column:2;text-align:left}
  .studio-head{padding:14px 16px}
  .studio-code,.studio-preview{padding:12px}
  .footer-grid{grid-template-columns:1fr}
}
@media (prefers-reduced-motion:reduce){
  html{scroll-behavior:auto}
  *{transition:none !important;animation:none !important}
}
`;
}

function clientScript(analytics) {
  const payload = {
    spot: analytics.headline.spotPrice,
    companies: analytics.companies.map((c) => ({
      name: c.name, symbol: c.symbol, holdings: c.totalHoldings, entryUsd: c.entryUsd,
      costDisclosed: c.costDisclosed, hasPosition: c.hasPosition,
      breakEvenSolPrice: c.breakEvenSolPrice, riskTier: c.riskTier,
    })),
  };
  const json = JSON.stringify(payload).replaceAll('<', '\\u003c');
  return `
(function(){
  var DATA = ${json};
  var state = { price: DATA.spot, filter: 'all', sort: 'holdings', dir: -1 };
  var fmt = new Intl.NumberFormat('en-US',{maximumFractionDigits:0});
  var fmt2 = new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
  var money = function(n){
    var a=Math.abs(n), s=n<0?'−':'';
    if(a>=1e9) return s+'$'+fmt2.format(a/1e9)+'B';
    if(a>=1e6) return s+'$'+fmt2.format(a/1e6)+'M';
    if(a>=1e3) return s+'$'+fmt.format(a);
    return s+'$'+fmt2.format(a);
  };
  var sol = function(n){
    if(n>=1e6) return fmt2.format(n/1e6)+'M';
    if(n>=1e3) return fmt2.format(n/1e3)+'K';
    return fmt.format(n);
  };
  var rows = DATA.companies;
  function valueAt(c){ return c.holdings * state.price; }
  function pnlAt(c){ return c.costDisclosed && c.hasPosition ? valueAt(c) - c.entryUsd : null; }
  function statusAt(c){
    if(!c.costDisclosed) return 'undisclosed';
    if(!c.hasPosition) return 'no_position';
    return state.price >= c.breakEvenSolPrice ? 'above' : 'below';
  }
  function visible(){
    var out = rows.filter(function(c){
      if(state.filter==='disclosed') return c.costDisclosed;
      if(state.filter==='undisclosed') return !c.costDisclosed;
      return true;
    });
    out = out.slice().sort(function(a,b){
      var va, vb;
      if(state.sort==='holdings'){ va=a.holdings; vb=b.holdings; }
      else if(state.sort==='breakeven'){
        va = a.breakEvenSolPrice===null?Infinity:a.breakEvenSolPrice;
        vb = b.breakEvenSolPrice===null?Infinity:b.breakEvenSolPrice;
        return (va-vb)*state.dir;
      } else {
        va = a.breakEvenSolPrice? (state.price/a.breakEvenSolPrice-1)*100 : (a.costDisclosed?-999:Infinity);
        vb = b.breakEvenSolPrice? (state.price/b.breakEvenSolPrice-1)*100 : (b.costDisclosed?-999:Infinity);
      }
      return (va-vb)*state.dir;
    });
    return out;
  }
  function render(){
    var list = visible();
    var tbody = document.getElementById('ledger-body');
    if(tbody){
      tbody.innerHTML = list.map(function(c){
        var st = statusAt(c);
        var pnl = pnlAt(c);
        var dd = c.breakEvenSolPrice ? (state.price/c.breakEvenSolPrice-1)*100 : null;
        var status = st==='above' ? '<span class="tag above">Above cost</span>'
          : st==='below' ? (dd<=-50?'<span class="tag deep">Deep underwater</span>':'<span class="tag mild">Underwater</span>')
          : st==='no_position' ? '<span class="tag undisc">No position</span>'
          : '<span class="tag undisc">Undisclosed</span>';
        return '<tr class="'+(c.costDisclosed?'':'is-undisclosed')+'">'
          +'<td>'+esc(c.name)+'</td>'
          +'<td>'+esc(c.symbol)+'</td>'
          +'<td>'+fmt.format(c.holdings)+'</td>'
          +'<td>'+(c.costDisclosed?'<span class="tag disc">Disclosed</span>':'<span class="tag undisc">Undisclosed</span>')+'</td>'
          +'<td class="'+(c.breakEvenSolPrice?'':'num-muted')+'">'+(c.breakEvenSolPrice?'$'+fmt2.format(c.breakEvenSolPrice):'—')+'</td>'
          +'<td class="'+(pnl===null?'num-muted':pnl<0?'num-neg':'num-pos')+'">'+(pnl===null?'—':money(pnl))+'</td>'
          +'<td class="'+(dd===null?'num-muted':dd<0?'num-neg':'num-pos')+'">'+(dd===null?'—':(dd>0?'+':'−')+fmt2.format(Math.abs(dd))+'%')+'</td>'
          +'<td class="status-cell">'+status+'</td>'
          +'</tr>';
      }).join('');
    }
    var countEl = document.getElementById('ledger-count');
    if(countEl) countEl.textContent = list.length;
    var priceEl = document.getElementById('stress-price');
    if(priceEl) priceEl.innerHTML = '$'+fmt2.format(state.price)+' <small>SOL</small>';
    var deltaEl = document.getElementById('stress-delta');
    if(deltaEl){
      var d = (state.price/DATA.spot-1)*100;
      deltaEl.textContent = (d>0?'+':'')+d.toFixed(1)+'% vs capture';
      deltaEl.className = 'stress-delta'+(d>=0?' pos':'');
    }
    var totalEl = document.getElementById('stress-total');
    if(totalEl) totalEl.textContent = money(rows.reduce(function(s,c){return s+valueAt(c);},0));
    var cohortEl = document.getElementById('stress-cohort');
    if(cohortEl){
      var dh=0, dc=0;
      rows.forEach(function(c){ if(c.costDisclosed&&c.hasPosition){ dh+=c.holdings; dc+=c.entryUsd; } });
      var v=dh*state.price;
      cohortEl.textContent = money(v-dc);
      cohortEl.className = v-dc<0?'num-neg':'num-pos';
    }
    var counterEl = document.getElementById('stress-count');
    if(counterEl) counterEl.textContent = rows.filter(function(c){return c.costDisclosed&&c.hasPosition&&state.price>=c.breakEvenSolPrice;}).length;
    var denomEl = document.getElementById('stress-denom');
    if(denomEl) denomEl.textContent = rows.filter(function(c){return c.costDisclosed&&c.hasPosition;}).length;
    var meter = document.getElementById('stress-meter-fill');
    if(meter){
      var denom = rows.filter(function(c){return c.costDisclosed&&c.hasPosition;}).length || 1;
      meter.style.width = (rows.filter(function(c){return c.costDisclosed&&c.hasPosition&&state.price>=c.breakEvenSolPrice;}).length/denom*100)+'%';
    }
    var slider = document.getElementById('stress-slider');
    if(slider && Number(slider.value)!==Math.round(state.price)) slider.value = String(Math.round(state.price));
    document.querySelectorAll('.presets button').forEach(function(b){
      b.setAttribute('aria-pressed', String(Number(b.dataset.price)===Math.round(state.price)));
    });
  }
  function esc(s){ return String(s).replace(/[&<>"']/g,function(ch){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch];}); }
  var slider = document.getElementById('stress-slider');
  if(slider){
    slider.addEventListener('input', function(){ state.price = Number(slider.value); render(); });
  }
  document.querySelectorAll('.presets button').forEach(function(b){
    b.addEventListener('click', function(){ state.price = Number(b.dataset.price); render(); });
  });
  document.querySelectorAll('.tabs button').forEach(function(b){
    b.addEventListener('click', function(){
      document.querySelectorAll('.tabs button').forEach(function(x){ x.setAttribute('aria-selected','false'); });
      b.setAttribute('aria-selected','true');
      state.filter = b.dataset.filter;
      render();
    });
  });
  document.querySelectorAll('th button[data-sort]').forEach(function(b){
    b.addEventListener('click', function(){
      var key = b.dataset.sort;
      if(state.sort===key) state.dir *= -1; else { state.sort=key; state.dir = key==='holdings'?-1:1; }
      document.querySelectorAll('th button[data-sort]').forEach(function(x){ x.setAttribute('data-active','false'); });
      b.setAttribute('data-active','true');
      render();
    });
  });
  var tabs = document.querySelectorAll('.studio-tabs button');
  tabs.forEach(function(b){
    b.addEventListener('click', function(){
      tabs.forEach(function(x){ x.setAttribute('aria-selected','false'); });
      b.setAttribute('aria-selected','true');
      document.querySelectorAll('[data-panel]').forEach(function(p){ p.hidden = p.dataset.panel !== b.dataset.tab; });
      document.querySelectorAll('[data-preview]').forEach(function(p){ p.hidden = p.dataset.preview !== b.dataset.tab; });
    });
  });
  document.querySelectorAll('[data-copy]').forEach(function(btn){
    btn.addEventListener('click', function(){
      var target = document.getElementById(btn.dataset.copy);
      if(!target) return;
      var text = target.textContent || '';
      var done = function(){
        var old = btn.textContent;
        btn.textContent = 'Copied';
        setTimeout(function(){ btn.textContent = old; }, 1400);
      };
      if(navigator.clipboard && navigator.clipboard.writeText){
        navigator.clipboard.writeText(text).then(done, function(){ fallback(text); done(); });
      } else { fallback(text); done(); }
    });
  });
  function fallback(text){
    var ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly',''); ta.style.position='absolute'; ta.style.left='-9999px';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch(e){}
    document.body.removeChild(ta);
  }
  render();
})();
`;
}

function modeToggle(mode, origin) {
  const demo = `${origin}/?mode=demo`;
  const live = `${origin}/?mode=live`;
  return `<nav class="toggle" aria-label="Data mode">
    <a href="${esc(demo)}"${mode === 'demo' ? ' aria-current="page"' : ''}>Demo</a>
    <a href="${esc(live)}"${mode === 'live' ? ' aria-current="page"' : ''}>Live</a>
  </nav>`;
}

function renderKpis(a) {
  const h = a.headline;
  return `<section class="kpis" aria-label="Key metrics">
    <div class="kpi">
      <span class="kpi-label">Corporate SOL float</span>
      <span class="kpi-value navy">${fmtTwo(h.totalCorporateSol / 1e6)}M</span>
      <span class="kpi-note"><b>${fmtPct(h.circulatingPct, 2)}</b> of circulating supply · ${h.companyCount} filers</span>
    </div>
    <div class="kpi">
      <span class="kpi-label">Network inflation absorbed</span>
      <span class="kpi-value teal">${fmtInt(h.daysOfInflationHeld)}<span style="font-size:.5em"> days</span></span>
      <span class="kpi-note">${fmtTwo(h.annualIssuanceSol / 1e6)}M SOL annual issuance at ${fmtPct(h.inflationRate * 100, 2)}</span>
    </div>
    <div class="kpi">
      <span class="kpi-label">Disclosed cohort cost vs spot</span>
      <span class="kpi-value crimson">$${fmtTwo(h.weightedAvgEntry)}</span>
      <span class="kpi-note">vs <b>$${fmtTwo(h.spotPrice)}</b> spot · ${fmtSignedPct(h.pnlPct, 1)} unrealized</span>
    </div>
    <div class="kpi">
      <span class="kpi-label">Top-3 concentration</span>
      <span class="kpi-value">${fmtPct(h.top3SharePct, 1)}</span>
      <span class="kpi-note">HHI <b>${fmtInt(h.hhiIndex)}</b> · top filer ${fmtPct(a.concentration.top1SharePct, 1)}</span>
    </div>
  </section>`;
}

function renderLedger(a) {
  const h = a.headline;
  return `<section class="section" id="ledger">
    <div class="section-head">
      <h2>The 24-company treasury ledger</h2>
      <p class="dek">Cost basis is shown only where a company disclosed it. “Undisclosed” means unknown — never a $0 entry.</p>
    </div>
    <div class="ledger-tools">
      <div class="tabs" role="tablist" aria-label="Filter companies">
        <button role="tab" aria-selected="true" data-filter="all">All ${h.companyCount}</button>
        <button role="tab" aria-selected="false" data-filter="disclosed">Disclosed cost (${h.disclosedCount})</button>
        <button role="tab" aria-selected="false" data-filter="undisclosed">Undisclosed (${h.undisclosedCount})</button>
      </div>
      <span class="sort-note">Showing <b id="ledger-count">${h.companyCount}</b> · click a column to sort · stress price applied live</span>
    </div>
    <div class="table-scroll">
      <table class="ledger">
        <thead><tr>
          <th scope="col">Company</th>
          <th scope="col">Ticker</th>
          <th scope="col"><button data-sort="holdings" data-active="true" type="button">Holdings (SOL)</button></th>
          <th scope="col">Cost basis</th>
          <th scope="col"><button data-sort="breakeven" data-active="false" type="button">Break-even</button></th>
          <th scope="col">Unrealized P&amp;L</th>
          <th scope="col"><button data-sort="drawdown" data-active="false" type="button">Drawdown</button></th>
          <th scope="col">Status at stress</th>
        </tr></thead>
        <tbody id="ledger-body">
          ${a.companies
            .slice()
            .sort((x, y) => y.totalHoldings - x.totalHoldings)
            .map((c) => {
              const be = c.breakEvenSolPrice;
              const pnl = c.unrealizedPnlUsd;
              const dd = c.drawdownPct;
              const status = c.costDisclosed
                ? c.hasPosition
                  ? c.riskTier === 'above_cost'
                    ? '<span class="tag above">Above cost</span>'
                    : dd <= -50
                      ? '<span class="tag deep">Deep underwater</span>'
                      : '<span class="tag mild">Underwater</span>'
                  : '<span class="tag undisc">No position</span>'
                : '<span class="tag undisc">Undisclosed</span>';
              return `<tr class="${c.costDisclosed ? '' : 'is-undisclosed'}">
                <td>${esc(c.name)}</td>
                <td>${esc(c.symbol)}</td>
                <td>${fmtInt(c.totalHoldings)}</td>
                <td>${c.costDisclosed ? '<span class="tag disc">Disclosed</span>' : '<span class="tag undisc">Undisclosed</span>'}</td>
                <td class="${be ? '' : 'num-muted'}">${be ? `$${fmtTwo(be)}` : '—'}</td>
                <td class="${pnl === null ? 'num-muted' : pnl < 0 ? 'num-neg' : 'num-pos'}">${pnl === null ? '—' : fmtUsdExact(pnl)}</td>
                <td class="${dd === null ? 'num-muted' : dd < 0 ? 'num-neg' : 'num-pos'}">${dd === null ? '—' : `${dd > 0 ? '+' : '−'}${fmtTwo(Math.abs(dd))}%`}</td>
                <td class="status-cell">${status}</td>
              </tr>`;
            })
            .join('')}
        </tbody>
      </table>
    </div>
    <p class="ledger-foot">
      <span><b>${h.disclosedCount}</b> disclosed · <b>${h.disclosedWithPositionCount}</b> with a position · <b>${h.undisclosedCount}</b> undisclosed</span>
      <span>Disclosed cohort: ${fmtInt(h.disclosedHoldings)} SOL at $${fmtTwo(h.weightedAvgEntry)} weighted cost.</span>
    </p>
  </section>`;
}

function renderFilings(a) {
  const t = a.timeline;
  const rows = t.rows.slice(0, 24);
  return `<section class="section" id="filings">
    <div class="section-head">
      <h2>Primary filings: who bought, who sold</h2>
      <p class="dek">Reverse-chronological from CoinGecko’s transaction history. Only priced filings show an execution price.</p>
    </div>
    <div class="two-col">
      <figure class="plate" style="margin:0">
        ${concentrationSvg(a)}
        <figcaption>Corporate float share is computed across the 24 reporting companies, not against total SOL supply. Cross-chain bars use CoinGecko’s market-cap dominance field.</figcaption>
      </figure>
      <div class="filings">
        <h3>Filing tape</h3>
        <p class="sub">${t.count} filings · ${t.buyCount} buys · ${t.sellCount} sells · net ${t.netSolDelta >= 0 ? '+' : '−'}${fmtInt(Math.abs(t.netSolDelta))} SOL across listed filings</p>
        <ul class="filing-list">
          ${rows.map((r) => `<li>
            <span class="filing-date">${formatDate(r.isoDate)}</span>
            <span class="filing-body">
              <a href="${esc(r.sourceUrl)}" target="_blank" rel="noopener noreferrer">${esc(r.company)}</a>
              <span>${r.type === 'buy' ? 'Acquired' : 'Disposed'} ${fmtInt(r.absSol)} SOL${r.execPriceUsd ? ` @ $${fmtTwo(r.execPriceUsd)}` : ' · value undisclosed'}</span>
            </span>
            <span class="filing-amt">
              <span class="${r.type === 'buy' ? 'buy' : 'sell'}">${r.type === 'buy' ? '+' : '−'}${fmtInt(r.absSol)}</span>
              <small>${r.execPriceUsd ? `$${fmtTwo(r.execPriceUsd)}/SOL` : 'undisclosed'}</small>
            </span>
          </li>`).join('')}
        </ul>
      </div>
    </div>
  </section>`;
}

function renderStudio(a, origin) {
  const brief = generateBrief(a);
  const svgEmbed = `<img src="${origin}/embed/breakeven.svg?mode=demo" alt="Solana corporate treasury break-even ladder — SOLTREASURY" width="1000" style="max-width:100%;height:auto" />`;
  const iframeEmbed = `<iframe src="${origin}/embed/card?mode=demo" title="SOLTREASURY corporate float card" width="100%" height="420" style="border:0;max-width:720px" loading="lazy"></iframe>`;
  return `<section class="section" id="studio">
    <div class="section-head">
      <h2>Embed &amp; publish studio</h2>
      <p class="dek">Ship the ladder, the card, the newsletter brief, or the thread. Every artifact carries CoinGecko attribution.</p>
    </div>
    <div class="studio">
      <div class="studio-head">
        <div>
          <h3>Take the desk with you</h3>
          <p>Standalone SVG charts are served with CORS <code>*</code> and a 120-second cache. Paste them into Substack, Ghost, or any blog that accepts HTML.</p>
        </div>
        <span class="chip">No build step · no API key in the embed</span>
      </div>
      <div class="studio-tabs" role="tablist" aria-label="Embed formats">
        <button role="tab" aria-selected="true" data-tab="svg">SVG embed</button>
        <button role="tab" aria-selected="false" data-tab="iframe">Iframe card</button>
        <button role="tab" aria-selected="false" data-tab="brief">Newsletter brief</button>
        <button role="tab" aria-selected="false" data-tab="thread">X thread</button>
      </div>
      <div class="studio-grid">
        <div class="studio-code">
          <div data-panel="svg">
            <pre id="code-svg">${esc(svgEmbed)}</pre>
            <div class="copy-row"><button class="copy-btn" type="button" data-copy="code-svg">Copy img embed</button><span class="copy-note">Live SVG · 1000px wide · scales to container</span></div>
          </div>
          <div data-panel="iframe" hidden>
            <pre id="code-iframe">${esc(iframeEmbed)}</pre>
            <div class="copy-row"><button class="copy-btn" type="button" data-copy="code-iframe">Copy iframe</button><span class="copy-note">Responsive card · 420px tall</span></div>
          </div>
          <div data-panel="brief" hidden>
            <pre id="code-brief">${esc(brief.markdown)}</pre>
            <div class="copy-row"><button class="copy-btn" type="button" data-copy="code-brief">Copy Markdown brief</button><span class="copy-note">Five-bullet newsletter note with provenance</span></div>
          </div>
          <div data-panel="thread" hidden>
            <pre id="code-thread">${esc(brief.thread)}</pre>
            <div class="copy-row"><button class="copy-btn" type="button" data-copy="code-thread">Copy X thread</button><span class="copy-note">Five posts · numbers update with the snapshot</span></div>
          </div>
        </div>
        <div class="studio-preview">
          <div class="preview-label">Live preview</div>
          <div class="preview-frame" data-preview="svg">
            <img src="${origin}/embed/breakeven.svg?mode=demo" alt="Preview of the SOLTREASURY break-even ladder embed" />
          </div>
          <div class="preview-frame" data-preview="iframe" hidden>
            <iframe src="${origin}/embed/card?mode=demo" title="SOLTREASURY embed card preview" loading="lazy"></iframe>
          </div>
          <div class="preview-frame" data-preview="brief" hidden style="display:block;padding:14px">
            <pre class="preview-text">${esc(brief.markdown)}</pre>
          </div>
          <div class="preview-frame" data-preview="thread" hidden style="display:block;padding:14px">
            <pre class="preview-text">${esc(brief.thread)}</pre>
          </div>
        </div>
      </div>
    </div>
  </section>`;
}

export function renderDesk(a, { origin, mode }) {
  const h = a.headline;
  const brief = generateBrief(a);
  const notice = a.notice
    ? `<div class="notice"><b>${a.live?.degraded ? 'Live mode notice' : 'Data notice'}:</b> ${esc(a.notice)}</div>`
    : '';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>SOLTREASURY — Solana Corporate Float &amp; Break-Even Risk Desk</title>
<meta name="description" content="Who holds Solana's corporate float — and where does it break even? A data desk built on CoinGecko Pro treasury data and Solana Mainnet RPC.">
<meta name="theme-color" content="#f6f1e9">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' fill='%23f6f1e9'/%3E%3Crect x='6' y='6' width='52' height='52' fill='none' stroke='%231c1917' stroke-width='3'/%3E%3Ctext x='32' y='45' font-family='Georgia,serif' font-size='34' font-weight='700' text-anchor='middle' fill='%23b91c1c'%3ES%3C/text%3E%3C/svg%3E">
<style>${css()}</style>
</head>
<body>
<header class="masthead wrap">
  <div class="mast-top">
    <div class="mast-date"><b>Monday 7 December 2026</b> · Snapshot ${esc(formatDateTime(a.captured_at))}<br>Solana slot ${fmtInt(h.slot)} · epoch ${fmtInt(h.epoch)}</div>
    <div class="mast-actions">
      ${modeToggle(mode, origin)}
      <span class="chip">${mode === 'live' ? 'LIVE FEED' : 'FROZEN SNAPSHOT'}</span>
      <a class="chip" href="/api/analytics?mode=${mode}" style="text-decoration:none">JSON API</a>
    </div>
  </div>
  <div class="mast-title">
    <h1 class="wordmark">SOL<span>TREASURY</span></h1>
    <div class="mast-sub"><b>Solana Corporate Float &amp; Break-Even Risk Desk</b>Public-company SOL holdings, cost bases, and the price at which the trade turns.</div>
  </div>
  <div class="mast-rule">
    <span>Data provided by CoinGecko</span>
    <span>On-chain supply verified via Solana Mainnet RPC</span>
    <span>Research analytics · not investment advice</span>
  </div>
</header>

<main class="wrap">
  ${notice}
  <section class="lead">
    <div>
      <h1>Solana’s corporate float is <em>${fmtPct(h.circulatingPct, 2)}</em> of supply. Most of it won’t say what it paid.</h1>
      <p class="deck">Twenty-four public companies hold ${fmtTwo(h.totalCorporateSol / 1e6)} million SOL — ${fmtInt(h.daysOfInflationHeld)} days of network inflation. Ten disclose a cost basis. Fourteen do not. The disclosed cohort is ${fmtPct(Math.abs(h.pnlPct), 0)} underwater at today’s $${fmtTwo(h.spotPrice)}.</p>
      <p class="byline"><span>By the SOLTREASURY desk</span><span>${h.filingCount} primary filings parsed</span><span>Last filing ${h.lastFilingDate ? formatDate(h.lastFilingDate, { year: true }) : '—'}</span></p>
    </div>
    <aside class="lead-note">
      <p style="margin:0 0 8px"><b>The integrity rule.</b> In CoinGecko’s treasury feed, a <span class="mono">total_entry_value_usd</span> of zero means the entry cost is <b>undisclosed</b>, not free. We never compute profit or break-even from zero.</p>
      <p style="margin:0"><b>Why it matters.</b> ${h.undisclosedCount} filers holding ${fmtTwo(h.undisclosedHoldings / 1e6)}M SOL — ${fmtPct((h.undisclosedHoldings / h.totalCorporateSol) * 100, 1)} of the corporate float — sit outside any defensible break-even calculation.</p>
    </aside>
  </section>

  ${renderKpis(a)}

  <section class="section" id="stress">
    <div class="section-head">
      <h2>Stress-test the float</h2>
      <p class="dek">Move SOL from $25 to $300. The ledger, cohort P&amp;L, and break-even count recompute against disclosed cost only.</p>
    </div>
    <div class="stress">
      <div class="stress-inner">
        <div class="stress-main">
          <h3>If SOL trades at…</h3>
          <p class="stress-sub">Every company’s status is recalculated at the simulated price. Undisclosed filers stay undisclosed at every price.</p>
          <div class="stress-readout"><span class="stress-price" id="stress-price">$${fmtTwo(h.spotPrice)} <small>SOL</small></span><span class="stress-delta" id="stress-delta">capture price</span></div>
          <label class="smallcaps" for="stress-slider" style="color:#d6cdbf">Simulated SOL price</label>
          <input id="stress-slider" type="range" min="25" max="300" step="1" value="${Math.round(h.spotPrice)}" aria-label="Simulated SOL price in US dollars">
          <div class="range-scale"><span>$25</span><span>$100</span><span>$175</span><span>$250</span><span>$300</span></div>
          <div class="presets" role="group" aria-label="Price presets">
            <button type="button" data-price="25">$25</button>
            <button type="button" data-price="60">$60</button>
            <button type="button" data-price="100">$100</button>
            <button type="button" data-price="150">$150</button>
            <button type="button" data-price="220">$220</button>
            <button type="button" data-price="300">$300</button>
          </div>
        </div>
        <div class="stress-side">
          <span class="smallcaps" style="color:#d6cdbf">Disclosed filers above break-even</span>
          <div class="stress-counter"><span id="stress-count">${h.aboveCostCount}</span> <small>/ <span id="stress-denom">${h.disclosedWithPositionCount}</span> with a position</small></div>
          <div class="stress-meter" aria-hidden="true"><i id="stress-meter-fill" style="width:${(h.aboveCostCount / Math.max(1, h.disclosedWithPositionCount)) * 100}%"></i></div>
          <div class="stress-stat"><span>Total corporate treasury value</span><b id="stress-total">${fmtUsd(h.totalCorporateSol * h.spotPrice)}</b></div>
          <div class="stress-stat"><span>Disclosed cohort unrealized P&amp;L</span><b id="stress-cohort" class="${h.pnlUsd < 0 ? 'num-neg' : 'num-pos'}">${fmtUsdExact(h.pnlUsd)}</b></div>
          <div class="stress-stat"><span>Undisclosed filers</span><b>${h.undisclosedCount} · ${fmtTwo(h.undisclosedHoldings / 1e6)}M SOL</b></div>
        </div>
      </div>
    </div>
  </section>

  <section class="section" id="charts">
    <div class="section-head">
      <h2>The break-even picture</h2>
      <p class="dek">Two plates: where each disclosed filer breaks even, and how the last 90 days of SOL compare with corporate cost bands.</p>
    </div>
    <figure class="plate">
      ${breakevenLadderSvg(a)}
      <figcaption>Ladder sorted by break-even SOL price. The dashed line is the capture spot price. Companies without a disclosed cost are excluded from this plate, not plotted at zero.</figcaption>
    </figure>
    <figure class="plate">
      ${solHistorySvg(a)}
      <figcaption>CoinGecko daily closes over 90 days. Reference lines mark the disclosed weighted-average cost and the two largest disclosed break-evens. They are accounting references, not price targets.</figcaption>
    </figure>
  </section>

  ${renderLedger(a)}
  ${renderFilings(a)}
  ${renderStudio(a, origin)}

  <section class="section" id="brief">
    <div class="section-head">
      <h2>The desk’s five-line brief</h2>
      <p class="dek">Auto-generated from the same analytics object that powers the charts, ledger, and API.</p>
    </div>
    <div style="background:var(--plate);border:1px solid var(--rule);padding:20px 22px;max-width:900px">
      <pre style="margin:0;white-space:pre-wrap;font-family:var(--serif);font-size:16px;line-height:1.6">${esc(brief.markdown)}</pre>
    </div>
  </section>
</main>

<footer class="footer wrap">
  <div class="footer-grid">
    <div>
      <div class="mark">SOL<span>TREASURY</span></div>
      <p style="margin-top:8px"><b>Data provided by CoinGecko.</b> Treasury, price, market-chart, and filing data from CoinGecko Pro. On-chain supply, inflation, and epoch from Solana Mainnet RPC.</p>
      <p>Research analytics only, not investment advice. Entry costs marked “Undisclosed” are unknown and are never treated as zero.</p>
    </div>
    <div>
      <p class="smallcaps" style="color:var(--ink)">Endpoints</p>
      <p><a href="/api/analytics?mode=${mode}">/api/analytics</a><br><a href="/api/brief?mode=${mode}">/api/brief</a><br><a href="/embed/breakeven.svg?mode=${mode}">/embed/breakeven.svg</a><br><a href="/embed/concentration.svg?mode=${mode}">/embed/concentration.svg</a><br><a href="/embed/card?mode=${mode}">/embed/card</a></p>
    </div>
    <div>
      <p class="smallcaps" style="color:var(--ink)">Snapshot</p>
      <p class="mono" style="font-size:10.5px">${esc(a.captured_at)}<br>slot ${fmtInt(h.slot)}<br>epoch ${fmtInt(h.epoch)}<br>${fmtInt(h.companyCount)} companies · ${h.filingCount} filings</p>
    </div>
  </div>
</footer>
<script>${clientScript(a)}</script>
</body>
</html>`;
}

export function renderVideo() {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>SOLTREASURY — editorial walkthrough</title>
<style>${css()}
.video-wrap{max-width:980px;margin:32px auto 60px;background:var(--plate);border:1px solid var(--ink);padding:14px}
video{display:block;width:100%;height:auto;background:#111}
.video-meta{display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;font-family:var(--sans);font-size:11.5px;color:var(--muted);padding:10px 2px 0}
</style>
</head>
<body>
<header class="masthead wrap">
  <div class="mast-top"><div class="mast-date"><b>SOLTREASURY</b> · editorial walkthrough</div><div class="mast-actions"><a class="chip" href="/" style="text-decoration:none">← Back to the desk</a></div></div>
  <div class="mast-title"><h1 class="wordmark">SOL<span>TREASURY</span></h1><div class="mast-sub"><b>Video desk</b>A three-minute walk through the corporate float, the break-even ladder, and the embed studio.</div></div>
</header>
<main class="video-wrap">
  <video controls preload="metadata" poster="/embed/breakeven.svg">
    <source src="https://github.com/adityawirawan002/soltreasury-desk/releases/download/v1.0.0/soltreasury-demo.webm" type="video/webm">
    Your browser does not support WebM playback. The demo is also linked from the GitHub release.
  </video>
  <div class="video-meta"><span>GitHub Release v1.0.0 · soltreasury-demo.webm</span><span>Data provided by CoinGecko · Solana Mainnet RPC</span></div>
</main>
</body>
</html>`;
}

export function renderEmbedCard(a, { origin }) {
  const h = a.headline;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>SOLTREASURY card</title>
<style>
body{margin:0;background:#f6f1e9;color:#1c1917;font-family:Georgia,"Times New Roman",serif;padding:14px}
.card{border-top:3px solid #1c1917;border-bottom:1px solid #1c1917;padding:12px 2px 10px;max-width:720px;margin:0 auto}
.brand{font-size:13px;font-weight:700;letter-spacing:.02em}
.brand span{color:#b91c1c}
h1{font-size:22px;line-height:1.08;letter-spacing:-.02em;margin:6px 0 8px}
p{font-family:"Helvetica Neue",Arial,sans-serif;font-size:11.5px;line-height:1.5;color:#4a443c;margin:0 0 8px}
.grid{display:grid;grid-template-columns:repeat(3,1fr);border-top:1px solid #d8cfc0;border-bottom:1px solid #d8cfc0;margin:8px 0}
.cell{padding:8px 8px 8px 0;border-right:1px solid #d8cfc0}
.cell:last-child{border-right:0}
.k{font-family:"Helvetica Neue",Arial,sans-serif;font-size:8.5px;text-transform:uppercase;letter-spacing:.1em;color:#6b6257;display:block}
.v{font-family:"SFMono-Regular",Menlo,monospace;font-size:17px;font-weight:700;display:block;margin-top:2px}
.v.crimson{color:#b91c1c}.v.teal{color:#0f766e}
.foot{font-family:"Helvetica Neue",Arial,sans-serif;font-size:9px;color:#6b6257;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap}
a{color:#b91c1c;text-decoration:none}
@media(max-width:420px){h1{font-size:19px}.v{font-size:15px}}
</style>
</head>
<body>
<div class="card">
  <div class="brand">SOL<span>TREASURY</span> · Corporate float desk</div>
  <h1>${fmtPct(h.circulatingPct, 2)} of Solana supply sits on public-company balance sheets.</h1>
  <p>${h.disclosedCount} of ${h.companyCount} disclose cost. Disclosed cohort paid $${fmtTwo(h.weightedAvgEntry)}/SOL; spot $${fmtTwo(h.spotPrice)}. ${h.undisclosedCount} filers remain undisclosed.</p>
  <div class="grid">
    <div class="cell"><span class="k">Corporate SOL</span><span class="v">${fmtTwo(h.totalCorporateSol / 1e6)}M</span></div>
    <div class="cell"><span class="k">Inflation days</span><span class="v teal">${fmtInt(h.daysOfInflationHeld)}</span></div>
    <div class="cell"><span class="k">Cohort P&amp;L</span><span class="v crimson">${fmtSignedPct(h.pnlPct, 0)}</span></div>
  </div>
  <div class="foot"><span>Data provided by CoinGecko · Solana Mainnet RPC</span><a href="${esc(origin)}/" target="_blank" rel="noopener">Open the desk →</a></div>
</div>
</body>
</html>`;
}
