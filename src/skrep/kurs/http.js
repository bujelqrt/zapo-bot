// Minimal HTTP client built only on Node core modules.
// Handles gzip/deflate/br compression, redirects, timeouts and basic retries.
import http from 'node:http';
import https from 'node:https';
import zlib from 'node:zlib';

export const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
  '(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const REDIRECT_CODES = new Set([301, 302, 303, 307, 308]);

function decompress(buffer, encoding) {
  switch ((encoding || '').toLowerCase().trim()) {
    case 'gzip':
      return zlib.gunzipSync(buffer);
    case 'deflate':
      return zlib.inflateSync(buffer);
    case 'br':
      return zlib.brotliDecompressSync(buffer);
    default:
      return buffer;
  }
}

function request(url, headers, timeout) {
  return new Promise((resolve, reject) => {
    const target = new URL(url);
    const client = target.protocol === 'http:' ? http : https;
    const req = client.get(target, { headers }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => {
        const raw = Buffer.concat(chunks);
        let body = raw;
        try {
          body = decompress(raw, res.headers['content-encoding']);
        } catch (err) {
          reject(new Error(`Failed to decode ${res.headers['content-encoding']} body: ${err.message}`));
          return;
        }
        resolve({
          url,
          status: res.statusCode,
          headers: res.headers,
          body: body.toString('utf8'),
        });
      });
      res.on('error', reject);
    });
    req.setTimeout(timeout, () => req.destroy(new Error(`Request timed out after ${timeout}ms`)));
    req.on('error', reject);
  });
}

/**
 * Morningstar fronts its site with AWS WAF. Under a burst of requests it answers
 * 202 with a JavaScript challenge page instead of content. Without a browser the
 * challenge cannot be solved, so callers should slow down when this is detected.
 */
export function detectBlock(body) {
  if (!body) return null;
  if (body.includes('awsWafCookieDomainList') || body.includes('gokuProps')) return 'aws-waf-challenge';
  if (body.length < 4000 && body.includes('/challenge.js')) return 'aws-waf-challenge';
  return null;
}

/**
 * Fetch a URL as text. Redirects are followed so relative `Location` headers work.
 * @returns {Promise<{url: string, status: number, headers: object, body: string}>}
 */
export async function fetchUrl(url, options = {}) {
  const {
    timeout = 25000,
    maxRedirects = 5,
    retries = 1,
    headers = {},
  } = options;

  const requestHeaders = {
    'User-Agent': USER_AGENT,
    Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.9',
    'Accept-Encoding': 'gzip, deflate, br',
    'Cache-Control': 'no-cache',
    ...headers,
  };

  let current = url;
  for (let attempt = 0; attempt <= retries; attempt++) {
    let response;
    try {
      let hops = 0;
      let next = current;
      while (true) {
        response = await request(next, requestHeaders, timeout);
        if (REDIRECT_CODES.has(response.status) && response.headers.location) {
          if (++hops > maxRedirects) throw new Error(`Too many redirects (>${maxRedirects})`);
          next = new URL(response.headers.location, next).toString();
          continue;
        }
        break;
      }
    } catch (err) {
      if (attempt === retries) throw err;
      await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
      continue;
    }

    // Retry transient server-side failures once; keep other statuses for the caller.
    if ((response.status === 429 || response.status >= 500) && attempt < retries) {
      await new Promise((r) => setTimeout(r, 1200 * (attempt + 1)));
      continue;
    }
    return response;
  }
  throw new Error('Unreachable');
}
