import type { AppDatabase } from '../types/spj';

const DB_NAME = 'e_spj_bosp_alsix_db';
const DB_VERSION = 1;
const STORE_NAME = 'app_state';
const STATE_KEY = 'primary_state';
const FALLBACK_KEY = 'e_spj_bosp_alsix_fallback_v1';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB tidak tersedia di peramban ini'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Gagal membuka IndexedDB'));
  });
  return dbPromise;
}

export async function loadDatabase(): Promise<{
  data: AppDatabase | null;
  engine: 'indexeddb' | 'localstorage';
}> {
  try {
    const db = await openDatabase();
    const data = await new Promise<AppDatabase | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(STATE_KEY);
      req.onsuccess = () => resolve((req.result as AppDatabase | undefined) || null);
      req.onerror = () => reject(req.error);
    });
    if (data && data.settings && Array.isArray(data.transactions)) {
      return { data, engine: 'indexeddb' };
    }
  } catch {
    // Fallback to localStorage below
  }

  try {
    const raw = localStorage.getItem(FALLBACK_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppDatabase;
      if (parsed && parsed.settings && Array.isArray(parsed.transactions)) {
        return { data: parsed, engine: 'localstorage' };
      }
    }
  } catch {
    // Ignore parse error
  }

  return { data: null, engine: 'indexeddb' };
}

export async function saveDatabase(
  data: AppDatabase
): Promise<{ ok: boolean; engine: 'indexeddb' | 'localstorage'; error?: string }> {
  const stamped: AppDatabase = {
    ...data,
    lastSavedAt: new Date().toISOString(),
  };

  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(stamped, STATE_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    return { ok: true, engine: 'indexeddb' };
  } catch {
    try {
      localStorage.setItem(FALLBACK_KEY, JSON.stringify(stamped));
      return { ok: true, engine: 'localstorage' };
    } catch (err) {
      return {
        ok: false,
        engine: 'localstorage',
        error:
          err instanceof Error
            ? `Penyimpanan penuh atau tidak tersedia: ${err.message}`
            : 'Gagal menyimpan data ke penyimpanan lokal.',
      };
    }
  }
}

function isNearBlack(r: number, g: number, b: number, threshold = 32): boolean {
  return r <= threshold && g <= threshold && b <= threshold;
}

/**
 * Menghapus kotak hitam di luar lingkaran pada logo yang sebelumnya tersimpan
 * sebagai JPEG (transparansi PNG/SVG berubah menjadi hitam).
 */
export async function removeLogoBlackSquare(dataUrl: string): Promise<string> {
  if (!dataUrl || !dataUrl.startsWith('data:image/jpeg')) {
    return dataUrl;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onerror = () => resolve(dataUrl);
    img.onload = () => {
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      if (w < 16 || h < 16) {
        resolve(dataUrl);
        return;
      }

      const srcCanvas = document.createElement('canvas');
      srcCanvas.width = w;
      srcCanvas.height = h;
      const sctx = srcCanvas.getContext('2d');
      if (!sctx) {
        resolve(dataUrl);
        return;
      }
      sctx.drawImage(img, 0, 0, w, h);

      let imgData: ImageData;
      try {
        imgData = sctx.getImageData(0, 0, w, h);
      } catch {
        resolve(dataUrl);
        return;
      }
      const data = imgData.data;
      const px = (x: number, y: number) => {
        const idx = (y * w + x) * 4;
        return [data[idx], data[idx + 1], data[idx + 2]];
      };

      const pad = Math.max(1, Math.min(3, Math.floor(Math.min(w, h) * 0.02)));
      const corners = [
        px(pad, pad),
        px(w - 1 - pad, pad),
        px(pad, h - 1 - pad),
        px(w - 1 - pad, h - 1 - pad),
      ];
      const allCornersBlack = corners.every(([r, g, b]) => isNearBlack(r, g, b, 34));
      if (!allCornersBlack) {
        resolve(dataUrl);
        return;
      }

      // Cari batas lingkaran konten non-hitam (mis. cincin putih YPI atau cincin emas SMPIA 6)
      let minX = w;
      let minY = h;
      let maxX = 0;
      let maxY = 0;
      let found = false;
      for (let y = 0; y < h; y += 1) {
        for (let x = 0; x < w; x += 1) {
          const idx = (y * w + x) * 4;
          if (!isNearBlack(data[idx], data[idx + 1], data[idx + 2], 30)) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
            found = true;
          }
        }
      }

      if (!found || maxX - minX < w * 0.5 || maxY - minY < h * 0.5) {
        resolve(dataUrl);
        return;
      }

      // Gunakan lingkaran terkecil yang membungkus tepat cincin luar logo agar bingkai tetap utuh
      const cx = (minX + maxX) / 2;
      const cy = (minY + maxY) / 2;
      const rx = (maxX - minX) / 2 + 1;
      const ry = (maxY - minY) / 2 + 1;
      const radius = Math.min(Math.max(rx, ry), Math.min(w, h) / 2);

      const outSize = Math.ceil(radius * 2);
      const outCanvas = document.createElement('canvas');
      outCanvas.width = outSize;
      outCanvas.height = outSize;
      const octx = outCanvas.getContext('2d');
      if (!octx) {
        resolve(dataUrl);
        return;
      }

      octx.clearRect(0, 0, outSize, outSize);
      octx.save();
      octx.beginPath();
      octx.arc(outSize / 2, outSize / 2, radius, 0, Math.PI * 2);
      octx.closePath();
      octx.clip();
      octx.drawImage(srcCanvas, outSize / 2 - cx, outSize / 2 - cy);
      octx.restore();

      resolve(outCanvas.toDataURL('image/png'));
    };
    img.src = dataUrl;
  });
}

