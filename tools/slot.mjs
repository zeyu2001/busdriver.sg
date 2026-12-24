// Two test browsers at a time on this laptop, whoever starts them, and only while there is RAM for them: each takes about 2.5 GB. await slot() before launch; it is given back when the process ends.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
/** GB that programs can still get. */
const room = () => { try { return +/MemAvailable:\s+(\d+)/.exec(fs.readFileSync('/proc/meminfo', 'utf8'))[1] / 1048576; } catch { return 99; } };
export async function slot(max = 2) {
  const dir = path.join(os.tmpdir(), 'sgbus-shots'); fs.mkdirSync(dir, { recursive: true }); let mine = null;
  let told = false;
  while (!mine) { const gb = room(), n = gb < 3.5 ? 0 : gb < 7 ? 1 : max; if (!n && !told) { told = true; console.error(`waiting: only ${gb.toFixed(1)} GB of RAM left`); }
    for (let i = 0; i < n && !mine; i++) { const f = path.join(dir, 's' + i); try { fs.writeFileSync(f, String(process.pid), { flag: 'wx' }); mine = f; } catch { try { process.kill(+fs.readFileSync(f, 'utf8'), 0); } catch { try { fs.unlinkSync(f); } catch {} } } } if (!mine) await new Promise((r) => setTimeout(r, 700 + Math.random() * 600)); }
  process.on('exit', () => { try { fs.unlinkSync(mine); } catch {} }); for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(1));
}
export const CHROME = process.env.CHROME || path.join(os.homedir(), '.cache/ms-playwright/chromium-1223/chrome-linux64/chrome');
export const ARGS = ['--headless=new', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--mute-audio'];
