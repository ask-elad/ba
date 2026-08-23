import * as cheerio from 'cheerio';

export function extractBookLinks(html: string, pageUrl: string): string[] {
  const $ = cheerio.load(html);
  const links: string[] = [];

  $('article.product_pod h3 a').each((_, el) => {
    const href = $(el).attr('href');
    if (href) {
      links.push(new URL(href, pageUrl).toString());
    }
  });

  return links;
}

export function extractNextPageUrl(html: string, pageUrl: string): string | null {
  const $ = cheerio.load(html);
  const href = $('li.next a').attr('href');
  return href ? new URL(href, pageUrl).toString() : null;
}