import express from 'express';
import path from 'path';
import net from 'net';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

interface CachedQuoteResponse {
  payload: Record<string, unknown>;
  expiresAt: number;
}

// In-memory quote cache (60s) so rapid clicks or clicks right after auto-check never fail with 429
const quoteCache = new Map<string, CachedQuoteResponse>();
const CACHE_TTL_MS = 60 * 1000;

// Soft rate limiter only for uncached custom HTML/Gemini scraping
const scrapeRateMap = new Map<string, number>();
const SCRAPE_COOLDOWN_MS = 5 * 1000;

const GOOGLE_EXCHANGE_TO_YAHOO: Record<string, string> = {
  KLSE: '.KL',
  BURSA: '.KL',
  SGX: '.SI',
  HKG: '.HK',
  LON: '.L',
  ASX: '.AX',
  TYO: '.T',
  TPE: '.TW',
  SHA: '.SS',
  SHE: '.SZ',
  NSE: '.NS',
  BOM: '.BO',
  IDX: '.JK',
  BKK: '.BK',
  SET: '.BK',
  TSE: '.TO',
  NASDAQ: '',
  NYSE: '',
  NYSEARCA: '',
  NYSEAMERICAN: '',
  AMEX: '',
  BATS: '',
};

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

function isPrivateOrBlockedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower === '0.0.0.0' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }

  const ipType = net.isIP(lower);
  if (ipType === 4) {
    const parts = lower.split('.').map(Number);
    if (parts[0] === 10) return true;
    if (parts[0] === 127) return true;
    if (parts[0] === 0) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
  } else if (ipType === 6) {
    if (
      lower === '::1' ||
      lower.startsWith('fc') ||
      lower.startsWith('fd') ||
      lower.startsWith('fe80')
    ) {
      return true;
    }
  }

  return false;
}

function sanitizeTicker(raw?: string): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw.trim().toUpperCase();
  if (!cleaned || cleaned.length > 24) return null;
  if (!/^[A-Z0-9.\-^=]+$/.test(cleaned)) return null;
  return cleaned;
}

function extractTickerFromUrl(rawUrl?: string): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`);
    const host = parsed.hostname.toLowerCase();

    // Yahoo Finance: /quote/1155.KL or /quote/AAPL
    if (host.includes('yahoo.com')) {
      const m = parsed.pathname.match(/\/quote\/([^/?#]+)/i);
      if (m?.[1]) return sanitizeTicker(decodeURIComponent(m[1]));
    }

    // Google Finance: /finance/quote/1155:KLSE or /finance/quote/AAPL:NASDAQ
    if (host.includes('google.') && parsed.pathname.includes('/finance/quote/')) {
      const m = parsed.pathname.match(/\/finance\/quote\/([^/?#]+)/i);
      if (m?.[1]) {
        const pair = decodeURIComponent(m[1]).toUpperCase();
        const [sym, ex] = pair.split(':');
        if (sym === 'FBMKLCI' || ex === 'INDEXBM') return '^KLSE';
        if (sym && ex && ex in GOOGLE_EXCHANGE_TO_YAHOO) {
          return sanitizeTicker(`${sym}${GOOGLE_EXCHANGE_TO_YAHOO[ex]}`);
        }
        return sanitizeTicker(sym);
      }
    }

    // KLSE i3investor: /web/stock/overview/1155
    if (host.includes('i3investor.com')) {
      const m = parsed.pathname.match(/\/(?:stock|overview|pricechart)\/(?:overview\/)?(\d{4})/i);
      if (m?.[1]) return `${m[1]}.KL`;
    }
  } catch {
    return null;
  }
  return null;
}

interface YahooQuoteResult {
  price: number;
  currency: string;
  asOfDate: string;
  symbol: string;
  name?: string;
}

async function fetchYahooQuote(symbol: string): Promise<YahooQuoteResult | null> {
  const endpoints = [
    `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=5d`,
    `https://query2.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=5d`,
  ];

  for (const endpoint of endpoints) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const resp = await fetch(endpoint, {
        signal: controller.signal,
        headers: {
          'User-Agent': USER_AGENT,
          Accept: 'application/json',
        },
      });
      clearTimeout(timeout);

      if (!resp.ok) continue;

      const json: any = await resp.json();
      const result = json?.chart?.result?.[0];
      const meta = result?.meta;
      let price: number | null =
        typeof meta?.regularMarketPrice === 'number' ? meta.regularMarketPrice : null;

      if (price === null || isNaN(price) || price <= 0) {
        const closes: unknown[] = result?.indicators?.quote?.[0]?.close || [];
        for (let i = closes.length - 1; i >= 0; i--) {
          const val = closes[i];
          if (typeof val === 'number' && !isNaN(val) && val > 0) {
            price = val;
            break;
          }
        }
      }

      if (price === null || price <= 0) continue;

      const marketTime =
        typeof meta?.regularMarketTime === 'number'
          ? new Date(meta.regularMarketTime * 1000).toISOString().split('T')[0]
          : new Date().toISOString().split('T')[0];

      return {
        price: Number(price.toFixed(4)),
        currency: typeof meta?.currency === 'string' ? meta.currency.toUpperCase() : 'MYR',
        asOfDate: marketTime,
        symbol: typeof meta?.symbol === 'string' ? meta.symbol : symbol,
        name: typeof meta?.shortName === 'string' ? meta.shortName : undefined,
      };
    } catch {
      clearTimeout(timeout);
    }
  }

  return null;
}

