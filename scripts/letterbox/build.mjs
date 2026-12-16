// Bundles the letterbox 3D viewer into one self-contained HTML file and (with --render <dir>) saves PNG views.
//   node scripts/letterbox/build.mjs out/letterbox.html [--render out/renders]
import { buildSync } from 'esbuild';
import { writeFileSync, mkdirSync } from 'node:fs';
import * as path from 'node:path';
const out = process.argv[2] ?? 'out/letterbox.html';
const r = buildSync({ entryPoints: ['scripts/letterbox/view.ts'], bundle: true, format: 'iife', minify: true, target: 'es2020', write: false, logLevel: 'warning' });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Weatherboard letterbox</title><meta name="claude:search" content="A 3D model of a small weatherboard house letterbox with a gable roof, two windows and a porch door. Drag to orbit, pick a view, and move sliders for width, height, depth, roof pitch, board size, windows and mail slot to see the box rebuild."><style>
html,body{margin:0;height:100%;font:13px/1.35 system-ui,-apple-system,Segoe UI,sans-serif;color:#1d2329;background:#dfe7ee}
#app{display:flex;height:100%}#view{flex:1;min-width:0;position:relative}
#side{width:270px;overflow:auto;padding:12px 14px;background:#f6f7f8;border-left:1px solid #d5d9dd}
h1{font-size:15px;margin:0 0 6px}#info{font-size:12px;color:#4a525a;margin:6px 0 10px}
label{display:block;margin:6px 0 0}label span{float:right;font-variant-numeric:tabular-nums;color:#00798c}input[type=range]{width:100%}
.views{display:flex;flex-wrap:wrap;gap:4px}.views button{flex:1 0 30%;padding:5px 4px;border:1px solid #c5ccd2;background:#fff;border-radius:4px;cursor:pointer}
body.shot #side{display:none}
@media (max-width:700px){#app{flex-direction:column}#side{width:auto;height:38%;border-left:0;border-top:1px solid #d5d9dd}}
</style></head><body><div id="app"><div id="view"></div><div id="side"><h1>Weatherboard letterbox</h1>
<div class="views"><button data-view="quarter">3/4</button><button data-view="front">Front</button><button data-view="side">Side</button><button data-view="rear">Rear</button><button data-view="top">Top</button><button data-view="post">On post</button><button data-view="roof">Roof close-up</button></div>
<div id="info"></div><div id="panel"></div><p style="font-size:11px;color:#6a737b">Drawn from the cutter paths (8mm passes, pockets, grooves). Untested until a test piece is cut.</p></div></div>
<script>if(location.hash.includes('shot'))document.body.classList.add('shot');var v=/view=(\\w+)/.exec(location.hash);if(v)window.LB_VIEW=v[1];</script>
<script>${js}</script></body></html>`;
mkdirSync(path.dirname(out), { recursive: true }); writeFileSync(out, html);
console.log('wrote', out, (html.length / 1024).toFixed(0) + ' KB');
const ri = process.argv.indexOf('--render');
if (ri > 0) {
  const dir = process.argv[ri + 1]; mkdirSync(dir, { recursive: true });
  const { chromium } = await import('playwright');
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const v of ['quarter', 'front', 'side', 'rear', 'top', 'post', 'roof']) {
    const pg = await b.newPage({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 2 });
    pg.on('pageerror', (e) => console.error('page error', e.message));
    await pg.goto('file://' + path.resolve(out) + '#shot,view=' + v);
    await pg.waitForFunction(() => window.LB_READY, null, { timeout: 120000 });
    await pg.waitForTimeout(1500);
    await pg.screenshot({ path: path.join(dir, `letterbox-${v}.png`) });
    await pg.close(); console.log('render', v);
  }
  await b.close();
}
