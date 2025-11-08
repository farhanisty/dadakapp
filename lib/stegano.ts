import { PNG } from "pngjs";

/** Range tabel PVD: [lower, upper] */
const RANGES: Array<[number, number]> = [
  [0, 7],    // kapasitas 1 bit
  [8, 15],   // 2 bits
  [16, 31],  // 3 bits
  [32, 63],  // 4 bits
  [64, 127], // 5 bits
  [128, 255] // 6 bits
];

/** Mengembalikan kapasitas bit yang bisa disimpan dari perbedaan nilai */
function capacityForDiff(d: number): number {
  for (let i = 0; i < RANGES.length; i++) {
    const [l, u] = RANGES[i];
    if (d >= l && d <= u) return i + 1;
  }
  return 1;
}

/** Ubah angka ke array bit */
function numberToBitArray(value: number, bits: number): number[] {
  const out: number[] = [];
  for (let i = bits - 1; i >= 0; i--) {
    out.push((value >> i) & 1);
  }
  return out;
}

/** Ubah string jadi array bit */
function messageToBitArray(msg: string): number[] {
  const encoder = new TextEncoder();
  const bytes = encoder.encode(msg);
  const bits: number[] = [];
  for (const b of bytes) {
    for (let i = 7; i >= 0; i--) {
      bits.push((b >> i) & 1);
    }
  }
  return bits;
}

/** Menyisipkan bit ke dalam sepasang pixel */
function embedInPair(
  p1: number,
  p2: number,
  bits: number[],
  bitPos: number
): { out: [number, number]; usedBits: number } {
  const d = Math.abs(p1 - p2);
  const cap = capacityForDiff(d);

  // Ambil `cap` bit dari posisi bitPos
  let value = 0;
  for (let i = 0; i < cap; i++) {
    value = (value << 1) | (bits[bitPos + i] ?? 0);
  }

  // Cari range
  let rangeIndex = 0;
  for (let i = 0; i < RANGES.length; i++) {
    const [l, u] = RANGES[i];
    if (d >= l && d <= u) {
      rangeIndex = i;
      break;
    }
  }

  const [rl, ru] = RANGES[rangeIndex];
  const width = ru - rl + 1;

  // Konversi value ke difference baru
  const maxVal = Math.pow(2, cap);
  const newDiff = rl + Math.floor((value * width) / maxVal);

  const sign = p1 >= p2 ? 1 : -1;
  const avg = Math.floor((p1 + p2) / 2);

  let newP1 = avg + Math.ceil((sign * newDiff) / 2);
  let newP2 = avg - Math.floor((sign * newDiff) / 2);

  // Clamp 0–255
  newP1 = Math.max(0, Math.min(255, newP1));
  newP2 = Math.max(0, Math.min(255, newP2));

  return { out: [newP1, newP2], usedBits: cap };
}

/**
 * 🧩 Embed pesan teks ke dalam gambar PNG
 */
export async function embedMessageInPngBuffer(
  pngBuffer: Buffer,
  message: string
): Promise<Buffer> {
  const png = PNG.sync.read(pngBuffer);
  const { width, height, data } = png;

  const encoder = new TextEncoder();
  const msgBytes = encoder.encode(message);
  const msgLen = msgBytes.length;

  // 4 byte panjang pesan
  const lenBuf = new Uint8Array(4);
  lenBuf[0] = (msgLen >> 24) & 0xff;
  lenBuf[1] = (msgLen >> 16) & 0xff;
  lenBuf[2] = (msgLen >> 8) & 0xff;
  lenBuf[3] = msgLen & 0xff;

  const combined = new Uint8Array(4 + msgBytes.length);
  combined.set(lenBuf, 0);
  combined.set(msgBytes, 4);

  // ubah ke bit
  const bits: number[] = [];
  for (const b of combined) {
    for (let i = 7; i >= 0; i--) bits.push((b >> i) & 1);
  }

  let bitPos = 0;
  const totalBits = bits.length;
  const pixelCount = width * height;

  // sisipkan ke blue channel
  for (let pi = 0; pi < pixelCount - 1 && bitPos < totalBits; pi += 2) {
    const idx1 = pi * 4;
    const idx2 = (pi + 1) * 4;

    const b1 = data[idx1 + 2];
    const b2 = data[idx2 + 2];

    const { out, usedBits } = embedInPair(b1, b2, bits, bitPos);
    data[idx1 + 2] = out[0];
    data[idx2 + 2] = out[1];
    bitPos += usedBits;
  }

  if (bitPos < totalBits) {
    throw new Error("Gambar terlalu kecil untuk menyimpan pesan ini.");
  }

  return PNG.sync.write(png);
}

/**
 * 📤 Extract pesan tersembunyi dari gambar PNG
 */
export async function extractMessageFromPngBuffer(pngBuffer: Buffer): Promise<string> {
  const png = PNG.sync.read(pngBuffer);
  const { width, height, data } = png;
  const pixelCount = width * height;
  const bits: number[] = [];

  function extractFromPair(p1: number, p2: number): number[] {
    const d = Math.abs(p1 - p2);
    const cap = capacityForDiff(d);
    let rangeIndex = 0;
    for (let i = 0; i < RANGES.length; i++) {
      const [l, u] = RANGES[i];
      if (d >= l && d <= u) {
        rangeIndex = i;
        break;
      }
    }
    const [rl, ru] = RANGES[rangeIndex];
    const width = ru - rl + 1;
    const offset = d - rl;
    const maxVal = Math.pow(2, cap);
    const value = Math.round((offset * maxVal) / width);
    return numberToBitArray(value, cap);
  }

  for (let pi = 0; pi < pixelCount - 1; pi += 2) {
    const idx1 = pi * 4;
    const idx2 = (pi + 1) * 4;
    const b1 = data[idx1 + 2];
    const b2 = data[idx2 + 2];
    bits.push(...extractFromPair(b1, b2));
  }

  // ubah bit ke byte
  const bytes: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j++) {
      byte = (byte << 1) | (bits[i + j] ?? 0);
    }
    bytes.push(byte);
  }

  if (bytes.length < 4) throw new Error("Data tidak valid.");

  const msgLen =
    (bytes[0] << 24) |
    (bytes[1] << 16) |
    (bytes[2] << 8) |
    bytes[3];

  const msgBytes = bytes.slice(4, 4 + msgLen);
  const decoder = new TextDecoder();
  return decoder.decode(new Uint8Array(msgBytes));
}

