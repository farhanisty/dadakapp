import { PNG } from "pngjs";
// --- PVD helper functions ---

// range table for PVD (example). Each entry [lower, upper] -> number of bits capacity
// Using ranges similar to typical PVD examples
const RANGES: Array<[number, number]> = [
  [0, 7],    // capacity 1 bit
  [8, 15],   // 2 bits
  [16, 31],  // 3 bits
  [32, 63],  // 4 bits
  [64, 127], // 5 bits
  [128, 255] // 6 bits
];

function capacityForDiff(d: number): number {
  for (let i = 0; i < RANGES.length; i++) {
    const [l, u] = RANGES[i];
    if (d >= l && d <= u) return i + 1; // 1..6 bits
  }
  return 1;
}

function bitsNeededForMessage(msg: Uint8Array) {
  return msg.length * 8;
}

function messageToBitArray(msg: string): number[] {
  const encoder = new TextEncoder();
  const bytes = encoder.encode(msg);
  const bits: number[] = [];
  for (let b of bytes) {
    for (let i = 7; i >= 0; i--) {
      bits.push((b >> i) & 1);
    }
  }
  return bits;
}

function bitArrayToNumber(bits: number[], start: number, length: number): number {
  let v = 0;
  for (let i = 0; i < length; i++) {
    v = (v << 1) | (bits[start + i] ?? 0);
  }
  return v;
}

/**
 * Embed bits into a pair (p1, p2) using PVD scheme.
 * Returns new [p1', p2'].
 */
function embedInPair(p1: number, p2: number, bits: number[], bitPos: number): { out: [number, number]; usedBits: number } {
  const d = Math.abs(p1 - p2);
  const cap = capacityForDiff(d); // how many bits can we store in this pair
  // collect bits (cap bits)
  let value = 0;
  for (let i = 0; i < cap; i++) {
    value = (value << 1) | (bits[bitPos + i] ?? 0);
  }
  // compute new difference target:
  // choose range index for d
  let rangeIndex = 0;
  for (let i = 0; i < RANGES.length; i++) {
    const [l, u] = RANGES[i];
    if (d >= l && d <= u) { rangeIndex = i; break; }
  }
  const [rl, ru] = RANGES[rangeIndex];
  const width = ru - rl + 1;

  // map value (0..2^cap-1) into new difference
  const maxVal = Math.pow(2, cap);
  const newDiff = rl + Math.floor((value * width) / maxVal);

  // now adjust p1 and p2 to have absolute difference = newDiff, keeping average as similar as possible
  // maintain sign of (p1 - p2)
  const sign = p1 >= p2 ? 1 : -1;
  const avg = Math.floor((p1 + p2) / 2);

  // compute candidate pair:
  let newP1 = avg + Math.ceil((sign * newDiff) / 2);
  let newP2 = avg - Math.floor((sign * newDiff) / 2);

  // clamp 0..255
  newP1 = Math.max(0, Math.min(255, newP1));
  newP2 = Math.max(0, Math.min(255, newP2));

  // if clash (difference not equal), try small adjustments
  if (Math.abs(newP1 - newP2) !== newDiff) {
    // attempt simple tweak
    if (newP1 + 1 <= 255) newP1++;
    else if (newP2 - 1 >= 0) newP2--;
    // final clamp
    newP1 = Math.max(0, Math.min(255, newP1));
    newP2 = Math.max(0, Math.min(255, newP2));
  }

  return { out: [newP1, newP2], usedBits: cap };
}

/**
 * Perform embedding on PNG pixel data (RGBA) using PVD on blue channel pairs.
 * Returns new PNG buffer (PNG encoded).
 */
export async function embedMessageInPngBuffer(pngBuffer: Buffer, message: string): Promise<Buffer> {
  // parse PNG
  const png = PNG.sync.read(pngBuffer);
  const { width, height, data } = png; // data is Uint8Array with RGBA sequence

  // prepare message bits and add terminator sentinel (we'll append length prefix)
  const encoder = new TextEncoder();
  const msgBytes = encoder.encode(message);

  // Prepend message length (32-bit) to allow extraction: 4 bytes length + message
  const lenBuf = new Uint8Array(4);
  const msgLen = msgBytes.length;
  lenBuf[0] = (msgLen >> 24) & 0xff;
  lenBuf[1] = (msgLen >> 16) & 0xff;
  lenBuf[2] = (msgLen >> 8) & 0xff;
  lenBuf[3] = msgLen & 0xff;

  const combined = new Uint8Array(4 + msgBytes.length);
  combined.set(lenBuf, 0);
  combined.set(msgBytes, 4);

  const bits = [];
  for (let b of combined) {
    for (let i = 7; i >= 0; i--) bits.push((b >> i) & 1);
  }

  let bitPos = 0;
  const totalBits = bits.length;

  // iterate over pixels in row-major, consider blue channel of pixel pair (i, i+1)
  // data layout: [r,g,b,a, r,g,b,a, ...]
  const pixelCount = width * height;
  for (let pi = 0; pi < pixelCount - 1 && bitPos < totalBits; pi += 2) {
    const idx1 = pi * 4;
    const idx2 = (pi + 1) * 4;

    const b1 = data[idx1 + 2];
    const b2 = data[idx2 + 2];

    const embedResult = embedInPair(b1, b2, bits, bitPos);
    const [nb1, nb2] = embedResult.out;
    const used = embedResult.usedBits;

    data[idx1 + 2] = nb1;
    data[idx2 + 2] = nb2;

    bitPos += used;
  }

  if (bitPos < totalBits) {
    throw new Error("Image too small to hide message with current PVD scheme");
  }

  // encode PNG back to buffer
  const outBuffer = PNG.sync.write(png);
  return outBuffer;
}
