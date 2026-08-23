import { writeFile } from 'fs/promises';
import path from 'path';
import { fetchAndCache, sleep } from './fetcher';
import { extractBookLinks, extractNextPageUrl } from './crawler';
import { extractBookRecord, RawBookRecord } from './extractor';
import { normalizeRecord } from './normalize';
import { BookSchema, Book } from './schema';

const DELAY_MS = 500;
const MAX_CATALOGUE_PAGES = 3;

function cacheKeyForBookUrl(url: string): string {
  const segments = url.split('/').filter(Boolean);
  const slug = segments[segments.length - 2] ?? 'unknown';
  return `book-${slug}`;
}

interface ErrorRecord {
  product_url: string;
  reason: string;
}

async function main() {
  let pageUrl = 'https://books.toscrape.com/catalogue/page-1.html';
  const bookLinks: { url: string; sourcePage: string }[] = [];
  let pageCount = 0;

  for (let i = 1; i <= MAX_CATALOGUE_PAGES; i++) {
    const cacheKey = `catalogue-page-${i}`;
    const { html, fromCache } = await fetchAndCache(pageUrl, cacheKey);
    pageCount++;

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

  const rawRecords: RawBookRecord[] = [];

  for (const { url, sourcePage } of uniqueBookLinks) {
    const cacheKey = cacheKeyForBookUrl(url);
    const { html, fromCache } = await fetchAndCache(url, cacheKey);
    rawRecords.push(extractBookRecord(html, url, sourcePage));
    if (!fromCache) await sleep(DELAY_MS);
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

  console.log(`valid_records=${books.length}`);
  console.log(`invalid_records=${errors.length}`);

  await writeFile(
    path.join(__dirname, '..', 'output', 'books.json'),
    JSON.stringify(books, null, 2),
    'utf-8'
  );

  await writeFile(
    path.join(__dirname, '..', 'output', 'errors.json'),
    JSON.stringify(errors, null, 2),
    'utf-8'
  );
}

main().catch((err) => {
  console.error('Scraper failed:', err.message);
  process.exit(1);
});