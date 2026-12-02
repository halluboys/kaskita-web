import test from 'node:test';
import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import worker from '../worker.js';

const root = fileURLToPath(new URL('../', import.meta.url));
execFileSync(process.execPath, ['scripts/build.mjs'], { cwd: root });
const html = await readFile(`${root}dist/index.html`, 'utf8');
const release = JSON.parse(await readFile(`${root}release.json`));

test('custom-domain and subpath builds resolve every local asset and anchor', async () => {
  for (const base of ['https://kaskita.sookeystore.com/', 'https://halluboys.github.io/kaskita-web/']) {
    for (const [, value] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
      if (value.startsWith('https:')) continue;
      if (value.startsWith('#')) {
        if (value.length > 1) assert.ok(html.includes(`id="${value.slice(1)}"`), `missing ${value}`);
        continue;
      }
      const resolved = new URL(value, base);
      assert.ok(resolved.href.startsWith(base), `${value} escapes base path`);
      await access(`${root}dist/${decodeURIComponent(resolved.href.slice(base.length))}`);
    }
  }
  const css = await readFile(`${root}dist/style.css`, 'utf8');
  for (const [, path] of css.matchAll(/url\('([^']+)'\)/g)) await access(`${root}dist/${path}`);
  const js = await readFile(`${root}dist/app.js`, 'utf8');
  assert.ok(js.includes("fetch('./release.json')"));
  assert.ok(js.includes('`./images/${file}.webp`'));
  for (const name of ['beranda', 'kas-uang-masuk', 'kas-belum-masuk', 'rincian-anggota', 'laporan-pdf']) {
    await access(`${root}dist/images/${name}.webp`);
  }
});

test('both CTAs use the public release and match the version, Android requirement and SHA-256', () => {
  assert.equal(html.split(`href="${release.downloadUrl}"`).length - 1, 2);
  assert.ok(html.includes(release.version));
  assert.ok(html.includes(`Android ${release.minimumAndroid}`));
  assert.ok(html.includes(release.sha256));
  const size = (release.bytes / 1048576).toLocaleString('id-ID', { maximumFractionDigits: 1 });
  assert.equal(html.split(`<span data-size>${size} MB</span>`).length - 1, 2);
  const ogDescription = html.match(/<meta property="og:description" content="([^"]+)">/)?.[1];
  assert.ok(ogDescription?.includes(`KasKita ${release.version}`));
  assert.ok(html.includes(`<summary>Apa yang baru di versi ${release.version}?</summary>`));
  assert.ok(!html.includes('{{'));
  assert.ok(!html.includes('href="/download/'));
});

test('built metadata points to the new public domain', async () => {
  assert.ok(html.includes('<link rel="canonical" href="https://kaskita.sookeystore.com/">'));
  assert.ok(html.includes('<meta property="og:url" content="https://kaskita.sookeystore.com/">'));
  assert.ok(html.includes('<meta property="og:image" content="https://kaskita.sookeystore.com/images/icon.png">'));
  assert.ok((await readFile(`${root}dist/robots.txt`, 'utf8')).includes('Sitemap: https://kaskita.sookeystore.com/sitemap.xml'));
  assert.ok((await readFile(`${root}dist/sitemap.xml`, 'utf8')).includes('<loc>https://kaskita.sookeystore.com/</loc>'));
});

test('404 returns to root and Cloudflare Worker config binds both domains', async () => {
  const page = await readFile(`${root}dist/404.html`, 'utf8');
  assert.ok(page.includes('href="/"'));
  const wrangler = JSON.parse(await readFile(`${root}wrangler.jsonc`, 'utf8'));
  assert.equal(wrangler.main, 'worker.js');
  assert.equal(wrangler.assets.directory, './dist');
  assert.equal(wrangler.assets.binding, 'ASSETS');
  assert.equal(wrangler.assets.not_found_handling, '404-page');
  assert.equal(wrangler.assets.run_worker_first, true);
  for (const host of ['kaskita.sookeystore.com', 'kaskita.haluboy.org']) {
    assert.ok(wrangler.routes.some(route => route.pattern === host && route.custom_domain === true));
  }
});

test('legacy host redirects to HTTPS on the new host without changing the path or query', async () => {
  const response = await worker.fetch(new Request('http://kaskita.haluboy.org:8080//images/icon.png?from=old%20site&from=share'), {
    ASSETS: { fetch: () => assert.fail('Legacy requests should not reach the asset binding') },
  });
  assert.equal(response.status, 301);
  assert.equal(response.headers.get('location'), 'https://kaskita.sookeystore.com//images/icon.png?from=old%20site&from=share');
});

test('new host serves the static assets without redirecting', async () => {
  const request = new Request('https://kaskita.sookeystore.com/missing');
  const asset = new Response('Not found', { status: 404 });
  const response = await worker.fetch(request, {
    ASSETS: { fetch: received => {
      assert.equal(received, request);
      return asset;
    } },
  });
  assert.equal(response, asset);
});
