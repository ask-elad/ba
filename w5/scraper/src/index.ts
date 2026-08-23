import { fetchAndCache } from './fetcher';

async function main() {
  const url = 'https://books.toscrape.com/catalogue/page-1.html';
  await fetchAndCache(url, 'catalogue-page-1');
}

main().catch((err) => {
  console.error('Scraper failed:', err.message);
  process.exit(1);
});