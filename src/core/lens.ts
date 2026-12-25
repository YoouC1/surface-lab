/**
 * SDF lens displacement map — pure TypeScript, no canvas required.
 *
 * The map is a rounded-rectangle signed-distance field with a convex bevel:
 *   R = x displacement (0.5 = neutral), G = y displacement (0.5 = neutral), B = bevel height.
 * It is encoded as a PNG data URL so the same bytes feed the live SVG filter
 * (feImage → feDisplacementMap) and the exported SVG snippet.
 */

export const CANONICAL_LENS_MAP = { width: 160, height: 100 } as const;

/** Signed distance to a rounded rectangle centred on the origin. */
export function roundedRectSdf(px: number, py: number, hw: number, hh: number, radius: number): number {
  const qx = Math.abs(px) - (hw - radius);
  const qy = Math.abs(py) - (hh - radius);
  const ox = Math.max(qx, 0);
  const oy = Math.max(qy, 0);
  return Math.hypot(ox, oy) + Math.min(Math.max(qx, qy), 0) - radius;
}

export interface LensMapLike {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

/** Compute RGBA pixels for the lens displacement map. */
export function computeLensMap(width: number, height: number, edge: number): LensMapLike {
  const W = Math.max(16, Math.round(width));
  const H = Math.max(16, Math.round(height));
  const data = new Uint8ClampedArray(W * H * 4);
  const hw = W / 2;
  const hh = H / 2;
  const e = Math.min(1, Math.max(0, edge));
  const radius = Math.min(hw, hh) * (0.18 + 0.22 * e);
  const bevel = Math.max(6, Math.min(hw, hh) * (0.12 + 0.22 * e));
  const sdf = (x: number, y: number) => roundedRectSdf(x - hw, y - hh, hw, hh, radius);
  const eps = 0.75;

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const d = sdf(px, py);
      const gx = sdf(px + eps, py) - sdf(px - eps, py);
      const gy = sdf(px, py + eps) - sdf(px, py - eps);
      const gl = Math.hypot(gx, gy) || 1;
      const nx = gx / gl;
      const ny = gy / gl;
      let h = 0;
      if (d < 0 && -d < bevel) {
        const t = Math.min(1, -d / bevel); // 0 at outer rim → 1 at inner bevel edge
        h = Math.sqrt(Math.max(0, 1 - (1 - t) * (1 - t)));
      }
      // Convex lens: sample from closer to the centre.
      const mag = h * 0.62;
      const r = Math.min(1, Math.max(0, 0.5 - nx * mag * 0.5));
      const g = Math.min(1, Math.max(0, 0.5 - ny * mag * 0.5));
      const b = Math.min(1, h);
      const i = (y * W + x) * 4;
      data[i] = Math.round(r * 255);
      data[i + 1] = Math.round(g * 255);
      data[i + 2] = Math.round(b * 255);
      data[i + 3] = 255;
    }
  }
  return { data, width: W, height: H };
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array, start = 0, end = bytes.length): number {
  let c = 0xffffffff;
  for (let i = start; i < end; i++) c = CRC_TABLE[(c ^ bytes[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function adler32(bytes: Uint8Array): number {
  let a = 1;
  let b = 0;
  const MOD = 65521;
  for (let i = 0; i < bytes.length; i++) {
    a = (a + bytes[i]!) % MOD;
    b = (b + a) % MOD;
  }
  return ((b << 16) | a) >>> 0;
}

function writeU32(out: number[], v: number) {
  out.push((v >>> 24) & 0xff, (v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff);
}

function chunk(type: string, data: Uint8Array): number[] {
  const out: number[] = [];
  writeU32(out, data.length);
  const t = [type.charCodeAt(0), type.charCodeAt(1), type.charCodeAt(2), type.charCodeAt(3)];
  out.push(...t);
  for (let i = 0; i < data.length; i++) out.push(data[i]!);
  const all = new Uint8Array(4 + data.length);
  all.set(t, 0);
  all.set(data, 4);
  writeU32(out, crc32(all));
  return out;
}

/** Encode RGBA pixels into a PNG data URL using uncompressed deflate blocks. */
export function encodePngDataUrl(rgba: Uint8ClampedArray, width: number, height: number): string {
  const raw = new Uint8Array(height * (1 + width * 4));
  for (let y = 0; y < height; y++) {
    const rowStart = y * (1 + width * 4);
    raw[rowStart] = 0; // filter: none
    raw.set(rgba.subarray(y * width * 4, (y + 1) * width * 4), rowStart + 1);
  }

  // zlib stream with stored (uncompressed) deflate blocks
  const z: number[] = [0x78, 0x01];
  const MAX_BLOCK = 65535;
  for (let offset = 0; offset < raw.length; offset += MAX_BLOCK) {
    const len = Math.min(MAX_BLOCK, raw.length - offset);
    const final = offset + len >= raw.length ? 1 : 0;
    z.push(final, len & 0xff, (len >>> 8) & 0xff, ~len & 0xff, (~len >>> 8) & 0xff);
    for (let i = 0; i < len; i++) z.push(raw[offset + i]!);
  }
  const adler = adler32(raw);
  z.push((adler >>> 24) & 0xff, (adler >>> 16) & 0xff, (adler >>> 8) & 0xff, adler & 0xff);

  const ihdr = new Uint8Array(13);
  const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, width);
  dv.setUint32(4, height);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const bytes: number[] = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  const append = (src: number[]) => {
    for (let i = 0; i < src.length; i++) bytes.push(src[i]!);
  };
  append(chunk('IHDR', ihdr));
  append(chunk('IDAT', new Uint8Array(z)));
  append(chunk('IEND', new Uint8Array(0)));

  let bin = '';
  const CHUNK = 0x1000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    const part = bytes.slice(i, i + CHUNK);
    for (let j = 0; j < part.length; j++) bin += String.fromCharCode(part[j]!);
  }
  return `data:image/png;base64,${btoa(bin)}`;
}

/** Canonical lens map data URL shared by the live filter and the SVG export. */
export function buildLensMapDataUrl(width: number, height: number, edge: number): string {
  const map = computeLensMap(width, height, edge);
  return encodePngDataUrl(map.data, map.width, map.height);
}
