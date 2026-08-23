# The Polite Scraper

A small scraping pipeline that downloads book data from Books to Scrape, cleans it, validates it, and reports on every run.

## Target classification

- **Site:** [Books to Scrape](https://books.toscrape.com), a public practice sandbox built by the creators of ToScrape specifically for people to learn scraping on — confirmed by reading toscrape.com, which states this directly.
- **Scope:** the first 3 catalogue pages only (60 books total).
- **robots.txt result:** no robots file found (`GET /robots.txt` returns `404 Not Found`). This is not itself permission to scrape — permission comes from the site's own stated purpose as a practice sandbox, confirmed by reading toscrape.com directly.
- **Data collected:** title, price, availability, rating, description, and provenance (source page + fetch time) for each book — all publicly rendered HTML, nothing behind a login or paywall.
- **Why this is appropriate:** the site exists for exactly this purpose, the scope is small and bounded, and every request is made politely (identifying user-agent, rate-limited, cached during development).

I will not reuse this code on another site without checking its rules and terms first.