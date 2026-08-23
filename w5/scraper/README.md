# The Polite Scraper

A small scraping pipeline that downloads book data from Books to Scrape, cleans it, validates it, and reports on every run.

## Target classification

- **Site:** [Books to Scrape](https://books.toscrape.com), a public practice sandbox built by the creators of ToScrape specifically for people to learn scraping on — confirmed by reading toscrape.com, which states this directly.
- **Scope:** the first 3 catalogue pages only (60 books total).
- **robots.txt result:** no robots file found (`GET /robots.txt` returns `404 Not Found`). This is not itself permission to scrape — permission comes from the site's own stated purpose as a practice sandbox, confirmed by reading toscrape.com directly.
- **Data collected:** title, price, availability, rating, description, and provenance (source page + fetch time) for each book — all publicly rendered HTML, nothing behind a login or paywall.
- **Why this is appropriate:** the site exists for exactly this purpose, the scope is small and bounded, and every request is made politely (identifying user-agent, rate-limited, cached during development).

I will not reuse this code on another site without checking its rules and terms first.

## Running it

```bash
npm install
npm run dev
```

This fetches (or reads from cache) the first 3 catalogue pages, discovers all 60 book URLs, fetches each detail page, normalizes and validates every record, and writes:

- `output/books.json` — the 60 validated records
- `output/errors.json` — any records that failed validation or fetching, with a reason
- `output/run-report.json` — a summary of the run

Deleting the `cache/` folder forces a fresh fetch from the live site on the next run.

## Record schema

Each entry in `books.json`:

| Field | Type | Notes |
|---|---|---|
| `title` | string | |
| `product_url` | string (URL) | canonical identity for the record |
| `price_gbp` | number | parsed from `price_text`, e.g. `"£51.77"` → `51.77` |
| `price_text` | string | original text, kept alongside the parsed value |
| `availability_text` | string | e.g. `"In stock (22 available)"` |
| `rating_text` | string | e.g. `"Three"` |
| `description` | string \| null | `null` when the book page has no description |
| `source_page` | string (URL) | which catalogue page this book was discovered on |
| `fetched_at` | string (ISO 8601) | when the detail page was fetched |

## Politeness rules

- **User-agent:** every real request identifies itself as `FlyRankInternshipA9/1.0 (+https://github.com/ask-elad/ba)`.
- **Timeout:** every request gives up after 8 seconds rather than hanging forever.
- **Delay:** at least 500ms between real (non-cached) requests to the site.
- **Cache:** every page is saved to `cache/` on first fetch; subsequent runs read from disk instead of hitting the site again.
- **Retries:** a `5xx` server error or timeout is retried once. A `404` or `403` is never retried — the page either doesn't exist or the site said no, and retrying won't change that.

## Example run report

```json
{
  "start_time": "2026-08-23T06:15:34.291Z",
  "duration_ms": 240,
  "pages_fetched": 0,
  "cache_hits": 63,
  "valid_records": 60,
  "invalid_records": 0,
  "failed_pages": 0
}
```

(`pages_fetched: 0` here because this run was served entirely from cache — a fresh run against the live site would show `pages_fetched: 63, cache_hits: 0`.)

## Surviving a broken page

Setting `INJECT_FAKE_URL = true` in `src/index.ts` adds one deliberately broken book URL to the crawl list. With it enabled, the run still finishes: `output/books.json` still has exactly the 60 real records, `output/errors.json` gains one entry for the fake URL, and `output/run-report.json` shows `failed_pages: 1`. This is flipped back to `false` for normal runs — the capability stays in the code as proof the pipeline survives a bad page without crashing.

## Why this needed no browser

Every field this scraper collects — title, price, availability, rating, description — is already present in the raw HTML the server sends back on first request. There's no JavaScript rendering a price after page load, no data hidden behind an API call the page fires later. A headless browser (Playwright, Puppeteer) would add real cost — memory, startup time, complexity — for zero additional data. A plain HTTP `fetch` sees everything a browser would eventually render.

## Ethics note

This scraper only ever touches `books.toscrape.com`, a site built and published specifically for people to practice scraping on — its own homepage says so directly. In any other context: check for an official API before scraping, never bypass a login wall or paywall, respect `robots.txt` when one exists, and only collect the specific data actually needed for the task at hand.

## Known limitation

Retry logic is intentionally minimal — one retry, no exponential backoff, no `Retry-After` header handling. The assignment explicitly scopes this out of the core stage ("don't gold-plate Stage 5") in favor of next week's assignment, which builds proper backoff and structured logging on top of this same foundation.

## Built with

- Node.js + TypeScript
- Cheerio (HTML parsing)
- Zod (schema validation)
- Native `fetch`