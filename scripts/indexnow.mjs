// Sends every indexable page to IndexNow (used by Bing and others).
import { readFile } from 'node:fs/promises';
const root = new URL('../', import.meta.url), cfg = JSON.parse(await readFile(new URL('site.config.json', root), 'utf8'));
const urlList = [...(await readFile(new URL('dist/sitemap.xml', root), 'utf8')).matchAll(/<loc>([^<]+)/g)].map(m => m[1]);
const r = await fetch('https://api.indexnow.org/indexnow', { method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8' }, body: JSON.stringify({ host: cfg.domain, key: cfg.indexNowKey, keyLocation: `https://${cfg.domain}/${cfg.indexNowKey}.txt`, urlList }), signal: AbortSignal.timeout(30000) });
console.log(`IndexNow: ${r.status} for ${urlList.length} pages`); if (!r.ok) process.exit(1);
