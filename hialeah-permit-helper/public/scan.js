// Flamingo County Permit Helper: turn phone photos of a paper into a clean, multi-page PDF.
// Everything runs in the browser. No library, no upload until the person taps "Check now".

const MAX_SIDE = 1700;   // long side of a scanned page, in pixels: sharp enough to read, small enough to send
const JPEG_Q = 0.78;

// Decode any photo the phone gives us (JPG, PNG, HEIC where the browser can).
async function decode(file) {
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

function canvasOf(w, h) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

// Gray copy at a small size, for finding the paper and checking blur.
function smallGray(src, side = 400) {
  const sw = src.width || src.naturalWidth;
  const sh = src.height || src.naturalHeight;
  const s = Math.min(1, side / Math.max(sw, sh));
  const c = canvasOf(sw * s, sh * s);
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(src, 0, 0, c.width, c.height);
  const { data } = ctx.getImageData(0, 0, c.width, c.height);
  const g = new Uint8ClampedArray(c.width * c.height);
  for (let i = 0, j = 0; j < g.length; i += 4, j++) g[j] = (data[i] * 299 + data[i + 1] * 587 + data[i + 2] * 114) / 1000;
  return { g, w: c.width, h: c.height, scale: s };
}

// Otsu's threshold: the gray level that best splits "paper" from "background".
function otsu(g) {
  const hist = new Array(256).fill(0);
  for (const v of g) hist[v]++;
  const total = g.length;
  let sum = 0;
  for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sumB = 0, wB = 0, best = 0, th = 128;
  for (let i = 0; i < 256; i++) {
    wB += hist[i];
    if (!wB) continue;
    const wF = total - wB;
    if (!wF) break;
    sumB += i * hist[i];
    const mB = sumB / wB, mF = (sum - sumB) / wF;
    const between = wB * wF * (mB - mF) ** 2;
    if (between > best) { best = between; th = i; }
  }
  return th;
}

// Find the bright sheet of paper in the photo. Returns a box in small-image pixels, or null
// when the photo is already just the paper (or we can't tell): then we keep the whole photo.
function findPaper({ g, w, h }) {
  const th = otsu(g);
  // Rows and columns that are mostly bright.
  const rowBright = new Array(h).fill(0), colBright = new Array(w).fill(0);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (g[y * w + x] > th) { rowBright[y]++; colBright[x]++; }
  const rowOk = (y) => rowBright[y] > w * 0.25;
  const colOk = (x) => colBright[x] > h * 0.25;
  let top = 0; while (top < h && !rowOk(top)) top++;
  let bot = h - 1; while (bot > top && !rowOk(bot)) bot--;
  let left = 0; while (left < w && !colOk(left)) left++;
  let right = w - 1; while (right > left && !colOk(right)) right--;
  const bw = right - left + 1, bh = bot - top + 1;
  const area = (bw * bh) / (w * h);
  // Only crop when there's a clear border of background and the sheet is a sensible size.
  if (area < 0.25 || area > 0.93 || bw < w * 0.4 || bh < h * 0.4) return null;
  const pad = Math.round(Math.min(w, h) * 0.01);
  return { x: Math.max(0, left - pad), y: Math.max(0, top - pad), w: Math.min(w, bw + 2 * pad), h: Math.min(h, bh + 2 * pad) };
}

// How sharp the photo is: variance of a simple edge filter. Low means blurry.
function sharpness({ g, w, h }) {
  let n = 0, mean = 0, m2 = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const v = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - w] - g[i + w];
      n++;
      const d = v - mean;
      mean += d / n;
      m2 += d * (v - mean);
    }
  }
  return n ? m2 / n : 0;
}

// Make the page look scanned: gray, white paper, dark ink.
function enhance(ctx, w, h) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const hist = new Array(256).fill(0);
  const gray = new Uint8ClampedArray(w * h);
  for (let i = 0, j = 0; j < gray.length; i += 4, j++) {
    const v = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000;
    gray[j] = v;
    hist[v | 0]++;
  }
  // Stretch so the darkest 2% is black and the brightest 10% (the paper) is white.
  const pick = (p) => { let c = 0; const target = gray.length * p; for (let i = 0; i < 256; i++) { c += hist[i]; if (c >= target) return i; } return 255; };
  const lo = pick(0.02), hi = Math.max(lo + 30, pick(0.9));
  const k = 255 / (hi - lo);
  for (let i = 0, j = 0; j < gray.length; i += 4, j++) {
    const v = Math.max(0, Math.min(255, (gray[j] - lo) * k));
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  ctx.putImageData(img, 0, 0);
}

