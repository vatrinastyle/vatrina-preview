// Builds img/w/<name>.webp for every photo in img/ (same name, webp, card-sized).
// Idempotent: skips a file when its webp is newer than the source.
import { readdirSync, mkdirSync, existsSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const imgDir = root + 'img';
const outDir = root + 'img/w';
mkdirSync(outDir, { recursive: true });

const has = (cmd, args) => { try { execFileSync(cmd, args, { stdio: 'ignore' }); return true; } catch { return false; } };
let conv = null;
if (has('magick', ['-version'])) conv = 'magick';
else if (has('convert', ['-version'])) conv = 'convert';

if (!conv) { console.error('no imagemagick (magick/convert) on this runner'); process.exit(1); }

let done = 0, skipped = 0, failed = 0, firstError = '';
for (const f of readdirSync(imgDir)) {
  if (!/\.(jpe?g|png)$/i.test(f)) continue;
  const src = imgDir + '/' + f;
  if (!statSync(src).isFile()) continue;
  const out = outDir + '/' + f.replace(/\.(jpe?g|png)$/i, '.webp');
  if (existsSync(out) && statSync(out).mtimeMs >= statSync(src).mtimeMs) { skipped++; continue; }
  try {
    execFileSync(conv, [src, '-strip', '-resize', '480x480>', '-quality', '75', '-define', 'webp:method=6', out], { stdio: 'pipe' });
    done++;
  } catch (e) {
    failed++;
    if (!firstError) firstError = String((e.stderr && e.stderr.toString()) || e.message || e).split('\n').slice(0, 3).join(' | ');
  }
}
console.log('webp: ' + done + ' converted, ' + skipped + ' up to date, ' + failed + ' failed');
if (failed && !done) { console.error('first error: ' + firstError); process.exit(1); }
