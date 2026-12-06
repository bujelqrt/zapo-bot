// Yahoo Finance quotes over plain HTTPS — no API key, no SDK, no browser.
import { fetchUrl } from './http.js';

let session = null;

async function login() {
  // A cookie is required before Yahoo will hand out a crumb.
  const res = await fetchUrl('https://fc.yahoo.com/', { headers: { Accept: '*/*' } });
  const cookies = (res.headers['set-cookie'] || []).map((c) => c.split(';')[0]).join('; ');
  const crumbRes = await fetchUrl('https://query1.finance.yahoo.com/v1/test/getcrumb', {
    headers: { Cookie: cookies, Accept: '*/*' },
  });
  const crumb = crumbRes.body.trim();
  if (!crumb || crumb.includes('<') || crumb.length > 40) {
    throw new Error('Could not obtain a Yahoo Finance crumb');
  }
  return { cookies, crumb };
}

async function getSession(refresh = false) {
  if (!session || refresh) session = await login();
  return session;
}

function normalizeQuote(raw) {
  return {
    symbol: raw.symbol,
    name: raw.shortName || raw.longName || raw.symbol,
    price: raw.regularMarketPrice ?? null,
    previousClose: raw.regularMarketPreviousClose ?? null,
    change: raw.regularMarketChange ?? null,
    changePercent: raw.regularMarketChangePercent ?? null,
    bid: raw.bid ?? null,
    ask: raw.ask ?? null,
    currency: raw.currency ?? null,
    time: raw.regularMarketTime ?? null,
    source: 'Yahoo Finance',
  };
}

/** Batch quote lookup through Yahoo's v7 endpoint (includes bid/ask). */
export async function getQuotes(symbols) {
  const unique = [...new Set(symbols)];
  const attempt = async (refresh) => {
    const { cookies, crumb } = await getSession(refresh);
    const url = `https://query1.finance.yahoo.com/v7/finance/quote`
      + `?symbols=${unique.map(encodeURIComponent).join(',')}&crumb=${encodeURIComponent(crumb)}`;
    const res = await fetchUrl(url, { headers: { Cookie: cookies, Accept: 'application/json' } });
    if (res.status === 401 || res.status === 403) return { retry: true };
    if (res.status !== 200) return { retry: false, quotes: {} };
    const parsed = JSON.parse(res.body);
    const quotes = {};
    for (const item of parsed?.quoteResponse?.result ?? []) quotes[item.symbol] = normalizeQuote(item);
    return { retry: false, quotes };
  };

  let result = await attempt(false);
  if (result.retry) result = await attempt(true);
  if (!result.retry) return result.quotes;

  // Last resort: the chart endpoint needs no session but has no bid/ask.
  const quotes = {};
  for (const symbol of unique) {
    const meta = await getChartMeta(symbol);
    if (meta) quotes[symbol] = meta;
  }
  return quotes;
}

/** Symbol metadata without a session (price, previous close, no bid/ask). */
export async function getChartMeta(symbol) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=1d`;
  let res;
  try {
    res = await fetchUrl(url, { headers: { Accept: 'application/json' } });
  } catch {
    return null;
  }
  if (res.status !== 200) return null;
  let meta;
  try {
    meta = JSON.parse(res.body)?.chart?.result?.[0]?.meta;
  } catch {
    return null;
  }
  if (!meta?.regularMarketPrice) return null;
  const previousClose = meta.chartPreviousClose ?? meta.previousClose ?? null;
  return {
    symbol: meta.symbol || symbol,
    name: meta.shortName || meta.longName || meta.symbol || symbol,
    price: meta.regularMarketPrice,
    previousClose,
    change: previousClose == null ? null : meta.regularMarketPrice - previousClose,
    changePercent: previousClose ? ((meta.regularMarketPrice - previousClose) / previousClose) * 100 : null,
    bid: null,
    ask: null,
    currency: meta.currency ?? null,
    time: meta.regularMarketTime ?? null,
    source: 'Yahoo Finance',
  };
}