export async function compressImageFile(
  file: File,
  options?: {
    maxWidth?: number;
    quality?: number;
    watermarkDate?: string;
    preserveAlpha?: boolean;
  }
): Promise<string> {
  const maxWidth = options?.maxWidth ?? 1024;
  const quality = options?.quality ?? 0.78;
  const preserveAlpha = Boolean(options?.preserveAlpha);

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca berkas gambar.'));
    reader.onload = () => {
      const rawDataUrl = String(reader.result);

      // Pertahankan file SVG asli agar tetap tajam & transparan
      if (preserveAlpha && file.type === 'image/svg+xml') {
        resolve(rawDataUrl);
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('Berkas bukan gambar yang valid.'));
      img.onload = async () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const targetW = Math.round(img.width * scale);
        const targetH = Math.round(img.height * scale);

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }

        ctx.clearRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);

        if (options?.watermarkDate) {
          const text = `e-SPJ BOSP ALSIX · ${options.watermarkDate}`;
          const fontSize = Math.max(12, Math.round(targetW * 0.022));
          ctx.font = `600 ${fontSize}px sans-serif`;
          const metrics = ctx.measureText(text);
          const padX = Math.round(fontSize * 0.7);
          const padY = Math.round(fontSize * 0.45);
          const boxW = metrics.width + padX * 2;
          const boxH = fontSize + padY * 2;
          const x = targetW - boxW - 14;
          const y = targetH - boxH - 14;

          ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
          ctx.beginPath();
          ctx.roundRect(x, y, boxW, boxH, 6);
          ctx.fill();

          ctx.fillStyle = '#FFFFFF';
          ctx.textBaseline = 'middle';
          ctx.fillText(text, x + padX, y + boxH / 2);
        }

        if (preserveAlpha) {
          // Jika file sumber adalah JPEG berlatar kotak hitam di luar lingkaran, bersihkan otomatis
          if (file.type === 'image/jpeg' || file.type === 'image/jpg') {
            const jpegData = canvas.toDataURL('image/jpeg', quality);
            const cleaned = await removeLogoBlackSquare(jpegData);
            resolve(cleaned);
            return;
          }
          // Ekspor PNG agar transparansi di luar lingkaran logo tetap terjaga
          resolve(canvas.toDataURL('image/png'));
          return;
        }

        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function estimateStorageKb(data: AppDatabase): number {
  try {
    return Math.round((JSON.stringify(data).length * 1.0) / 1024);
  } catch {
    return 0;
  }
}
