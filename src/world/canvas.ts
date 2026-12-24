/** A canvas to paint pictures on, on the page or in a worker. Asked for as "read often" from the start: painted without the graphics card, which is busy with shaders while the game loads. */
export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = typeof document === 'undefined' ? (new OffscreenCanvas(w, h) as unknown as HTMLCanvasElement) /* the 2D side is the same */ : Object.assign(document.createElement('canvas'), { width: w, height: h });
  c.getContext('2d', { willReadFrequently: true }); return c;
}
