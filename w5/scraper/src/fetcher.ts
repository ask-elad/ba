import { writeFile, readFile, mkdir } from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';

const USER_AGENT = 'FlyRankInternshipA9/1.0 (+https://github.com/ask-elad/ba)';
const TIMEOUT_MS = 8000;
const CACHE_DIR = path.join(__dirname, '..', 'cache');

export interface FetchResult {
  html: string;
  fromCache: boolean;
}

function cachePathFor(cacheKey: string): string {
  return path.join(CACHE_DIR, `${cacheKey}.html`);
}

export async function fetchAndCache(url: string, cacheKey: string): Promise<FetchResult> {
  await mkdir(CACHE_DIR, { recursive: true });
  const cachePath = cachePathFor(cacheKey);

  if (existsSync(cachePath)) {
    const html = await readFile(cachePath, 'utf-8');
    console.log(`CACHE HIT ${cacheKey} size=${html.length} bytes`);
    return { html, fromCache: true };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT },
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }

  if (response.status !== 200) {
    throw new Error(`Fetch failed for ${url}: status ${response.status}`);
  }

  const html = await response.text();
  await writeFile(cachePath, html, 'utf-8');
  console.log(`FETCH ${cacheKey} size=${html.length} bytes`);
  return { html, fromCache: false };
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}