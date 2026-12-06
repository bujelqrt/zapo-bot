// Currency conversion without API keys or dependencies.
// Rates come from Google Finance (same feed Google's own converter shows), with Yahoo
// Finance as fallback for pairs Google does not quote (metals) and when Google fails.
import { getQuotes } from './yahoo.js';
import { getGoogleQuote } from './google.js';

export const CATALOG = {
  USD: { name: 'US Dollar', aliases: ['dollar', 'dolar', 'usd', '$', 'us$', 'bucks'] },
  IDR: { name: 'Indonesian Rupiah', aliases: ['rupiah', 'idr', 'rp'] },
  SGD: { name: 'Singapore Dollar', aliases: ['sgd', 'singapore', 'singapura'] },
  MYR: { name: 'Malaysian Ringgit', aliases: ['myr', 'ringgit', 'malaysia'] },
  EUR: { name: 'Euro', aliases: ['eur', 'euro', '€'] },
  GBP: { name: 'British Pound', aliases: ['gbp', 'pound', 'sterling', '£'] },
  JPY: { name: 'Japanese Yen', aliases: ['jpy', 'yen', 'jepang', '¥'] },
  CNY: { name: 'Chinese Yuan', aliases: ['cny', 'yuan', 'rmb', 'cina', 'china'] },
  KRW: { name: 'South Korean Won', aliases: ['krw', 'won', 'korea'] },
  THB: { name: 'Thai Baht', aliases: ['thb', 'baht', 'bath', 'thailand'] },
  PHP: { name: 'Philippine Peso', aliases: ['php', 'peso', 'filipina'] },
  VND: { name: 'Vietnamese Dong', aliases: ['vnd', 'dong', 'vietnam'] },
  INR: { name: 'Indian Rupee', aliases: ['inr', 'rupee', 'india', '₹'] },
  SAR: { name: 'Saudi Riyal', aliases: ['sar', 'riyal', 'saudi'] },
  AED: { name: 'UAE Dirham', aliases: ['aed', 'dirham', 'dubai', 'uea'] },
  HKD: { name: 'Hong Kong Dollar', aliases: ['hkd', 'hongkong'] },
  TWD: { name: 'New Taiwan Dollar', aliases: ['twd', 'taiwan'] },
  AUD: { name: 'Australian Dollar', aliases: ['aud', 'australia'] },
  CAD: { name: 'Canadian Dollar', aliases: ['cad', 'kanada', 'canada'] },
  CHF: { name: 'Swiss Franc', aliases: ['chf', 'franc', 'swiss'] },
  NZD: { name: 'New Zealand Dollar', aliases: ['nzd', 'selandia'] },
  TRY: { name: 'Turkish Lira', aliases: ['try', 'lira', 'turki'] },
  RUB: { name: 'Russian Ruble', aliases: ['rub', 'ruble', 'rusia'] },
  PKR: { name: 'Pakistani Rupee', aliases: ['pkr', 'pakistan'] },
  EGP: { name: 'Egyptian Pound', aliases: ['egp', 'mesir'] },
  BTC: { name: 'Bitcoin', aliases: ['btc', 'bitcoin'] },
  ETH: { name: 'Ethereum', aliases: ['eth', 'ethereum'] },
  USDT: { name: 'Tether', aliases: ['usdt', 'tether'] },
  BNB: { name: 'BNB', aliases: ['bnb', 'binance'] },
  SOL: { name: 'Solana', aliases: ['sol', 'solana'] },
  XRP: { name: 'XRP', aliases: ['xrp', 'ripple'] },
  DOGE: { name: 'Dogecoin', aliases: ['doge', 'dogecoin'] },
  ADA: { name: 'Cardano', aliases: ['ada', 'cardano'] },
  XAU: { name: 'Gold (spot, USD/oz)', aliases: ['xau', 'gold', 'emas', 'antamas'] },
  XAG: { name: 'Silver (spot, USD/oz)', aliases: ['xag', 'silver', 'perak'] },
};

