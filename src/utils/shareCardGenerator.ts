import type { CapturedCat } from '../types/cat';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load cat image for card export.'));
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export async function downloadCatPolaroidCard(cat: CapturedCat): Promise<void> {
  const img = await loadImage(cat.photoDataUrl);
  const width = 720;
  const height = 920;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable.');

  // Warm cream card background
  ctx.fillStyle = '#FFFBF7';
  ctx.fillRect(0, 0, width, height);

  // Inner white Polaroid frame
  drawRoundedRect(ctx, 28, 28, width - 56, height - 56, 36);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#F2E6D8';
  ctx.stroke();

  // Square cropped cat photo
  const photoSize = 600;
  const photoX = 60;
  const photoY = 60;
  ctx.save();
  drawRoundedRect(ctx, photoX, photoY, photoSize, photoSize, 26);
  ctx.clip();

  const cropEdge = Math.min(img.naturalWidth, img.naturalHeight);
  const sx = Math.round((img.naturalWidth - cropEdge) / 2);
  const sy = Math.round((img.naturalHeight - cropEdge) / 2);
  ctx.drawImage(img, sx, sy, cropEdge, cropEdge, photoX, photoY, photoSize, photoSize);
  ctx.restore();

  // Breed pill badge
  const matchText = `${cat.analysis.primaryMatch.name} · ${cat.analysis.primaryMatch.confidence}%`;
  ctx.font = '700 22px system-ui, -apple-system, sans-serif';
  const pillW = Math.min(photoSize, ctx.measureText(matchText).width + 44);
  drawRoundedRect(ctx, 60, 686, pillW, 44, 22);
  ctx.fillStyle = '#FDE8E1';
  ctx.fill();

  ctx.fillStyle = '#C95A3E';
  ctx.fillText(matchText, 82, 715);

  // Cat Nickname
  ctx.fillStyle = '#2C221E';
  ctx.font = '800 42px system-ui, -apple-system, sans-serif';
  ctx.fillText(cat.nickname.slice(0, 26), 60, 782);

  // Location & Date footer
  const dateLabel = new Date(cat.capturedAt).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
  const placePart = cat.locationLabel || cat.spotTag || 'Captured with CATscan';
  ctx.fillStyle = '#7A6860';
  ctx.font = '500 23px system-ui, -apple-system, sans-serif';
  ctx.fillText(`${placePart}  •  ${dateLabel}`, 60, 826);

  // Brand stamp
  ctx.fillStyle = '#E87A5D';
  ctx.font = '700 20px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('CATscan 🐾', width - 60, 858);

  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  const safeSlug = cat.nickname
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'kitty';
  link.href = dataUrl;
  link.download = `catscan-${safeSlug}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
