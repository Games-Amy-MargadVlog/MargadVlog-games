// Тоглоомыг хөтчид нээж шалгана: node tools/play.cjs <хуудас> <скрипт.cjs>
//   жишээ: W=390 H=780 node tools/play.cjs 'margad/?season=winter' /tmp/check.cjs
// Скрипт: module.exports = async page => { ... }. 3D тоглоомд window.game, EXPOSE-д нэрлэсэн зүйлс window.T дотор гарна.
//   EXPOSE='S,hero,herd,P,pads,apply' гэвэл game.js доторх тэр хувьсагчуудыг скриптээс T.S, T.hero гэж авна.
// Гадны сангуудыг npm-ээс нэг удаа татаж түр хавтсанд хадгална (cdn.jsdelivr.net хаалттай орчинд ч ажиллана).
const { chromium } = require('playwright'), fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..'), LIB = path.join(os.tmpdir(), 'margad-libs');
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.wasm': 'application/wasm', '.webmanifest': 'application/json' };
function lib(spec) {
  const dir = path.join(LIB, spec.replace(/[^\w.]/g, '_'));
  if (!fs.existsSync(path.join(dir, 'package'))) { fs.mkdirSync(dir, { recursive: true }); const tgz = execFileSync('npm', ['pack', spec, '--silent', '--ignore-scripts'], { cwd: dir }).toString().trim().split('\n').pop(); execFileSync('tar', ['xzf', tgz], { cwd: dir }); }
  return path.join(dir, 'package');
}
(async () => {
  const [page = '', script] = process.argv.slice(2), { W = 960, H = 600, EXPOSE = '' } = process.env;
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: +W, height: +H }, serviceWorkers: 'block' }), p = await ctx.newPage();
  p.on('pageerror', e => console.log('АЛДАА', e.message));
  const send = (r, file) => (fs.existsSync(file) ? r.fulfill({ body: fs.readFileSync(file), contentType: TYPE[path.extname(file)] ?? 'application/octet-stream', headers: { 'access-control-allow-origin': '*' } }) : (console.log('404', file), r.fulfill({ status: 404 })));
  await ctx.route('http://localhost/**', r => {
    const u = decodeURIComponent(new URL(r.request().url()).pathname), file = path.join(ROOT, u.replace(/\/$/, '/index.html'));
    if (!EXPOSE || !/^\/\w+\/game\.js$/.test(u)) return send(r, file);
    return r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(file, 'utf8').replace(/g\.run\(\);\s*$/, `window.T={${EXPOSE}};g.run();`) });
  });
  await ctx.route('https://cdn.jsdelivr.net/npm/**', r => { const [, spec, rest] = new URL(r.request().url()).pathname.match(/^\/npm\/((?:@[^/]+\/)?[^/]+)\/(.*)$/); return send(r, path.join(lib(spec), rest)); });
  await p.goto('http://localhost/' + page); await p.waitForTimeout(1500);
  if (script) await require(path.resolve(script))(p); else { await p.screenshot({ path: path.join(os.tmpdir(), 'play.png') }); console.log(path.join(os.tmpdir(), 'play.png')); }
  await browser.close();
})().catch(e => { console.log('БОЛСОНГҮЙ', e.message.slice(0, 600)); process.exit(1); });
