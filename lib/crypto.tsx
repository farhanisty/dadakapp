import crypto from "crypto";

const SUPER_TEXT_KEY = process.env.SUPER_TEXT_KEY || "kriptoasik";
const ALGO = "aes-128-gcm";
// Kunci 16 byte (128 bit)
const SECRET_KEY = crypto.createHash("sha256").update(SUPER_TEXT_KEY).digest().subarray(0, 16);

export function encrypt(text: string): string {
  const iv = crypto.randomBytes(12); // IV 96 bit (disarankan untuk GCM)
  const cipher = crypto.createCipheriv(ALGO, SECRET_KEY, iv);

  let encrypted = cipher.update(text, "utf8", "base64");
  encrypted += cipher.final("base64");
  const tag = cipher.getAuthTag();

  // Gabungkan semuanya: iv|tag|ciphertext → base64
  const combined = Buffer.concat([iv, tag, Buffer.from(encrypted, "base64")]);
  return combined.toString("base64");
}

export function decrypt(data: string): string {
  const combined = Buffer.from(data, "base64");

  const iv = combined.subarray(0, 12);        // 12 byte pertama
  const tag = combined.subarray(12, 28);      // 16 byte setelah IV
  const ciphertext = combined.subarray(28);   // sisanya ciphertext

  const decipher = crypto.createDecipheriv(ALGO, SECRET_KEY, iv);
  decipher.setAuthTag(tag);

  let decrypted = decipher.update(ciphertext, undefined, "utf8");
  decrypted += decipher.final("utf8");
  return decrypted;
}
