import { formatOklchLoose, oklchToHex } from '../core/color';
import { ELEVATION_PRESETS, elevationScale, multiLayerShadow, type ShadowLayer } from '../core/shadow';
import type { AppState } from '../core/state';
import type { Dict, Lang } from '../i18n';

const FONT_STACK: Record<Lang, string> = {
  en: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif',
  zh: '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", "Noto Sans CJK SC", "Source Han Sans SC", sans-serif',
};

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.arcTo(x + w, y, x + w, y + rr, rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
  ctx.lineTo(x + rr, y + h);
  ctx.arcTo(x, y + h, x, y + h - rr, rr);
  ctx.lineTo(x, y + rr);
  ctx.arcTo(x, y, x + rr, y, rr);
  ctx.closePath();
}

function parseAlphaColor(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Render a 1600×900 share-ready specimen card to a canvas.
 */
export function renderSpecimenCard(state: AppState, lang: Lang, t: Dict): HTMLCanvasElement {
  const W = 1600;
  const H = 900;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const dark = state.theme === 'dark';
  const pal = dark
    ? { page: '#111216', paper: '#1b1c22', ink: '#ecebee', muted: '#9b9ba6', hairline: '#34353f', red: '#fb5b78', subtle: '#22232b' }
    : { page: '#fafaf9', paper: '#ffffff', ink: '#141413', muted: '#6b6b68', hairline: '#deded9', red: '#e11d48', subtle: '#f2f1ee' };
  const fonts = FONT_STACK[lang];
  const serif = lang === 'zh' ? fonts : '"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif';
  const mono = 'ui-monospace, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace';

  // Background
  ctx.fillStyle = pal.page;
  ctx.fillRect(0, 0, W, H);

  // Subtle grid
  ctx.strokeStyle = dark ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.04)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= W; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, H);
    ctx.stroke();
  }
  for (let y = 0; y <= H; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(W, y + 0.5);
    ctx.stroke();
  }

  // Header
  ctx.fillStyle = pal.red;
  ctx.beginPath();
  ctx.arc(88, 78, 8, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = pal.muted;
  ctx.font = `500 18px ${mono}`;
  ctx.textBaseline = 'middle';
  ctx.fillText(t.brand.name, 108, 79);

  ctx.fillStyle = pal.ink;
  ctx.font = `600 64px ${serif}`;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(t.exportRoom.png.title, 80, 190);

  ctx.fillStyle = pal.muted;
  ctx.font = `400 24px ${fonts}`;
  ctx.fillText(t.exportRoom.png.subtitle, 82, 236);

  // Specimen card
  const level = state.l3.level;
  const preset = state.l3.preset;
  const p = ELEVATION_PRESETS[preset];
  const mode = dark ? 'dark' : 'light';
  const tokens = elevationScale(level, mode, preset);

  const tinted = state.l5.tinted && state.l5.chroma > 0;
  const layers: ShadowLayer[] = tokens.layers.map((l) => l);
  if (tinted) {
    const tintLayers = multiLayerShadow({
      elevation: [0, 0.24, 0.42, 0.62, 0.84, 1][level] ?? 0,
      layers: 4,
      hue: state.l5.hue,
      chroma: state.l5.chroma,
      colorL: 0.18,
      blurScale: p.blurScale,
      offsetScale: p.offsetScale,
      opacityBase: p.opacityBase,
      opacityFalloff: p.opacityFalloff,
      spread: p.spread,
    });
    for (let i = 0; i < layers.length; i++) {
      const tl = tintLayers[i];
      const cur = layers[i];
      if (tl && cur) layers[i] = { ...cur, color: tl.color };
    }
  }

  const cardX = 140;
  const cardY = 330;
  const cardW = 520;
  const cardH = 310;

  // Draw card with layered shadows: paint the shape once per layer beneath the card
  if (level > 0) {
    for (const layer of layers) {
      ctx.save();
      ctx.shadowColor = parseAlphaColor(layer.color, layer.opacity);
      ctx.shadowBlur = Math.max(0, layer.blur * 1.15);
      ctx.shadowOffsetX = layer.x;
      ctx.shadowOffsetY = layer.y;
      ctx.fillStyle = pal.paper;
      roundRect(ctx, cardX, cardY, cardW, cardH, 34);
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.save();
  ctx.fillStyle = pal.paper;
  roundRect(ctx, cardX, cardY, cardW, cardH, 34);
  ctx.fill();
  ctx.strokeStyle = pal.hairline;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  if (dark) {
    const ra = Math.min(0.6, (0.08 + level * 0.06) * state.l4.rim * 1.6);
    ctx.save();
    roundRect(ctx, cardX + 1, cardY + 1, cardW - 2, cardH - 2, 33);
    ctx.clip();
    ctx.fillStyle = `rgba(255,255,255,${ra.toFixed(3)})`;
    ctx.fillRect(cardX, cardY, cardW, 3);
    ctx.restore();
  }
  ctx.restore();

  // Card content
  ctx.fillStyle = pal.ink;
  ctx.font = `600 28px ${fonts}`;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`${t.ui.level} ${level} · ${t.presets[preset]}`, cardX + 40, cardY + 78);
  ctx.fillStyle = pal.muted;
  ctx.font = `400 20px ${fonts}`;
  ctx.fillText(t.labs.l4.shadowNote, cardX + 40, cardY + 116);
  ctx.fillStyle = dark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.07)';
  roundRect(ctx, cardX + 40, cardY + 150, 260, 14, 7);
  ctx.fill();
  roundRect(ctx, cardX + 40, cardY + 180, 180, 14, 7);
  ctx.fill();

  // Red annotations
  ctx.strokeStyle = pal.red;
  ctx.fillStyle = pal.red;
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 8]);
  // light vector from card to a source
  const ang = (state.l1.angle * Math.PI) / 180;
  const srcX = cardX + cardW / 2 + Math.cos(ang) * 330;
  const srcY = cardY + cardH / 2 - Math.sin(ang) * 200;
  ctx.beginPath();
  ctx.moveTo(cardX + cardW / 2, cardY + cardH / 2);
  ctx.lineTo(srcX, srcY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(srcX, srcY, 16, 0, Math.PI * 2);
  ctx.fillStyle = pal.page;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = pal.red;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(srcX, srcY, 6, 0, Math.PI * 2);
  ctx.fillStyle = pal.red;
  ctx.fill();

  // Angle badge
  const angleLabel = `${t.labs.l1.lightMarker} ${Math.round(state.l1.angle)}°`;
  ctx.font = `500 18px ${mono}`;
  const aw = ctx.measureText(angleLabel).width + 24;
  const ax = Math.min(Math.max(srcX - aw / 2, 20), W - aw - 20);
  const ay = Math.max(srcY - 56, 270);
  ctx.fillStyle = pal.page;
  roundRect(ctx, ax, ay, aw, 34, 8);
  ctx.fill();
  ctx.strokeStyle = pal.red;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = pal.red;
  ctx.textBaseline = 'middle';
  ctx.fillText(angleLabel, ax + 12, ay + 18);

  // Shadow extent dimension line (right of the card)
  const extent = level === 0 ? 0 : Math.round(Math.max(...layers.map((l) => l.y + l.blur * 0.5)));
  const dimX = cardX + cardW + 54;
  const dimTop = cardY + cardH - 10;
  const dimBottom = dimTop + Math.max(28, extent * 1.4);
  ctx.strokeStyle = pal.red;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 5]);
  ctx.beginPath();
  ctx.moveTo(dimX, dimTop);
  ctx.lineTo(dimX, dimBottom);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(dimX - 10, dimTop);
  ctx.lineTo(dimX + 10, dimTop);
  ctx.moveTo(dimX - 10, dimBottom);
  ctx.lineTo(dimX + 10, dimBottom);
  ctx.stroke();
  const extText = `${t.labs.l3.extent} ${extent}px`;
  ctx.font = `500 17px ${mono}`;
  const ew = ctx.measureText(extText).width + 20;
  ctx.fillStyle = pal.page;
  roundRect(ctx, dimX + 16, (dimTop + dimBottom) / 2 - 17, ew, 32, 7);
  ctx.fill();
  ctx.strokeStyle = pal.red;
  ctx.stroke();
  ctx.fillStyle = pal.red;
  ctx.fillText(extText, dimX + 26, (dimTop + dimBottom) / 2);

  // Right-hand parameter panel
  const px = 1040;
  const py = 310;
  ctx.fillStyle = pal.subtle;
  roundRect(ctx, px, py, 470, 470, 22);
  ctx.fill();
  ctx.strokeStyle = pal.hairline;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const tintLabel = tinted
    ? formatOklchLoose({ l: 18 / 100, c: state.l5.chroma, h: state.l5.hue })
    : t.exportRoom.tintBlack;
  const rows: Array<[string, string]> = [
    [t.exportRoom.png.preset, t.presets[preset]],
    [t.exportRoom.png.level, `L${level}`],
    [t.exportRoom.png.shadow, tintLabel],
    [t.exportRoom.png.glass, `${Math.round(state.l7.blur)}px · scale ${Math.round(state.l7.refraction)}`],
    [t.exportRoom.png.tint, oklchToHex({ l: 0.18, c: tinted ? state.l5.chroma : 0, h: state.l5.hue })],
  ];

  let ry = py + 48;
  for (const [label, value] of rows) {
    ctx.fillStyle = pal.muted;
    ctx.font = `500 15px ${mono}`;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(label.toUpperCase(), px + 34, ry);
    ctx.fillStyle = pal.ink;
    ctx.font = `500 24px ${fonts}`;
    ctx.fillText(value, px + 34, ry + 30);
    ry += 72;
    ctx.strokeStyle = pal.hairline;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px + 34, ry - 20);
    ctx.lineTo(px + 436, ry - 20);
    ctx.stroke();
  }

  // Glass swatch at the bottom of the panel
  ctx.save();
  roundRect(ctx, px + 34, py + 396, 104, 52, 14);
  const gg = ctx.createLinearGradient(px + 34, py + 396, px + 138, py + 448);
  gg.addColorStop(0, '#7c5cff');
  gg.addColorStop(0.5, '#ff6ea8');
  gg.addColorStop(1, '#ffc46b');
  ctx.fillStyle = gg;
  ctx.fill();
  ctx.restore();
  ctx.save();
  roundRect(ctx, px + 34, py + 396, 104, 52, 14);
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(px + 34, py + 396, 104, 52);
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, px + 34, py + 396, 104, 52, 14);
  ctx.stroke();

  ctx.fillStyle = pal.muted;
  ctx.font = `500 15px ${mono}`;
  ctx.fillText('GLASS', px + 158, py + 418);
  ctx.fillStyle = pal.ink;
  ctx.font = `500 20px ${mono}`;
  ctx.fillText(`blur ${Math.round(state.l7.blur)}px`, px + 158, py + 444);

  // Footer
  ctx.strokeStyle = pal.hairline;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(80, H - 86);
  ctx.lineTo(W - 80, H - 86);
  ctx.stroke();

  ctx.fillStyle = pal.red;
  ctx.beginPath();
  ctx.arc(88, H - 50, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = pal.muted;
  ctx.font = `400 18px ${fonts}`;
  ctx.textBaseline = 'middle';
  ctx.fillText(t.exportRoom.png.footer, 108, H - 49);

  ctx.textAlign = 'right';
  ctx.font = `500 18px ${mono}`;
  ctx.fillText('surface-light-lab', W - 80, H - 49);
  ctx.textAlign = 'left';

  // Ensure setLineDash is reset
  ctx.setLineDash([]);
  return canvas;
}
