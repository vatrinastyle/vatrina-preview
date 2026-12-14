// Builds img/w/<name>.webp for every photo in img/ (same name, webp, card-sized).
// Idempotent: skips a file when its webp is newer than the source.
import { readdirSync, mkdirSync, existsSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const imgDir = root + 'img';
const outDir = root + 'img/w';
mkdirSync(outDir, { recursive: true });

let conv = 'magick';
try { execFileSync('magick', ['-version'], { stdio: 'ignore' }); }
catch { conv = 'convert'; }

let done = 0, skipped = 0, failed = 0;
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
    console.log('failed: ' + f + ' — ' + String(e.message || e).split('\n')[0]);
  }
}
console.log('webp: ' + done + ' converted, ' + skipped + ' up to date, ' + failed + ' failed');
