import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { resolve } from 'node:path';

const root = process.cwd();
const out = resolve(root, 'dist');
const pkg = JSON.parse(await readFile(resolve(root, 'package.json'), 'utf8'));
const buildId = (process.env.CF_PAGES_COMMIT_SHA || `${pkg.version}-${Date.now()}`).replace(/[^a-zA-Z0-9.-]/g, '').slice(0, 32);
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });

for (const file of ['library.css', 'state-names.js']) {
  await cp(resolve(root, file), resolve(out, file));
}
// The source-led directory app lives at /classic/ since v2 took the root (see scripts/build.sh).
const html = (await readFile(resolve(root, 'classic/index.html'), 'utf8'))
  .replace('<meta charset="utf-8">', `<meta charset="utf-8">\n  <meta name="build-version" content="${buildId}">`)
  .replace('href="library.css"', `href="library.css?v=${buildId}"`)
  .replace('src="library.js"', `src="library.js?v=${buildId}"`);
await writeFile(resolve(out, 'index.html'), html);
await cp(resolve(root, 'content'), resolve(out, 'content'), { recursive: true });
await cp(resolve(root, 'assets/concept'), resolve(out, 'assets/concept'), { recursive: true });

await build({
  entryPoints: [resolve(root, 'library.js')],
  outfile: resolve(out, 'library.js'),
  bundle: true,
  minify: true,
  platform: 'browser',
  format: 'iife',
  target: ['es2022'],
  legalComments: 'eof',
});

const key = process.env.POSTHOG_PUBLIC_KEY?.trim() || '';
const host = process.env.POSTHOG_API_HOST?.trim() || '';
const analytics = key && host ? { enabled: true, key, host } : { enabled: false };
await writeFile(resolve(out, 'analytics-config.json'), JSON.stringify(analytics) + '\n');
await writeFile(resolve(out, '_headers'), [
  '/*',
  '  X-Content-Type-Options: nosniff',
  '  Referrer-Policy: strict-origin-when-cross-origin',
  '  Permissions-Policy: camera=(), microphone=(), geolocation=()',
  '/content/*',
  '  Cache-Control: public, max-age=0, must-revalidate',
  '/library.js',
  '  Cache-Control: public, max-age=0, must-revalidate',
  '/analytics-config.json',
  '  Cache-Control: public, max-age=0, must-revalidate',
].join('\n') + '\n');

console.log(`Built ${pkg.name} (${buildId}) into dist/; PostHog ${analytics.enabled ? 'configured' : 'disabled until a public key and API host are supplied'}.`);