const CRYPTO = new Set(['BTC', 'ETH', 'USDT', 'BNB', 'SOL', 'XRP', 'DOGE', 'ADA', 'TRX', 'TON', 'LTC', 'BCH']);
const METALS = { XAU: 'GC=F', XAG: 'SI=F' };

const SUFFIXES = {
  k: 1e3, rb: 1e3, ribu: 1e3, jt: 1e6, juta: 1e6, m: 1e6, mio: 1e6,
  b: 1e9, bn: 1e9, t: 1e12, triliun: 1e12,
};

const SYMBOLS = { $: 'USD', us$: 'USD', rp: 'IDR', '€': 'EUR', '£': 'GBP', '¥': 'JPY', '₹': 'INR' };

const ALIAS_TO_CODE = (() => {
  const map = new Map();
  for (const [code, meta] of Object.entries(CATALOG)) {
    map.set(code.toLowerCase(), code);
    for (const alias of meta.aliases) map.set(alias, code);
  }
  return map;
})();

export function resolveCurrency(token) {
  if (!token) return null;
  const cleaned = String(token).trim().toLowerCase().replace(/\s+/g, '');
  if (ALIAS_TO_CODE.has(cleaned)) return ALIAS_TO_CODE.get(cleaned);
  const bare = cleaned.replace(/[^a-z]/g, '');
  if (ALIAS_TO_CODE.has(bare)) return ALIAS_TO_CODE.get(bare);
  if (/^[a-z]{3}$/.test(bare)) return bare.toUpperCase(); // unknown ISO code: let Yahoo decide
  return null;
}

/** Parse "5", "100rb", "1,5jt", "$5.5", "2k" into a number plus an optional currency hint. */
export function parseAmount(raw) {
  let text = String(raw).trim().toLowerCase().replace(/\s+/g, '');
  if (!text) return null;

  let currency = null;
  for (const symbol of Object.keys(SYMBOLS).sort((a, b) => b.length - a.length)) {
    if (text.startsWith(symbol)) {
      currency = SYMBOLS[symbol];
      text = text.slice(symbol.length);
      break;
    }
  }

  let multiplier = 1;
  const suffix = /([a-z]+)$/.exec(text);
  if (suffix && SUFFIXES[suffix[1]]) {
    multiplier = SUFFIXES[suffix[1]];
    text = text.slice(0, -suffix[1].length);
  }

  let normalized = text.replace(/_/g, '');
  // "1.234,56" -> thousands dots + decimal comma; "1,5" -> decimal comma; "18,388" -> thousands comma.
  if (/^\d+(\.\d{3})*,\d{1,2}$/.test(normalized)) normalized = normalized.replace(/\./g, '').replace(',', '.');
  else if (/^\d+,\d{1,2}$/.test(normalized)) normalized = normalized.replace(',', '.');
  else normalized = normalized.replace(/,/g, '');

  const value = Number(normalized);
  if (!Number.isFinite(value) || normalized === '') return null;
  return { amount: value * multiplier, currency };
}

function isFiat(code) {
  return !CRYPTO.has(code) && !METALS[code];
}

function directSymbol(from, to) {
  if (from === to) return null;
  if (isFiat(from) && isFiat(to)) return `${from}${to}=X`;
  if (CRYPTO.has(from) && isFiat(to)) return `${from}-${to}`;
  if (isFiat(from) && CRYPTO.has(to)) return null; // resolved through USD cross below
  if (CRYPTO.has(from) && CRYPTO.has(to)) return `${from}-${to}`;
  return null;
}

function usdSymbol(code) {
  if (code === 'USD') return { symbol: null, factor: 1 };
  if (METALS[code]) return { symbol: METALS[code], factor: 1 };
  if (CRYPTO.has(code)) return { symbol: `${code}-USD`, factor: 1 };
  return { symbol: `${code}USD=X`, factor: 1, inverseSymbol: `USD${code}=X` };
}

