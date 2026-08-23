import * as cheerio from 'cheerio';

export interface RawBookRecord {
  title: string;
  product_url: string;
  price_text: string;
  availability_text: string;
  rating_text: string;
  description: string | null;
  source_page: string;
  fetched_at: string;
}

export function extractBookRecord(
  html: string,
  productUrl: string,
  sourcePage: string
): RawBookRecord {
  const $ = cheerio.load(html);
  const product = $('.product_page, .col-sm-6.product_main');

  const title = product.find('h1').first().text().trim();
  const price_text = product.find('.price_color').first().text().trim();
  const availability_text = product.find('.availability').first().text().trim().replace(/\s+/g, ' ');

  const ratingClasses = product.find('p.star-rating').attr('class') ?? '';
  const rating_text = ratingClasses.replace('star-rating', '').trim();

  const descriptionEl = $('#product_description').first().next('p');
  const description = descriptionEl.length ? descriptionEl.text().trim() : null;

  return {
    title,
    product_url: productUrl,
    price_text,
    availability_text,
    rating_text,
    description,
    source_page: sourcePage,
    fetched_at: new Date().toISOString(),
  };
}