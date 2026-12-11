// Renders the promo frame by frame into a lossless video segment.
// Usage: node render.js <out.mkv> <fps> <firstFrame> <lastFrameExclusive>
// Requires Playwright (Chromium) and ffmpeg on PATH.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');

(async () => {
  const [out, fpsArg, firstArg, lastArg] = process.argv.slice(2);
  const fps = +fpsArg, first = +firstArg, last = +lastArg;
  const page = `file://${path.resolve(__dirname, '..', 'index.html')}?render`;

  const browser = await chromium.launch();
  const p = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await p.goto(page);
  await p.waitForFunction(() => window.READY === true);
  const cdp = await p.context().newCDPSession(p);

  const ff = spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'png', '-i', '-',
    '-c:v', 'ffv1', '-level', '3', '-pix_fmt', 'yuv444p', out], { stdio: ['pipe', 'inherit', 'inherit'] });

  const started = Date.now();
  for (let f = first; f < last; f++) {
    await p.evaluate((t) => window.renderAt(t), f / fps);
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true });
    const buf = Buffer.from(data, 'base64');
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    if ((f - first) % 60 === 0) {
      const done = f - first + 1, rate = (Date.now() - started) / done;
      console.log(`${path.basename(out)}: frame ${f} (${done}/${last - first}), ${Math.round(rate)} ms/frame`);
    }
  }
  ff.stdin.end();
  await new Promise((r) => ff.on('close', r));
  await browser.close();
})();
