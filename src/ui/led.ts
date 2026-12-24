// Destination-blind lettering: text drawn at the pixel font's own size, then every pixel becomes an LED.
const FONT = "27px 'Jersey 15'", CAP = 15; // 27 px is the font's native grid: 15 dots cap height, no grey pixels
let probe: CanvasRenderingContext2D | null = null;
export const ledReady = () => document.fonts.load(FONT, 'A0').then(() => undefined, () => undefined);

export interface Led { el: HTMLCanvasElement; set(text: string): void; /** how many dot columns the text needs */ cols: number; draw(offset?: number, lit?: number): void }
/** cols: fixed width in dots (0 = as wide as the text). The canvas scales with CSS; dot = css pixels per LED. */
export function led(text: string, o: { dot?: number; cols?: number; colour?: string; pad?: number; rows?: number } = {}): Led {
  const el = document.createElement('canvas'); el.className = 'ns-led'; el.setAttribute('role', 'img');
  const colour = o.colour ?? '#ffab2e', pad = o.pad ?? 2, rows = o.rows ?? CAP + 6, top = Math.floor((rows - CAP) / 2), g = el.getContext('2d')!;
  let bits: Uint8Array = new Uint8Array(0), w = 0;
  const me: Led = {
    el, cols: 0,
    set(t) {
      probe ??= Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })!;
      probe.font = FONT; w = Math.max(1, Math.ceil(probe.measureText(t).width)); probe.canvas.width = w; probe.canvas.height = rows; probe.font = FONT; probe.fillStyle = '#fff';
      probe.fillText(t, 0, top + CAP); const d = probe.getImageData(0, 0, w, rows).data;
      bits = new Uint8Array(w * rows); for (let i = 0; i < bits.length; i++) bits[i] = d[i * 4 + 3] > 127 ? 1 : 0;
      el.setAttribute('aria-label', t); me.cols = o.cols || w + pad * 2;
      const q = Math.max(2, Math.round((o.dot ?? 4) * Math.min(devicePixelRatio || 1, 2))); el.width = me.cols * q; el.height = rows * q; el.style.aspectRatio = `${me.cols}/${rows}`; me.draw();
    },
    draw(offset = 0, lit = 1) {
      const q = el.height / rows, n = me.cols; g.clearRect(0, 0, el.width, el.height);
      const off = new Path2D(), on = new Path2D(), r = q * 0.41;
      for (let y = 0; y < rows; y++) for (let x = 0; x < n; x++) {
        const sx = x - pad + Math.floor(offset), v = sx >= 0 && sx < w && bits[y * w + sx] && (lit >= 1 || (x * 7 + y * 13) % 17 < lit * 17);
        const p = v ? on : off, cx = x * q + q / 2, cy = y * q + q / 2; p.moveTo(cx + r, cy); p.arc(cx, cy, r, 0, 6.3);
      }
      g.fillStyle = 'rgba(255,190,110,.075)'; g.fill(off); g.shadowColor = colour; g.shadowBlur = q * 1.6; g.fillStyle = colour; g.fill(on); g.shadowBlur = 0;
      g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(255,240,200,.28)'; const core = new Path2D(); // hot centre of each lamp
      for (let y = 0; y < rows; y++) for (let x = 0; x < n; x++) { const sx = x - pad + Math.floor(offset); if (sx >= 0 && sx < w && bits[y * w + sx]) { core.moveTo(x * q + q * 0.72, y * q + q / 2); core.arc(x * q + q / 2, y * q + q / 2, q * 0.2, 0, 6.3); } }
      if (lit >= 1) g.fill(core); g.globalCompositeOperation = 'source-over';
    },
  };
  me.set(text); return me;
}
