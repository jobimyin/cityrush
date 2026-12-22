// Sprite-stacking renderer following sprite-stacking skill's web Canvas recipe:
// - Symmetric rotation centre (w - 1) * 0.5, (h - 1) * 0.5
// - squash = 0.75, spacing = 1.0
// - Single-pass 1px Deep Abyss Ink (#0d0b1a) outer outline
// - Static bake for buildings/props + lazy 72-angle turntable cache for vehicles (locked 60 FPS)
import { INK_RGBA } from "./palette.js";

export const SQUASH = 0.75;
export const SPACING = 1.0;
const ANGLE_STEPS = 72; // 5-degree steps: ultra-smooth 360° turn, zero per-frame slice overhead

function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

/**
 * Render a horizontal slice strip into a 1x art-pixel offscreen canvas with 1px #0d0b1a outline,
 * plus a matching ground-shadow silhouette (alpha-only ink).
 */
export function renderStackFrame(sheet, count, angleRad, squash = SQUASH, spacing = SPACING) {
  if (sheet.width % count !== 0) {
    throw new Error(`Strip width ${sheet.width} not divisible by slice count ${count}`);
  }
  const sw = sheet.width / count;
  const sh = sheet.height;
  const diag = Math.ceil(Math.hypot(sw, sh)) + 4;
  const outW = diag + 4;
  const outH = Math.ceil(diag * squash + count * spacing) + 6;
  const cx = Math.floor(outW / 2);
  const cyBase = outH - Math.ceil(diag * squash * 0.5) - 2;

  // Read source strip pixels once for exact nearest-neighbor symmetric rotation
  const srcCanvas = makeCanvas(sheet.width, sheet.height);
  const srcCtx = srcCanvas.getContext("2d", { willReadFrequently: true });
  srcCtx.drawImage(sheet, 0, 0);
  const srcData = srcCtx.getImageData(0, 0, sheet.width, sheet.height).data;

  const outCanvas = makeCanvas(outW, outH);
  const outCtx = outCanvas.getContext("2d", { willReadFrequently: true });
  const imgData = outCtx.createImageData(outW, outH);
  const dst = imgData.data;

  const shCanvas = makeCanvas(outW, outH);
  const shCtx = shCanvas.getContext("2d", { willReadFrequently: true });
  const shImg = shCtx.createImageData(outW, outH);
  const shDst = shImg.data;

  const cosA = Math.cos(-angleRad);
  const sinA = Math.sin(-angleRad);
  const cxSrc = (sw - 1) * 0.5;
  const cySrc = (sh - 1) * 0.5;

  const halfX = Math.floor(diag / 2) + 1;
  const halfY = Math.ceil(diag * squash * 0.5) + 1;
  const stripW = sheet.width;

  for (let z = 0; z < count; z++) {
    const lift = Math.round(z * spacing);
    const zOffX = z * sw;
    for (let gy = -halfY; gy <= halfY; gy++) {
      const dy = cyBase - lift + gy;
      if (dy < 0 || dy >= outH) continue;
      const uy = gy / squash;
      for (let gx = -halfX; gx <= halfX; gx++) {
        const dx = cx + gx;
        if (dx < 0 || dx >= outW) continue;
        const sx = Math.round(gx * cosA - uy * sinA + cxSrc);
        const sy = Math.round(gx * sinA + uy * cosA + cySrc);
        if (sx < 0 || sx >= sw || sy < 0 || sy >= sh) continue;
        const sIdx = (sy * stripW + zOffX + sx) * 4;
        if (srcData[sIdx + 3] > 127) {
          const dIdx = (dy * outW + dx) * 4;
          dst[dIdx]     = srcData[sIdx];
          dst[dIdx + 1] = srcData[sIdx + 1];
          dst[dIdx + 2] = srcData[sIdx + 2];
          dst[dIdx + 3] = 255;

          // Union footprint at ground level (z <= 2) for crisp vehicle shadow
          if (z <= 2) {
            const sdy = cyBase + gy;
            if (sdy >= 0 && sdy < outH) {
              const shIdx = (sdy * outW + dx) * 4;
              shDst[shIdx]     = INK_RGBA[0];
              shDst[shIdx + 1] = INK_RGBA[1];
              shDst[shIdx + 2] = INK_RGBA[2];
              shDst[shIdx + 3] = 110;
            }
          }
        }
      }
    }
  }

  // Single-pass 1px outer outline in Deep Abyss Ink (#0d0b1a)
  const alphaMask = new Uint8Array(outW * outH);
  for (let i = 0; i < outW * outH; i++) {
    alphaMask[i] = dst[i * 4 + 3] > 0 ? 1 : 0;
  }
  for (let y = 0; y < outH; y++) {
    for (let x = 0; x < outW; x++) {
      const i = y * outW + x;
      if (alphaMask[i]) continue;
      if (
        (x > 0 && alphaMask[i - 1]) ||
        (x + 1 < outW && alphaMask[i + 1]) ||
        (y > 0 && alphaMask[i - outW]) ||
        (y + 1 < outH && alphaMask[i + outW])
      ) {
        const dIdx = i * 4;
        dst[dIdx]     = INK_RGBA[0];
        dst[dIdx + 1] = INK_RGBA[1];
        dst[dIdx + 2] = INK_RGBA[2];
        dst[dIdx + 3] = 255;
      }
    }
  }

  outCtx.putImageData(imgData, 0, 0);
  shCtx.putImageData(shImg, 0, 0);

  return {
    canvas: outCanvas,
    shadow: shCanvas,
    cx,
    cyBase,
    w: outW,
    h: outH,
  };
}

export class StackCache {
  constructor(sheet, slices, isStatic = false) {
    if (sheet.width % slices !== 0) {
      throw new Error(`Invalid stack strip: width ${sheet.width} % slices ${slices} !== 0`);
    }
    this.sheet = sheet;
    this.slices = slices;
    this.sliceW = sheet.width / slices;
    this.sliceH = sheet.height;
    this.isStatic = isStatic;
    this.frames = new Array(isStatic ? 1 : ANGLE_STEPS);
    if (isStatic) {
      this.frames[0] = renderStackFrame(sheet, slices, 0);
    }
  }

  getFrame(angleRad = 0) {
    if (this.isStatic) return this.frames[0];
    const tau = Math.PI * 2;
    const norm = ((angleRad % tau) + tau) % tau;
    const idx = Math.round((norm / tau) * ANGLE_STEPS) % ANGLE_STEPS;
    if (!this.frames[idx]) {
      const quantAngle = (idx / ANGLE_STEPS) * tau;
      this.frames[idx] = renderStackFrame(this.sheet, this.slices, quantAngle);
    }
    return this.frames[idx];
  }

  drawShadow(ctx, x, y, angleRad = 0, ox = 2, oy = 3) {
    const f = this.getFrame(angleRad);
    ctx.drawImage(f.shadow, Math.round(x - f.cx + ox), Math.round(y - f.cyBase + oy));
  }

  draw(ctx, x, y, angleRad = 0) {
    const f = this.getFrame(angleRad);
    ctx.drawImage(f.canvas, Math.round(x - f.cx), Math.round(y - f.cyBase));
  }
}
