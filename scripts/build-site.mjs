import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { resolve } from 'node:path';

const root = process.cwd();
const out = resolve(root, 'dist');
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });

for (const file of ['index.html', 'library.css', 'state-names.js']) {
  await cp(resolve(root, file), resolve(out, file));
}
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
  '  Cache-Control: public, max-age=3600',
  '/library.js',
  '  Cache-Control: public, max-age=3600',
].join('\n') + '\n');

const pkg = JSON.parse(await readFile(resolve(root, 'package.json'), 'utf8'));
console.log(`Built ${pkg.name} into dist/; PostHog ${analytics.enabled ? 'configured' : 'disabled until a public key and API host are supplied'}.`);
