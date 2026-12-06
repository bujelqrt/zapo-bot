// Google Finance currency rates — plain HTTPS + regex, same approach as the Morningstar scraper.
import { fetchUrl } from './http.js';

const PAIR_URL = (from, to) => `https://www.google.com/finance/quote/${from}-${to}`;

const NAME_RE = /class="gO24Ff">([^<]+)</;
const PRICE_RE = /jsname="Pdsbrc"[^>]*>\s*<span[^>]*>([0-9.,]+)</;
const CHANGE_RE = /jsname="xnruHf"[^>]*>\s*<span[^>]*>([+-]?[0-9.,]+)</;
const PERCENT_RE = /jsname="vY9t3b"[^>]*>\s*<span[^>]*>([+-]?[0-9.,]+)%/;
const TIME_RE = /([A-Z][a-z]{2} \d{1,2}, \d{1,2}:\d{2}:\d{2}\s*[AP]M UTC)/;

const MONTHS = {
  Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5,
  Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11,
};

function toNumber(text) {
  if (!text) return null;
  const normalized = text.replace(/[\u2212\u2013]/g, '-').replace(/,/g, '');
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

/** "Nov 30, 6:46:00 AM UTC" -> epoch seconds (year is not on the page, assume the closest one). */
function parseTime(text) {
  const match = /([A-Z][a-z]{2}) (\d{1,2}), (\d{1,2}):(\d{2}):(\d{2})\s*([AP])M UTC/.exec(text);
  if (!match) return null;
  const [, month, day, hour, minute, second, meridiem] = match;
  if (MONTHS[month] == null) return null;
  let h = Number(hour) % 12;
  if (meridiem === 'P') h += 12;
  const now = Date.now();
  let year = new Date(now).getUTCFullYear();
  const build = (y) => Date.UTC(y, MONTHS[month], Number(day), h, Number(minute), Number(second));
  if (build(year) > now + 24 * 3600 * 1000) year -= 1;
  return Math.floor(build(year) / 1000);
}

async function fetchPair(from, to) {
  const res = await fetchUrl(PAIR_URL(from, to), {
    headers: { Accept: 'text/html,application/xhtml+xml', 'Accept-Language': 'en-US,en;q=0.9' },
  });
  if (res.status !== 200) return null;

  const name = NAME_RE.exec(res.body);
  if (!name || !name[1].includes('/')) return null; // no quote block on the page

  // Prices for other tickers appear further down the page, so only scan the quote header.
  const header = res.body.slice(name.index, name.index + 4000);
  const price = toNumber(PRICE_RE.exec(header)?.[1]);
  if (!(price > 0)) return null;

  return {
    pair: `${from}-${to}`,
    name: name[1].trim(),
    price,
    change: toNumber(CHANGE_RE.exec(header)?.[1]),
    changePercent: toNumber(PERCENT_RE.exec(header)?.[1]),
    time: parseTime(TIME_RE.exec(header)?.[1] ?? ''),
    source: 'Google Finance',
  };
}

async function lookup(from, to) {
  let quote;
  try {
    quote = await fetchPair(from, to);
  } catch {
    return null;
  }
  if (!quote) return null;
  if (quote.price >= 0.01) return quote;

  let inverse;
  try {
    inverse = await fetchPair(to, from);
  } catch {
    inverse = null;
  }
  if (!inverse?.price) return quote;

  const previous = inverse.change == null ? null : inverse.price - inverse.change;
  return {
    ...quote,
    pair: inverse.pair,
    price: 1 / inverse.price,
    change: previous > 0 ? 1 / inverse.price - 1 / previous : null,
    changePercent: inverse.changePercent == null ? null : -inverse.changePercent,
    time: inverse.time ?? quote.time,
    inverted: true,
  };
}

// Google rate-limits bursts from one IP, so repeat hits within a minute are served
// from memory instead of triggering another request (and a fallback to Yahoo).
const CACHE_TTL_MS = 60 * 1000;
const cache = new Map();

/**
 * Rate for one unit of `from` in `to`, as shown on Google Finance.
 * Google prints small rates with only 6 decimals (IDR->USD = 0.000054), so when the
 * direct quote is tiny the inverse pair is quoted and flipped for full precision.
 * @returns {Promise<object|null>} null when Google has no page for the pair.
 */
export async function getGoogleQuote(from, to) {
  const key = `${from}-${to}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.value;

  const quote = await lookup(from, to);
  if (quote) cache.set(key, { at: Date.now(), value: quote });
  return quote;
}
