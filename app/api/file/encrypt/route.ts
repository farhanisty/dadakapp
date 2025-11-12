import { NextResponse } from "next/server";
import { supabase } from "@/config/supabase";
import { randomUUID, createCipheriv, randomBytes } from "crypto";

export async function POST(req: Request) {
  try {
    // ambil data dari form
    const formData = await req.formData();
    const file = formData.get("file") as File;

    if (!file) {
      return NextResponse.json({ error: "File tidak ditemukan" }, { status: 400 });
    }

    // baca buffer file
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // 🔐 Setup ChaCha20 encryption
    // key 32 byte, nonce 12 byte
    const key = randomBytes(32);
    const nonce = randomBytes(12);

    // Buat cipher ChaCha20
    const cipher = createCipheriv("chacha20-poly1305", key, nonce, { authTagLength: 16 });

    const encrypted = Buffer.concat([cipher.update(buffer), cipher.final()]);
    const authTag = cipher.getAuthTag();

    // Gabungkan nonce + tag + ciphertext
    const encryptedFile = Buffer.concat([nonce, authTag, encrypted]);

    // upload ke supabase storage
    const fileName = `${randomUUID()}-${file.name}.enc`;
    const bucket = "dadakapp-files"; // ⚠️ ganti sesuai nama bucket kamu di Supabase

    const { data, error } = await supabase.storage
      .from(bucket)
      .upload(fileName, encryptedFile, {
        contentType: "application/octet-stream",
        upsert: false,
      });

    if (error) {
      console.error(error);
      return NextResponse.json({ error: "Gagal upload ke Supabase" }, { status: 500 });
    }

    // dapatkan URL publik
    const { data: publicUrlData } = supabase.storage.from(bucket).getPublicUrl(data.path);

    // biasanya kunci enkripsi tidak disimpan di sini
    // tapi untuk demo, kita kirimkan base64-nya agar bisa di-decrypt nanti
    return NextResponse.json({
      success: true,
      fileUrl: publicUrlData.publicUrl,
      key: key.toString("base64"),
    });
  } catch (err: any) {
    console.error("❌ Error encrypt file:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