async function toJpeg(canvas) {
  const blob = await new Promise((res) => canvas.toBlob(res, "image/jpeg", JPEG_Q));
  if (!blob) throw new Error("toBlob failed");
  return new Uint8Array(await blob.arrayBuffer());
}

// One photo in, one clean page out.
// Returns { jpg: Uint8Array, w, h, url (for the thumbnail), blurry, cropped }.
export async function scanPhoto(file, { crop = true } = {}) {
  const img = await decode(file);
  const sw = img.width || img.naturalWidth;
  const sh = img.height || img.naturalHeight;
  const small = smallGray(img);
  const blurry = sharpness(small) < 60;
  const box = crop ? findPaper(small) : null;
  const sx = box ? box.x / small.scale : 0, sy = box ? box.y / small.scale : 0;
  const cw = box ? box.w / small.scale : sw, ch = box ? box.h / small.scale : sh;
  const s = Math.min(1, MAX_SIDE / Math.max(cw, ch));
  const c = canvasOf(cw * s, ch * s);
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, sx, sy, cw, ch, 0, 0, c.width, c.height);
  enhance(ctx, c.width, c.height);
  const jpg = await toJpeg(c);
  return { jpg, w: c.width, h: c.height, url: c.toDataURL("image/jpeg", 0.5), blurry, cropped: Boolean(box) };
}

// Turn a page a quarter turn to the right.
export async function rotatePage(page) {
  const img = await decode(new Blob([page.jpg], { type: "image/jpeg" }));
  const c = canvasOf(page.h, page.w);
  const ctx = c.getContext("2d");
  ctx.translate(c.width, 0);
  ctx.rotate(Math.PI / 2);
  ctx.drawImage(img, 0, 0);
  const jpg = await toJpeg(c);
  return { ...page, jpg, w: c.width, h: c.height, url: c.toDataURL("image/jpeg", 0.5) };
}

// A plain PDF with one JPEG per page, each page sized to fit a US Letter sheet.
export function pagesToPdf(pages) {
  const enc = new TextEncoder();
  const parts = [];
  const offsets = [];
  let len = 0;
  const push = (x) => { const b = typeof x === "string" ? enc.encode(x) : x; parts.push(b); len += b.length; };
  const obj = (n, body) => { offsets[n] = len; push(`${n} 0 obj\n`); for (const b of [].concat(body)) push(b); push("\nendobj\n"); };

  push("%PDF-1.4\n%\xC2\xB5\xC2\xB6\n");
  const n = pages.length;
  // Objects: 1 catalog, 2 pages, then for each page: page, image, content.
  const kids = pages.map((_, i) => `${3 + i * 3} 0 R`).join(" ");
  obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
  obj(2, `<< /Type /Pages /Kids [${kids}] /Count ${n} >>`);
  pages.forEach((p, i) => {
    const pageN = 3 + i * 3, imgN = pageN + 1, cN = pageN + 2;
    const portrait = p.h >= p.w;
    const PW = portrait ? 612 : 792, PH = portrait ? 792 : 612; // points
    const s = Math.min(PW / p.w, PH / p.h);
    const dw = (p.w * s).toFixed(2), dh = (p.h * s).toFixed(2);
    const dx = ((PW - p.w * s) / 2).toFixed(2), dy = ((PH - p.h * s) / 2).toFixed(2);
    const content = `q ${dw} 0 0 ${dh} ${dx} ${dy} cm /Im0 Do Q`;
    obj(pageN, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /XObject << /Im0 ${imgN} 0 R >> >> /Contents ${cN} 0 R >>`);
    obj(imgN, [`<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpg.length} >>\nstream\n`, p.jpg, "\nendstream"]);
    obj(cN, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  });
  const total = 3 + n * 3;
  const xref = len;
  let x = `xref\n0 ${total}\n0000000000 65535 f \n`;
  for (let i = 1; i < total; i++) x += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  push(x);
  push(`trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, { type: "application/pdf" });
}