async function searchYahooSymbol(query: string, preferredCurrency: string): Promise<string | null> {
  const trimmed = query.trim();
  if (!trimmed) return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const endpoint = `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(
      trimmed
    )}&quotesCount=6&newsCount=0`;
    const resp = await fetch(endpoint, {
      signal: controller.signal,
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json',
      },
    });
    clearTimeout(timeout);
    if (!resp.ok) return null;

    const json: any = await resp.json();
    const quotes: any[] = Array.isArray(json?.quotes) ? json.quotes : [];
    const equities = quotes.filter(
      (q) => q?.symbol && (q.quoteType === 'EQUITY' || q.quoteType === 'ETF' || q.quoteType === 'INDEX' || !q.quoteType)
    );
    if (equities.length === 0) return null;

    // When currency is MYR, prefer Bursa Malaysia (.KL / KLS) listings
    if (preferredCurrency === 'MYR') {
      const klMatch = equities.find(
        (q) => String(q.symbol).toUpperCase().endsWith('.KL') || q.exchange === 'KLS'
      );
      if (klMatch) return String(klMatch.symbol).toUpperCase();
    }

    // Prefer exact symbol match
    const exactMatch = equities.find(
      (q) => String(q.symbol).toUpperCase() === trimmed.toUpperCase()
    );
    if (exactMatch) return String(exactMatch.symbol).toUpperCase();

    return String(equities[0].symbol).toUpperCase();
  } catch {
    clearTimeout(timeout);
    return null;
  }
}

async function resolveLiveQuote(
  rawTicker: string | undefined,
  rawName: string | undefined,
  preferredCurrency: string
): Promise<YahooQuoteResult | null> {
  const candidates = new Set<string>();
  const cleanTicker = sanitizeTicker(rawTicker);

  if (cleanTicker) {
    // If MYR and numeric Bursa code like "1155", prioritize 1155.KL first
    if (preferredCurrency === 'MYR' && !cleanTicker.includes('.') && /^\d{4}$/.test(cleanTicker)) {
      candidates.add(`${cleanTicker}.KL`);
    }
    candidates.add(cleanTicker);
    if (preferredCurrency === 'MYR' && !cleanTicker.includes('.')) {
      candidates.add(`${cleanTicker}.KL`);
    }
  }

  for (const sym of candidates) {
    const q = await fetchYahooQuote(sym);
    if (q) return q;
  }

  // Try Yahoo Search with ticker string first (handles "MAYBANK", "TENAGA", "1155", etc.)
  if (rawTicker && rawTicker.trim()) {
    const found = await searchYahooSymbol(rawTicker.trim(), preferredCurrency);
    if (found) {
      const q = await fetchYahooQuote(found);
      if (q) return q;
    }
  }

  // Try Yahoo Search with company name if provided
  if (rawName && rawName.trim() && rawName.trim().toLowerCase() !== (rawTicker || '').trim().toLowerCase()) {
    const found = await searchYahooSymbol(rawName.trim(), preferredCurrency);
    if (found) {
      const q = await fetchYahooQuote(found);
      if (q) return q;
    }
  }

  return null;
}