/**
 * Price of one unit of `code` expressed in USD, using Yahoo quotes.
 * @returns {Promise<{usd: number, quote: object|null, inverted: boolean}>}
 */
async function usdPerUnit(code, cache) {
  if (code === 'USD') return { usd: 1, quote: null, inverted: false };
  const { symbol, inverseSymbol } = usdSymbol(code);

  let quote = cache.get(symbol);
  if (quote === undefined) {
    quote = (await getQuotes([symbol]))[symbol] ?? null;
    cache.set(symbol, quote);
  }
  if (quote?.price) return { usd: quote.price, quote, inverted: false };

  if (inverseSymbol) {
    let inverse = cache.get(inverseSymbol);
    if (inverse === undefined) {
      inverse = (await getQuotes([inverseSymbol]))[inverseSymbol] ?? null;
      cache.set(inverseSymbol, inverse);
    }
    if (inverse?.price) return { usd: 1 / inverse.price, quote: inverse, inverted: true };
  }
  throw new Error(`No exchange rate available for ${code}`);
}

function combineChange(fromQuote, toQuote) {
  if (!fromQuote?.changePercent || !toQuote?.changePercent) return { change: null, changePercent: null };
  const percent = ((1 + fromQuote.changePercent / 100) / (1 + toQuote.changePercent / 100) - 1) * 100;
  return { change: null, changePercent: percent };
}

/**
 * Convert an amount between currencies.
 * @example const r = await convert({ amount: 5, from: 'USD', to: 'IDR' })
 */
export async function convert({ amount, from, to }) {
  const source = resolveCurrency(from);
  const target = resolveCurrency(to ?? 'IDR');
  if (!source) throw new Error(`Unknown source currency: ${from}`);
  if (!target) throw new Error(`Unknown target currency: ${to}`);
  if (!Number.isFinite(amount) || amount < 0) throw new Error('Amount must be a positive number');

  const cache = new Map();

  if (source === target) {
    return {
      amount, from: source, to: target, value: amount, rate: 1,
      bid: null, ask: null, change: null, changePercent: null,
      time: Math.floor(Date.now() / 1000), symbol: null, sourceName: 'n/a (same currency)',
    };
  }

  const google = await getGoogleQuote(source, target);
  if (google?.price) {
    return {
      amount,
      from: source,
      to: target,
      value: amount * google.price,
      rate: google.price,
      bid: null, // Google does not publish bid/ask for currencies
      ask: null,
      change: google.change,
      changePercent: google.changePercent,
      time: google.time,
      symbol: google.pair,
      sourceName: google.source,
    };
  }

  const direct = directSymbol(source, target);
  if (direct) {
    const quote = (await getQuotes([direct]))[direct];
    if (quote?.price) {
      return {
        amount,
        from: source,
        to: target,
        value: amount * quote.price,
        rate: quote.price,
        // Yahoo occasionally reports the inverse pair's bid/ask on USD-based crosses.
        bid: quote.bid != null && quote.ask != null && quote.bid > quote.ask ? quote.ask : quote.bid,
        ask: quote.bid != null && quote.ask != null && quote.bid > quote.ask ? quote.bid : quote.ask,
        change: quote.change,
        changePercent: quote.changePercent,
        time: quote.time,
        symbol: direct,
        sourceName: quote.source,
      };
    }
  }

  // Cross through USD: rate = (USD per from) / (USD per to)
  const fromUsd = await usdPerUnit(source, cache);
  const toUsd = await usdPerUnit(target, cache);
  const rate = fromUsd.usd / toUsd.usd;
  const { changePercent } = combineChange(fromUsd.quote, toUsd.quote);
  const previous = fromUsd.quote?.previousClose && toUsd.quote?.previousClose
    ? fromUsd.quote.previousClose / toUsd.quote.previousClose
    : null;

  return {
    amount,
    from: source,
    to: target,
    value: amount * rate,
    rate,
    bid: null,
    ask: null,
    change: previous == null ? null : rate - previous,
    changePercent,
    time: Math.max(fromUsd.quote?.time ?? 0, toUsd.quote?.time ?? 0) || null,
    symbol: `${fromUsd.quote?.symbol ?? source}/${toUsd.quote?.symbol ?? target}`,
    sourceName: 'Yahoo Finance',
  };
}

