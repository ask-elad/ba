import { fetchAndCache, sleep } from './fetcher';
import { extractBookLinks, extractNextPageUrl } from './crawler';

const DELAY_MS = 500;
const MAX_CATALOGUE_PAGES = 3;

async function main() {
  let pageUrl = 'https://books.toscrape.com/catalogue/page-1.html';
  const allLinks: string[] = [];
  let pageCount = 0;

  for (let i = 1; i <= MAX_CATALOGUE_PAGES; i++) {
    const cacheKey = `catalogue-page-${i}`;
    const { html, fromCache } = await fetchAndCache(pageUrl, cacheKey);
    pageCount++;

    allLinks.push(...extractBookLinks(html, pageUrl));
    const nextUrl = extractNextPageUrl(html, pageUrl);

    if (!fromCache) {
      await sleep(DELAY_MS);
    }

    if (!nextUrl || i === MAX_CATALOGUE_PAGES) break;
    pageUrl = nextUrl;
  }

  const uniqueUrls = Array.from(new Set(allLinks));

  console.log(`catalogue_pages=${pageCount}`);
  console.log(`discovered=${allLinks.length}`);
  console.log(`unique_urls=${uniqueUrls.length}`);
}

main().catch((err) => {
  console.error('Scraper failed:', err.message);
  process.exit(1);
});