function buildQuoteResponse(quote: YahooQuoteResult, preferredCurrency: string, notePrefix?: string) {
  return {
    success: true,
    price: quote.price,
    currency: quote.currency || preferredCurrency,
    asOfDate: quote.asOfDate,
    confidence: 'high',
    resolvedTicker: quote.symbol,
    name: quote.name,
    notes: `${notePrefix || ''}${quote.symbol}${quote.name ? ` (${quote.name})` : ''} as of ${quote.asOfDate}.`,
    sourceUrl: `https://finance.yahoo.com/quote/${encodeURIComponent(quote.symbol)}`,
    checkedAt: new Date().toISOString(),
  };
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Endpoint: Check Stock Price / Valuation from Ticker, Company Name, or Website URL
app.post('/api/check-valuation', async (req, res) => {
  try {
    const { url, ticker, name, currency, strikePrice } = req.body ?? {};
    const preferredCurrency =
      typeof currency === 'string' && currency.trim() ? currency.trim().toUpperCase() : 'MYR';
    const rawUrl = typeof url === 'string' ? url.trim() : '';
    const rawTicker = typeof ticker === 'string' ? ticker.trim() : '';
    const rawName = typeof name === 'string' ? name.trim() : '';

    if (!rawUrl && !rawTicker && !rawName) {
      return res.status(400).json({
        error: 'Please enter a stock ticker (e.g. 1155.KL, MAYBANK, AAPL) or a website URL.',
      });
    }

    // Serve from 60s cache if recently fetched (prevents false 429s after daily auto-check)
    const cacheKey = `${preferredCurrency}|${rawUrl.toLowerCase()}|${rawTicker.toUpperCase()}|${rawName.toLowerCase()}`;
    const cached = quoteCache.get(cacheKey);
    const now = Date.now();
    if (cached && cached.expiresAt > now) {
      return res.json(cached.payload);
    }

    // Cleanup expired cache entries periodically
    if (quoteCache.size > 300) {
      for (const [k, entry] of quoteCache.entries()) {
        if (entry.expiresAt <= now) quoteCache.delete(k);
      }
    }

    // If user pasted a URL inside the ticker field, treat it as URL
    const effectiveUrl = rawUrl || (/^https?:\/\//i.test(rawTicker) ? rawTicker : '');
    const effectiveTicker = /^https?:\/\//i.test(rawTicker) ? '' : rawTicker;

    // Strategy 1: Known finance URLs (Yahoo, Google Finance, KLSE i3investor) or direct ticker/name
    const tickerFromUrl = extractTickerFromUrl(effectiveUrl);
    const isCustomNonFinanceUrl = Boolean(effectiveUrl) && !tickerFromUrl;

    if (tickerFromUrl || !isCustomNonFinanceUrl) {
      const quote = await resolveLiveQuote(
        tickerFromUrl || effectiveTicker,
        rawName,
        preferredCurrency
      );

      if (quote) {
        const payload = buildQuoteResponse(quote, preferredCurrency, 'Live quote for ');
        quoteCache.set(cacheKey, { payload, expiresAt: now + CACHE_TTL_MS });
        return res.json(payload);
      }

      if (!effectiveUrl) {
        return res.status(404).json({
          error: `Could not find a live price for "${effectiveTicker || rawName}". For Bursa Malaysia stocks, try the 4-digit code with .KL (e.g. 1155.KL for Maybank).`,
        });
      }
    }

    // Strategy 2: Custom webpage URL extraction via HTML fetch + Gemini Interactions API
    const clientKey = `${req.ip || 'client'}_${effectiveUrl}`;
    const lastScrape = scrapeRateMap.get(clientKey);
    if (lastScrape && now - lastScrape < SCRAPE_COOLDOWN_MS) {
      const waitSeconds = Math.ceil((SCRAPE_COOLDOWN_MS - (now - lastScrape)) / 1000);
      return res.status(429).json({
        error: `Please wait ${waitSeconds}s before re-checking this website.`,
      });
    }
    scrapeRateMap.set(clientKey, now);

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(effectiveUrl.startsWith('http') ? effectiveUrl : `https://${effectiveUrl}`);
    } catch {
      return res.status(400).json({
        error: 'Invalid URL format. Use a full URL like https://finance.yahoo.com/quote/1155.KL',
      });
    }

    if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
      return res.status(400).json({ error: 'Only http:// and https:// URLs are supported.' });
    }

    if (isPrivateOrBlockedHost(parsedUrl.hostname)) {
      return res.status(400).json({ error: 'Private or local network URLs are not allowed.' });
    }

    let html = '';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch(parsedUrl.toString(), {
        signal: controller.signal,
        headers: {
          'User-Agent': USER_AGENT,
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
        },
      });
      clearTimeout(timeout);

      if (response.ok) {
        html = await response.text();
      }
    } catch {
      clearTimeout(timeout);
    }

    if (html) {
      const metaHints: string[] = [];
      const metaMatches = html.matchAll(/<meta[^>]+(?:price|amount|quote)[^>]*>/gi);
      for (const m of metaMatches) {
        metaHints.push(m[0]);
        if (metaHints.length >= 10) break;
      }

      const cleanText = html
        .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, ' ')
        .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 12000);

      const apiKey = process.env.GEMINI_API_KEY;
      if (apiKey && cleanText.length >= 20) {
        try {
          const ai = new GoogleGenAI({
            apiKey,
            httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
          });

          const prompt = `Extract the most current market price, spot price, NAV, or valuation for this asset from the webpage content below.
Source URL: ${parsedUrl.toString()}
Underlying ticker: "${effectiveTicker || 'Unknown'}"
Company name: "${rawName || 'Unknown'}"
Reference strike price: ${strikePrice ? strikePrice : 'N/A'}
Expected currency: "${preferredCurrency}"

Meta hints:
${metaHints.join('\n') || 'None'}

Webpage text:
"""
${cleanText}
"""`;

          const interaction = await ai.interactions.create({
            model: 'gemini-helium',
            input: prompt,
            store: false,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  price: { type: ['number', 'null'] },
                  currency: { type: 'string' },
                  asOfDate: { type: 'string' },
                  confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
                  notes: { type: 'string' },
                },
                required: ['price', 'currency', 'confidence', 'notes'],
              },
            },
          });

          const rawJson = interaction.output_text?.trim() || '{}';
          const parsedResult = JSON.parse(rawJson);

          if (typeof parsedResult.price === 'number' && parsedResult.price > 0) {
            const payload = {
              success: true,
              price: parsedResult.price,
              currency: parsedResult.currency || preferredCurrency,
              asOfDate: parsedResult.asOfDate || new Date().toISOString().split('T')[0],
              confidence: parsedResult.confidence || 'medium',
              notes: parsedResult.notes || `Extracted from ${parsedUrl.hostname}.`,
              sourceUrl: parsedUrl.toString(),
              checkedAt: new Date().toISOString(),
            };
            quoteCache.set(cacheKey, { payload, expiresAt: now + CACHE_TTL_MS });
            return res.json(payload);
          }
        } catch (aiErr) {
          console.error('Gemini extraction error:', aiErr);
        }
      }
    }

    // Strategy 3: Fallback to Yahoo live quote search using ticker or company name
    if (effectiveTicker || rawName) {
      const fallbackQuote = await resolveLiveQuote(effectiveTicker, rawName, preferredCurrency);
      if (fallbackQuote) {
        const payload = buildQuoteResponse(
          fallbackQuote,
          preferredCurrency,
          `Portal blocked; live quote for `
        );
        quoteCache.set(cacheKey, { payload, expiresAt: now + CACHE_TTL_MS });
        return res.json(payload);
      }
    }

    return res.status(422).json({
      error: `Could not read a live price from ${parsedUrl.hostname}. Try entering the Bursa/Yahoo ticker directly (e.g. 1155.KL for Maybank or AAPL).`,
    });
  } catch (err: any) {
    console.error('Check valuation error:', err);
    return res.status(500).json({ error: err?.message || 'Internal server error' });
  }
});

// Vite & Static Asset Handling
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