/** Group thousands in the integer part, trim meaningless zeros, keep precision for small rates. */
export function formatNumber(value) {
  if (value == null || !Number.isFinite(value)) return '-';
  const abs = Math.abs(value);
  let decimals;
  if (abs === 0) decimals = 0;
  else if (abs >= 1000) decimals = 2;
  else if (abs >= 1) decimals = 4;
  else if (abs >= 0.01) decimals = 6;
  else decimals = 8;

  let text = value.toFixed(decimals);
  if (text.includes('.')) text = text.replace(/0+$/, '').replace(/\.$/, '');
  const [integer, fraction] = text.split('.');
  const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return fraction ? `${grouped}.${fraction}` : grouped;
}

function formatSignedChange(change, changePercent) {
  if (change == null && changePercent == null) return null;
  const parts = [];
  if (change != null) parts.push(`${change >= 0 ? '+' : '-'}${formatNumber(Math.abs(change))}`);
  if (changePercent != null) parts.push(`(${changePercent >= 0 ? '+' : ''}${changePercent.toFixed(2)}%)`);
  return parts.join(' ');
}

/** Format the timestamp as "YYYY-MM-DD HH:mm UTC". */
export function formatTime(epochSeconds) {
  if (!epochSeconds) return null;
  const date = new Date(epochSeconds * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} `
    + `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())} UTC`;
}

/** Render the WhatsApp-style card. */
export function formatResult(result) {
  const unit = `1 ${result.from} = ${formatNumber(result.rate)} ${result.to}`;
  const lines = ['*CURRENCY CONVERT*', ''];
  lines.push(result.amount === 1 ? unit : `${formatNumber(result.amount)} ${result.from} = ${formatNumber(result.value)} ${result.to}`);
  lines.push(`Rate     : ${unit}`);
  if (result.bid != null && result.ask != null) {
    lines.push(`Bid/Ask  : ${formatNumber(result.bid)} / ${formatNumber(result.ask)} (Yahoo)`);
  }
  const change = formatSignedChange(result.change, result.changePercent);
  if (change) lines.push(`Change   : ${change}`);
  const time = formatTime(result.time);
  if (time) lines.push(`Updated  : ${time}`);
  lines.push(`Source   : ${result.sourceName}`);
  return lines.join('\n');
}

/** Help text, mirroring the bot command style. */
export const USAGE = `*CURRENCY CONVERT*

Usage   : kurs <nominal> <dari> <ke>
          kurs list [cari]

Contoh  :
kurs 5 usd idr
kurs 100rb idr usd
kurs $5.5
kurs sgd idr
kurs 1 btc idr
kurs 1 xau idr
kurs list crypto`;

const GROUPS = {
  fiat: ['fiat', 'uang', 'currency', 'mata uang'],
  crypto: ['crypto', 'kripto', 'coin', 'koin', 'token'],
  metal: ['metal', 'logam', 'komoditas'],
};

function groupOf(code) {
  if (METALS[code]) return 'metal';
  return CRYPTO.has(code) ? 'crypto' : 'fiat';
}

/** Search the catalog for the `list` subcommand. */
export function searchCurrencies(query = '') {
  const needle = query.trim().toLowerCase();
  const matchedGroups = Object.entries(GROUPS)
    .filter(([, keywords]) => keywords.some((keyword) => keyword.includes(needle)))
    .map(([group]) => group);

  return Object.entries(CATALOG)
    .filter(([code, meta]) => !needle
      || matchedGroups.includes(groupOf(code))
      || code.toLowerCase().includes(needle)
      || meta.name.toLowerCase().includes(needle)
      || meta.aliases.some((alias) => alias.includes(needle)))
    .map(([code, meta]) => ({ code, name: meta.name, group: groupOf(code) }));
}
