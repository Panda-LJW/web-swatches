#!/usr/bin/env node
// 收藏一个网站，一次跑完：打开一次页面 → 读文字和配色 → 截首屏 → 录屏（只移动鼠标、滚滚轮，不点击、不输入）→ 出视频、封面、3 张截图和一张缩略总览。
// 默认用一个看不见的无头浏览器（用真 GPU），不会把专用 Chrome 窗口顶到前面。
//
// 用法：node tools/collect.mjs <网址> <id> [--secs 16] [--settle 3] [--media <目录>] [--work <目录>] [--chrome]
//   --secs    录多少秒（默认 16）
//   --settle  页面加载完再等几秒才开始（默认 3，开场动画长的站可以加大）
//   --media   视频和截图放哪（默认：本文件夹的 media/）
//   --work    临时目录：首屏截图 shot.jpg、总览 sheet.jpg、录屏帧（默认：系统临时目录下 shelf-collect/<id>）
//   --chrome  改用已登录的专用 Chrome（CDP 9333），只给需要登录才能看的页面用，比如飞书。
//             9333 上没有 Chrome 时会用 COLLECT_CHROME_DIR 这个资料夹新开一个（默认 ~/Library/Application Support/collect-chrome）
// 输出：最后一行是一行 JSON（网址、标题、简介、正文摘录、颜色、文件、片长、各阶段耗时）。
import { execSync, spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import net from 'node:net';

const HERE = dirname(dirname(fileURLToPath(import.meta.url)));            // the session folder (tools/..)
const FFMPEG = existsSync('/opt/homebrew/bin/ffmpeg') ? '/opt/homebrew/bin/ffmpeg' : 'ffmpeg';
const FFPROBE = existsSync('/opt/homebrew/bin/ffprobe') ? '/opt/homebrew/bin/ffprobe' : 'ffprobe';
const PROXY = { host: '127.0.0.1', port: 7897 };
const CDP = 'http://127.0.0.1:9333';
const W = 1440, H = 900;

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const flag = k => { const i = args.indexOf('--' + k); if (i < 0) return false; args.splice(i, 1); return true; };
const secs = Number(opt('secs', 16)), settle = Number(opt('settle', 3)), useChrome = flag('chrome');
const mediaDir = opt('media', join(HERE, 'media'));
const [rawUrl, id] = args;
if (!rawUrl || !id || !/^[\w.-]+$/.test(id)) { console.error('用法：node tools/collect.mjs <网址> <id> [--secs 16] [--settle 3] [--media <目录>] [--work <目录>] [--chrome]'); process.exit(2); }
const work = opt('work', join(tmpdir(), 'shelf-collect', id));
const frameDir = join(work, 'frames');
rmSync(frameDir, { recursive: true, force: true }); mkdirSync(frameDir, { recursive: true }); mkdirSync(mediaDir, { recursive: true });

// tracking parameters never leave this machine: open and report the clean address
const url = (() => { const u = new URL(rawUrl); [...u.searchParams.keys()].filter(k => /^utm_/i.test(k)).forEach(k => u.searchParams.delete(k)); if (![...u.searchParams.keys()].length) u.search = ''; return u.toString(); })();

const T0 = Date.now(), timings = {}, mark = k => { timings[k] = +((Date.now() - T0) / 1000).toFixed(1); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const isLogin = u => /accounts\.feishu\.cn|\/login|passport|signin/i.test(u);
const newest = paths => paths.filter(existsSync).sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0];

const playwright = () => {
  const root = join(homedir(), '.npm/_npx');
  const p = newest(readdirSync(root).map(d => join(root, d, 'node_modules/playwright-core')));
  if (!p) throw new Error('找不到 playwright-core。运行：npx -y playwright-core@1.61.1 --version 以缓存一份');
  return createRequire(import.meta.url)(p);
};
const headlessShell = () => {
  const root = join(homedir(), 'Library/Caches/ms-playwright');
  const p = newest(readdirSync(root).filter(d => d.startsWith('chromium_headless_shell-')).map(d => join(root, d, 'chrome-headless-shell-mac-arm64/chrome-headless-shell')));
  if (!p) throw new Error('找不到 chrome-headless-shell');
  return p;
};
const portOpen = ({ host, port }) => new Promise(r => { const s = net.connect(port, host); s.setTimeout(600); s.on('connect', () => { s.destroy(); r(true); }); s.on('error', () => r(false)); s.on('timeout', () => { s.destroy(); r(false); }); });
const cdpUp = async () => { try { return (await fetch(CDP + '/json/version', { signal: AbortSignal.timeout(2000) })).ok; } catch { return false; } };
const ensureChrome = async () => {
  if (await cdpUp()) return;
  spawn('open', ['-na', 'Google Chrome', '--args', `--user-data-dir=${process.env.COLLECT_CHROME_DIR || join(homedir(), 'Library/Application Support/collect-chrome')}`, '--remote-debugging-port=9333',
    '--remote-debugging-address=127.0.0.1', '--no-first-run', '--no-default-browser-check'], { stdio: 'ignore', detached: true }).unref();
  for (let i = 0; i < 20; i++) { await sleep(500); if (await cdpUp()) return; }
  throw new Error('专用 Chrome 未在 9333 启动');
};

const { chromium } = playwright();
let browser, page, out = null;
try {
  // ---- open the page once ----
  if (useChrome) {
    await ensureChrome();
    browser = await chromium.connectOverCDP(CDP);
    page = await browser.contexts()[0].newPage();
    await page.setViewportSize({ width: W, height: H });
    await page.bringToFront();
  } else {
    browser = await chromium.launch({
      executablePath: headlessShell(),
      args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'],
      ...(await portOpen(PROXY) ? { proxy: { server: `http://${PROXY.host}:${PROXY.port}` } } : {}),
    });
    page = await (await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 })).newPage();
  }
  const resp = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
  await page.waitForLoadState('load', { timeout: 8000 }).catch(() => {});   // slow ads and trackers shouldn't hold the clip up
  if (isLogin(page.url())) { console.log('LOGIN（需在专用 Chrome 里扫码登录后重跑）'); process.exitCode = 3; throw 'login'; }
  await sleep(settle * 1000);
  mark('load');

  // ---- words and colours, in one go ----
  const info = await page.evaluate(() => {
    const meta = n => (document.querySelector(`meta[name="${n}"],meta[property="${n}"]`) || {}).content || '';
    const parse = c => { const m = /rgba?\(([^)]+)\)/.exec(c || ''); if (!m) return null; const v = m[1].split(/[\s,/]+/).filter(Boolean).map(Number); return (v[3] ?? 1) < .5 ? null : v.slice(0, 3); };
    const key = c => c.map(v => Math.min(255, Math.round(v / 8) * 8));
    const hex = c => '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
    const bg = new Map(), all = new Map(), add = (m, c, w) => { const k = hex(key(c)); m.set(k, (m.get(k) || 0) + w); };
    const LIM = innerHeight * 3;
    for (const el of document.querySelectorAll('body, body *')) {
      const r = el.getBoundingClientRect(); if (r.width < 4 || r.height < 4 || r.bottom < 0 || r.top > LIM) continue;
      const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity < .1) continue;
      const area = Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0)) * Math.max(0, Math.min(r.bottom, LIM) - Math.max(r.top, 0));
      const b = parse(cs.backgroundColor); if (b && area) { add(bg, b, area); add(all, b, area); }
      for (const ps of ['::before', '::after']) {                          // highlight bars and underlines often live here
        const pc = getComputedStyle(el, ps); if (pc.content === 'none' || pc.display === 'none') continue;
        const c = parse(pc.backgroundColor), pw = parseFloat(pc.width), ph = parseFloat(pc.height);
        if (c && pw > 2 && ph > 2) add(all, c, Math.min(pw * ph, area || pw * ph));
      }
      let txt = 0; for (const n of el.childNodes) if (n.nodeType === 3) txt += n.textContent.trim().length;
      const f = txt && parse(cs.color); if (f) add(all, f, txt * parseFloat(cs.fontSize) ** 2 * .3);
    }
    const rank = m => [...m].sort((a, b) => b[1] - a[1]).map(([k]) => k);
    const tint = k => { const c = [1, 3, 5].map(i => parseInt(k.slice(i, i + 2), 16)), mx = Math.max(...c), mn = Math.min(...c), l = (mx + mn) / 510; return (mx - mn) / 255 > .09 && l > .08 && l < .95; };   // real hue, not a warm grey
    const pageBg = parse(getComputedStyle(document.body).backgroundColor) || parse(getComputedStyle(document.documentElement).backgroundColor);
    return {
      title: document.title.trim(), description: meta('description') || meta('og:description'), siteName: meta('og:site_name'), ogTitle: meta('og:title'),
      themeColor: meta('theme-color'), lang: document.documentElement.lang || '',
      headings: [...document.querySelectorAll('h1,h2')].map(h => h.innerText.trim().replace(/\s+/g, ' ')).filter(Boolean).slice(0, 12),
      text: (document.body.innerText || '').replace(/\n{3,}/g, '\n\n').slice(0, 3000),
      canvases: document.querySelectorAll('canvas').length, videos: document.querySelectorAll('video').length,
      colors: { tints: rank(all).filter(tint).slice(0, 6), background: pageBg ? hex(key(pageBg)) : rank(bg)[0] || '', largestFills: rank(bg).slice(0, 4) },
    };
  });
  await page.screenshot({ path: join(work, 'shot.jpg'), type: 'jpeg', quality: 70 });
  mark('info');

  // ---- record: glide, hover, scroll a screen at a time; no clicks, no typing ----
  const cdp = await page.context().newCDPSession(page);
  const frames = [];
  cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
    const f = join(frameDir, `f${String(frames.length).padStart(5, '0')}.jpg`);
    writeFileSync(f, Buffer.from(data, 'base64')); frames.push({ f, t: metadata.timestamp });
    try { await cdp.send('Page.screencastFrameAck', { sessionId }); } catch {}
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 82, maxWidth: W, maxHeight: H, everyNthFrame: 1 });
  const end = Date.now() + secs * 1000, left = () => end - Date.now();
  let mx = W * .9, my = H * .78;
  const glide = async (x, y, n = 18, gap = 22) => { const x0 = mx, y0 = my; for (let i = 1; i <= n; i++) { const t = i / n, e = t * t * (3 - 2 * t); mx = x0 + (x - x0) * e; my = y0 + (y - y0) * e; await page.mouse.move(mx, my); await sleep(gap); } };
  const bigs = () => page.evaluate(() => [...document.querySelectorAll('img,video,canvas,picture,figure,a,button,[role=button]')]
    .map(e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0)) * Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0))]; })
    .filter(([x, y, a]) => a > 30000 && x > 60 && x < innerWidth - 60 && y > 90 && y < innerHeight - 70).sort((a, b) => b[2] - a[2]).slice(0, 4)).catch(() => []);
  await page.mouse.move(mx, my); await sleep(500);
  await glide(W / 2, H / 2); await sleep(600);
  for (const [x, y] of (await bigs()).slice(0, 2)) { if (left() < 4000) break; await glide(x, y); await sleep(800); }
  let hop = 0;
  while (left() > 700) {
    for (let s = 0; s < 9 && left() > 700; s++) { await page.mouse.wheel(0, 100); await sleep(70); }
    await sleep(250);
    const pos = await page.evaluate(() => ({ y: scrollY, max: document.documentElement.scrollHeight - innerHeight })).catch(() => ({ y: 0, max: 0 }));
    const b = (await bigs())[hop++ % 2]; if (b && left() > 1200) await glide(b[0], b[1], 14, 20);
    await sleep(Math.min(650, Math.max(0, left() - 700)));
    if (pos.max > 40 && pos.y >= pos.max - 2) { await sleep(Math.min(1200, Math.max(0, left()))); break; }   // a normal page has run out; scroll-driven pages keep going
  }
  await cdp.send('Page.stopScreencast').catch(() => {});
  await sleep(150);
  mark('record');
  if (frames.length < 10) throw new Error(`录屏只拿到 ${frames.length} 帧`);

  // ---- encode: clip, poster, three stills, a contact sheet ----
  let list = '';
  frames.forEach((fr, i) => { const next = i + 1 < frames.length ? frames[i + 1].t : fr.t + .04; list += `file '${fr.f}'\nduration ${Math.max(.001, next - fr.t).toFixed(4)}\n`; });
  list += `file '${frames.at(-1).f}'\n`;
  writeFileSync(join(work, 'list.txt'), list);
  const ff = a => { const r = spawnSync(FFMPEG, ['-y', '-loglevel', 'error', ...a], { encoding: 'utf8' }); if (r.status) throw new Error('ffmpeg: ' + r.stderr.slice(0, 400)); };
  const video = join(mediaDir, `${id}.mp4`);
  ff(['-f', 'concat', '-safe', '0', '-i', join(work, 'list.txt'), '-vf', 'fps=30,scale=1280:-2:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '28', '-movflags', '+faststart', '-an', video]);
  const dur = +spawnSync(FFPROBE, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', video], { encoding: 'utf8' }).stdout.trim() || secs;
  const poster = join(mediaDir, `${id}-p.jpg`), stills = [1, 2, 3].map(i => join(mediaDir, `${id}-${i}.jpg`));
  ff(['-ss', '0.3', '-i', video, '-frames:v', '1', '-q:v', '4', poster]);
  [.3, .6, .9].forEach((p, i) => ff(['-ss', (dur * p).toFixed(2), '-i', video, '-frames:v', '1', '-q:v', '4', stills[i]]));
  ff(['-i', video, '-vf', `fps=${(12 / dur).toFixed(4)},scale=360:-2,tile=4x3`, '-frames:v', '1', '-q:v', '5', join(work, 'sheet.jpg')]);
  rmSync(frameDir, { recursive: true, force: true }); rmSync(join(work, 'list.txt'), { force: true });
  mark('encode');

  // pixel colours of the first screen too (pictures and WebGL carry colour the DOM can't see)
  const px = spawnSync('python3', ['-I', '-c', `
import sys
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGB').resize((240, 150))
q = im.quantize(colors=6, method=Image.Quantize.MEDIANCUT)
pal = q.getpalette()[:18]; counts = sorted(q.getcolors(), reverse=True)
print(' '.join('#%02x%02x%02x' % tuple(pal[i*3:i*3+3]) for n, i in counts))`, join(work, 'shot.jpg')], { encoding: 'utf8' });
  info.colors.screen = px.status ? [] : px.stdout.trim().split(/\s+/).filter(Boolean);

  const status = resp ? resp.status() : 0;
  const blocked = status >= 400 || /just a moment|attention required|access denied|forbidden/i.test(info.title);
  out = {
    url, finalUrl: page.url(), status, ...(blocked ? { warning: '看起来被拦了，换 --chrome 用专用 Chrome 再试' } : {}),
    title: info.title, siteName: info.siteName, ogTitle: info.ogTitle, description: info.description, lang: info.lang, themeColor: info.themeColor,
    headings: info.headings, canvases: info.canvases, videos: info.videos, colors: info.colors,
    files: { video, poster, stills }, check: { shot: join(work, 'shot.jpg'), sheet: join(work, 'sheet.jpg') },
    clip: +dur.toFixed(1), frames: frames.length, engine: useChrome ? 'chrome' : 'headless', timings: { ...timings, total: +((Date.now() - T0) / 1000).toFixed(1) },
    text: info.text,
  };
} catch (e) {
  if (e !== 'login') { console.error(String(e && e.stack || e).slice(0, 600)); process.exitCode = 1; }
} finally {
  if (useChrome) { await page?.close().catch(() => {}); await browser?.close().catch(() => {}); }   // closes our tab and disconnects; the Chrome stays open
  else await browser?.close().catch(() => {});
}
if (out) console.log(JSON.stringify(out));
