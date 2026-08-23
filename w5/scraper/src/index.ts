import { writeFile } from 'fs/promises';
import path from 'path';
import { fetchAndCache, sleep } from './fetcher';
import { extractBookLinks, extractNextPageUrl } from './crawler';
import { extractBookRecord, RawBookRecord } from './extractor';
import { normalizeRecord } from './normalize';
import { BookSchema, Book } from './schema';

const DELAY_MS = 500;
const MAX_CATALOGUE_PAGES = 3;
const MAX_RETRIES = 1;

// Set to true to prove the run survives one broken page (Stage 5 checkpoint).
const INJECT_FAKE_URL = false;
const FAKE_URL = 'https://books.toscrape.com/catalogue/this-book-does-not-exist_0000/index.html';

function cacheKeyForBookUrl(url: string): string {
  const segments = url.split('/').filter(Boolean);
  const slug = segments[segments.length - 2] ?? 'unknown';
  return `book-${slug}`;
}

interface ErrorRecord {
  product_url: string;
  reason: string;
}

interface FetchOutcome {
  html: string | null;
  fromCache: boolean;
  failed: boolean;
  reason?: string;
}

async function fetchWithRetry(url: string, cacheKey: string): Promise<FetchOutcome> {
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const { html, fromCache } = await fetchAndCache(url, cacheKey);
      return { html, fromCache, failed: false };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown fetch error';
      const statusMatch = message.match(/status (\d+)/);
      const status = statusMatch ? Number(statusMatch[1]) : null;

      // Don't retry a 404 (page doesn't exist) or 403 (site said no).
      const isRetryable = status === null || (status >= 500 && status < 600);

      if (!isRetryable || attempt === MAX_RETRIES) {
        return { html: null, fromCache: false, failed: true, reason: message };
      }

      await sleep(1000);
    }
  }
  return { html: null, fromCache: false, failed: true, reason: 'Exhausted retries' };
}

async function main() {
  const startTime = Date.now();
  let cacheHits = 0;
  let pagesFetched = 0;
  let failedPages = 0;
  let pageUrl = 'https://books.toscrape.com/catalogue/page-1.html';
  const bookLinks: { url: string; sourcePage: string }[] = [];
  let pageCount = 0;

  for (let i = 1; i <= MAX_CATALOGUE_PAGES; i++) {
    const cacheKey = `catalogue-page-${i}`;
    const { html, fromCache } = await fetchAndCache(pageUrl, cacheKey);
    pageCount++;
    fromCache ? cacheHits++ : pagesFetched++;

    const links = extractBookLinks(html, pageUrl);
    links.forEach((url) => bookLinks.push({ url, sourcePage: pageUrl }));

    const nextUrl = extractNextPageUrl(html, pageUrl);

    if (!fromCache) await sleep(DELAY_MS);
    if (!nextUrl || i === MAX_CATALOGUE_PAGES) break;
    pageUrl = nextUrl;
  }

  const seen = new Set<string>();
  const uniqueBookLinks = bookLinks.filter(({ url }) => {
    if (seen.has(url)) return false;
    seen.add(url);
    return true;
  });

  console.log(`catalogue_pages=${pageCount}`);
  console.log(`discovered=${bookLinks.length}`);
  console.log(`unique_urls=${uniqueBookLinks.length}`);

  if (INJECT_FAKE_URL) {
    uniqueBookLinks.push({ url: FAKE_URL, sourcePage: 'manual-test-injection' });
  }

  const rawRecords: RawBookRecord[] = [];
  const fetchErrors: ErrorRecord[] = [];

  for (const { url, sourcePage } of uniqueBookLinks) {
    const cacheKey = cacheKeyForBookUrl(url);
    const outcome = await fetchWithRetry(url, cacheKey);

    if (outcome.failed || !outcome.html) {
      failedPages++;
      fetchErrors.push({ product_url: url, reason: outcome.reason ?? 'Unknown fetch failure' });
      continue;
    }

    outcome.fromCache ? cacheHits++ : pagesFetched++;
    rawRecords.push(extractBookRecord(outcome.html, url, sourcePage));
    if (!outcome.fromCache) await sleep(DELAY_MS);
  }

  console.log(`detail_pages=${rawRecords.length}`);

  // canonical identity: product_url. Dedupe again here in case a book
  // was ever discovered twice (defensive — discovery already dedupes).
  const seenUrls = new Set<string>();
  const dedupedRaw = rawRecords.filter((r) => {
    if (seenUrls.has(r.product_url)) return false;
    seenUrls.add(r.product_url);
    return true;
  });

  const books: Book[] = [];
  const errors: ErrorRecord[] = [];

  for (const raw of dedupedRaw) {
    try {
      const normalized = normalizeRecord(raw);
      const result = BookSchema.safeParse(normalized);

      if (result.success) {
        books.push(result.data);
      } else {
        errors.push({
          product_url: raw.product_url,
          reason: result.error.issues.map((issue) => issue.message).join('; '),
        });
      }
    } catch (err) {
      errors.push({
        product_url: raw.product_url,
        reason: err instanceof Error ? err.message : 'Unknown normalization error',
      });
    }
  }

  const allErrors = [...fetchErrors, ...errors];

  console.log(`valid_records=${books.length}`);
  console.log(`invalid_records=${errors.length}`);
  console.log(`failed_pages=${failedPages}`);

  await writeFile(
    path.join(__dirname, '..', 'output', 'books.json'),
    JSON.stringify(books, null, 2),
    'utf-8'
  );

  await writeFile(
    path.join(__dirname, '..', 'output', 'errors.json'),
    JSON.stringify(allErrors, null, 2),
    'utf-8'
  );

  const durationMs = Date.now() - startTime;

  const runReport = {
    start_time: new Date(startTime).toISOString(),
    duration_ms: durationMs,
    pages_fetched: pagesFetched,
    cache_hits: cacheHits,
    valid_records: books.length,
    invalid_records: errors.length,
    failed_pages: failedPages,
  };

  await writeFile(
    path.join(__dirname, '..', 'output', 'run-report.json'),
    JSON.stringify(runReport, null, 2),
    'utf-8'
  );

  console.log('Run report:');
  console.log(JSON.stringify(runReport, null, 2));
}

main().catch((err) => {
  console.error('Scraper failed:', err.message);
  process.exit(1);
});