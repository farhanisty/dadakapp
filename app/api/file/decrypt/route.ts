import { NextResponse } from "next/server";
import { supabase } from "@/config/supabase";
import crypto from "crypto";

const BUCKET = process.env.SUPABASE_BUCKET ?? "dadakapp-files";
const CHACHA_KEY = process.env.CHACHA_KEY;

if (!CHACHA_KEY) {
  console.warn("⚠️ CHACHA_KEY not set in .env");
}

function getKeyBuffer(): Buffer {
  if (!CHACHA_KEY) throw new Error("CHACHA_KEY not configured");
  const b = Buffer.from(CHACHA_KEY, "utf8");
  if (b.length !== 32) {
    throw new Error("CHACHA_KEY must be exactly 32 bytes long (32 chars)");
  }
  return b;
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const fileUrl = searchParams.get("fileUrl");

    if (!fileUrl) {
      return NextResponse.json({ success: false, error: "fileUrl is required" }, { status: 400 });
    }

    // Ambil nama file dari URL Supabase
    const urlParts = fileUrl.split("/");
    const path = decodeURIComponent(urlParts.slice(urlParts.indexOf(BUCKET) + 1).join("/"));
    const fileName = path.split("/").pop()?.replace(".enc", "") || "decrypted-file";

    // Ambil file terenkripsi dari Supabase
    const { data, error } = await supabase.storage.from(BUCKET).download(path);
    if (error || !data) {
      console.error("Supabase download error:", error);
      return NextResponse.json({ success: false, error: "failed to fetch encrypted file" }, { status: 500 });
    }

    const encryptedBuffer = Buffer.from(await data.arrayBuffer());
    const key = getKeyBuffer();

    // Ambil bagian nonce (12 bytes) + tag (16 bytes) + ciphertext
    const nonce = encryptedBuffer.subarray(0, 12);
    const tag = encryptedBuffer.subarray(12, 28);
    const ciphertext = encryptedBuffer.subarray(28);

    const decipher = crypto.createDecipheriv("chacha20-poly1305", key, nonce, { authTagLength: 16 });
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);

    // Kirim hasil decrypt sebagai file download
    return new NextResponse(decrypted, {
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": `attachment; filename="${encodeURIComponent(fileName)}"`,
        "Cache-Control": "no-store",
        "Content-Transfer-Encoding": "binary",
      },
    });
  } catch (err: any) {
    console.error("Decrypt route error:", err);
    return NextResponse.json({ success: false, error: err.message || "Server error" }, { status: 500 });
  }
}
