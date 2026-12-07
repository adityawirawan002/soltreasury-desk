// Shared formatting and escaping helpers. No imports, no platform APIs.

export function safeNum(value, fallback = 0) {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, safeNum(value, min)));
}

export function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

const intFmt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const oneFmt = new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const twoFmt = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function fmtInt(value) {
  return intFmt.format(safeNum(value));
}

export function fmtOne(value) {
  return oneFmt.format(safeNum(value));
}

export function fmtTwo(value) {
  return twoFmt.format(safeNum(value));
}

export function fmtSol(value, digits = 0) {
  const n = safeNum(value);
  if (digits === 0) return `${intFmt.format(n)} SOL`;
  if (digits === 1) return `${oneFmt.format(n)} SOL`;
  return `${twoFmt.format(n)} SOL`;
}

export function fmtSolCompact(value) {
  const n = safeNum(value);
  if (Math.abs(n) >= 1_000_000) return `${twoFmt.format(n / 1_000_000)}M`;
  if (Math.abs(n) >= 1_000) return `${oneFmt.format(n / 1_000)}K`;
  return oneFmt.format(n);
}

export function fmtUsd(value, digits = 0) {
  const n = safeNum(value);
  const abs = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (digits === 0) {
    if (abs >= 1_000_000_000) return `${sign}$${twoFmt.format(abs / 1_000_000_000)}B`;
    if (abs >= 1_000_000) return `${sign}$${oneFmt.format(abs / 1_000_000)}M`;
    if (abs >= 1_000) return `${sign}$${intFmt.format(abs)}`;
    return `${sign}$${twoFmt.format(abs)}`;
  }
  return `${sign}$${twoFmt.format(abs)}`;
}

export function fmtUsdExact(value) {
  const n = safeNum(value);
  return `${n < 0 ? '-' : ''}$${twoFmt.format(Math.abs(n))}`;
}

export function fmtUsdCompact(value) {
  return fmtUsd(value, 0);
}

export function fmtPct(value, digits = 1) {
  return `${safeNum(value).toFixed(digits)}%`;
}

export function fmtSignedPct(value, digits = 1) {
  const n = safeNum(value);
  return `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toFixed(digits)}%`;
}

export function fmtDelta(value, digits = 1) {
  const n = safeNum(value);
  return `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toFixed(digits)}%`;
}

export function shortCompanyName(name) {
  const cleaned = String(name ?? '')
    .replace(/\s*\(formerly[^)]*\)/gi, '')
    .replace(/\s*,?\s*(Inc\.?|Corp\.?|Corporation|Holdings|Ltd\.?|Limited|PLC|Group|Co\.,? Ltd\.?)$/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length <= 26) return cleaned;
  return `${cleaned.slice(0, 25).trimEnd()}…`;
}

export function formatDate(iso, opts = {}) {
  const d = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: opts.year ? 'numeric' : undefined,
    timeZone: 'UTC',
  }).format(d);
}

export function formatDateTime(iso) {
  const d = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'UTC',
  }).format(d).replace(',', ' ·') + ' UTC';
}

export function isoDay(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}
