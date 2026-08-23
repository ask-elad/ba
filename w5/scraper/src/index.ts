import { writeFile } from 'fs/promises';
import path from 'path';
import { fetchAndCache, sleep } from './fetcher';
import { extractBookLinks, extractNextPageUrl } from './crawler';
import { extractBookRecord, RawBookRecord } from './extractor';

const DELAY_MS = 500;
const MAX_CATALOGUE_PAGES = 3;

function cacheKeyForBookUrl(url: string): string {
  const segments = url.split('/').filter(Boolean);
  const slug = segments[segments.length - 2] ?? 'unknown';
  return `book-${slug}`;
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

  const records: RawBookRecord[] = [];

  for (const { url, sourcePage } of uniqueBookLinks) {
    const cacheKey = cacheKeyForBookUrl(url);
    const { html, fromCache } = await fetchAndCache(url, cacheKey);
    records.push(extractBookRecord(html, url, sourcePage));
    if (!fromCache) await sleep(DELAY_MS);
  }

  console.log(`detail_pages=${records.length}`);
  console.log('Sample record:');
  console.log(JSON.stringify(records[0], null, 2));

  await writeFile(
    path.join(__dirname, '..', 'output', 'raw-records.json'),
    JSON.stringify(records, null, 2),
    'utf-8'
  );
}

main().catch((err) => {
  console.error('Scraper failed:', err.message);
  process.exit(1);
});