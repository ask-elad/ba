import { RawBookRecord } from './extractor';

export function parsePriceGbp(priceText: string): number {
  const cleaned = priceText.replace(/[^0-9.]/g, '');
  const value = parseFloat(cleaned);

  if (isNaN(value)) {
    throw new Error(`Could not parse price from "${priceText}"`);
  }

  return value;
}

export interface NormalizedBook {
  title: string;
  product_url: string;
  price_gbp: number;
  price_text: string;
  availability_text: string;
  rating_text: string;
  description: string | null;
  source_page: string;
  fetched_at: string;
}

export function normalizeRecord(raw: RawBookRecord): NormalizedBook {
  return {
    title: raw.title,
    product_url: raw.product_url,
    price_gbp: parsePriceGbp(raw.price_text),
    price_text: raw.price_text,
    availability_text: raw.availability_text,
    rating_text: raw.rating_text,
    description: raw.description,
    source_page: raw.source_page,
    fetched_at: raw.fetched_at,
  };
}