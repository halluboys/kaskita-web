import test from 'node:test';
import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
execFileSync(process.execPath, ['scripts/build.mjs'], { cwd: root });
const html = await readFile(`${root}dist/index.html`, 'utf8');
const release = JSON.parse(await readFile(`${root}release.json`));

test('custom-domain and subpath builds resolve every local asset and anchor', async () => {
  for (const base of ['https://kaskita.haluboy.org/', 'https://halluboys.github.io/kaskita-web/']) {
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

test('404 returns to root and Cloudflare Worker config binds kaskita.haluboy.org', async () => {
  const page = await readFile(`${root}dist/404.html`, 'utf8');
  assert.ok(page.includes('href="/"'));
  const wrangler = JSON.parse(await readFile(`${root}wrangler.jsonc`, 'utf8'));
  assert.equal(wrangler.assets.directory, './dist');
  assert.ok(wrangler.routes.some(route => route.pattern === 'kaskita.haluboy.org' && route.custom_domain === true));
});
