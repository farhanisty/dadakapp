// app/api/file/chacha/encrypt/route.ts
import { NextResponse } from "next/server";
import { supabase } from "@/config/supabase";
import crypto from "crypto";

const BUCKET = process.env.SUPABASE_BUCKET ?? "dadakapp-files";

const CHACHA_KEY = process.env.CHACHA_KEY;
if (!CHACHA_KEY) {
  console.warn("CHACHA_KEY not set in .env");
}

function getKeyBuffer(): Buffer {
  if (!CHACHA_KEY) throw new Error("CHACHA_KEY not configured");
  const b = Buffer.from(CHACHA_KEY, "utf8");
  if (b.length !== 32) {
    throw new Error("CHACHA_KEY must be exactly 32 bytes long");
  }
  return b;
}

export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const file = form.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ success: false, error: "file is required" }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const fileBuffer = Buffer.from(arrayBuffer);

    const key = getKeyBuffer();

    const nonce = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv("chacha20-poly1305", key, nonce, { authTagLength: 16 });

    const encrypted = Buffer.concat([cipher.update(fileBuffer), cipher.final()]);
    const tag = cipher.getAuthTag(); // 16 bytes

    const finalBuffer = Buffer.concat([nonce, tag, encrypted]);

    const filename = `${Date.now()}_${file.name}.enc`;
    const path = `encrypted/${filename}`;

    const { data, error } = await supabase.storage
      .from(BUCKET)
      .upload(path, finalBuffer, {
        contentType: "application/octet-stream",
        upsert: false,
      });

    if (error) {
      console.error("Supabase upload error:", error);
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    const { data: publicUrlData } = supabase.storage.from(BUCKET).getPublicUrl(path);

    return NextResponse.json({
      success: true,
      url: publicUrlData.publicUrl,
      path,
      fileName: file.name,
    });
  } catch (err: any) {
    console.error("Encrypt route error:", err);
    return NextResponse.json({ success: false, error: err.message || "Server error" }, { status: 500 });
  }
}
