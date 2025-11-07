import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { supabase } from "@/config/supabase";
import { PNG } from "pngjs";
import { embedMessageInPngBuffer } from "@/lib/stegano";

export async function POST(req: Request) {
  try {
    // ambil data form
    const formData = await req.formData();
    const file = formData.get("file") as File;
    const message = (formData.get("message") as string) || "";

    if (!file) {
      return NextResponse.json({ error: "Data tidak lengkap" }, { status: 400 });
    }

    // validasi mime type
    if (!file.type.startsWith("image/")) {
      return NextResponse.json({ error: "File bukan gambar" }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const inputBuffer = Buffer.from(arrayBuffer);

    // convert to PNG if not PNG — we rely on lossless PNG for stego
    // If input is PNG already -> use directly; otherwise try to convert using pngjs via a simple decode/encode.
    // pngjs cannot decode JPEG. For robust conversion from JPEG to PNG you can use 'sharp' (optional).
    // Here we'll attempt to parse as PNG; if fails, ask to send PNG (or extend with sharp).
    let pngBuffer = inputBuffer;
    try {
      PNG.sync.read(inputBuffer); // quick test if PNG parseable
    } catch (e) {
      // Not a PNG — try to convert with sharp if available
      try {
        // dynamic import sharp to avoid forcing dependency if not installed
        const sharp = (await import("sharp")).default;
        const converted = await sharp(inputBuffer).png().toBuffer();
        pngBuffer = converted;
      } catch (err) {
        return NextResponse.json({ error: "Gambar harus PNG atau server perlu sharp untuk konversi" }, { status: 400 });
      }
    }

    // 1) embed message into PNG buffer
    let stegoBuffer: Buffer;
    try {
      stegoBuffer = await embedMessageInPngBuffer(pngBuffer, message);
    } catch (err: any) {
      console.error("PVD embed error:", err);
      return NextResponse.json({ error: "Gagal menyisipkan pesan: " + err.message }, { status: 500 });
    }

    // 2) upload stegoBuffer to Supabase Storage
    const fileName = `${randomUUID()}.png`;
    const bucket = "dadakapp-images"; // sesuaikan

    // upload ke Supabase Storage
    const buffer = Buffer.from(await file.arrayBuffer());
    const { data, error } = await supabase.storage
      .from("dadakapp-images") // pastikan bucket bernama "uploads" sudah ada
      .upload(fileName, buffer, { contentType: file.type });

    if (error) {
      console.error(error);
      return NextResponse.json({ error: "Gagal upload ke storage" }, { status: 500 });
    }

    // ambil public URL
    const { data: publicUrlData } = supabase.storage
      .from(bucket)
      .getPublicUrl(data.path);

    const imageUrl = publicUrlData.publicUrl;

    return NextResponse.json({
      success: true,
      message: {
        type: "IMAGE",
        content: imageUrl, // kirim yang sudah didecrypt biar langsung dipakai frontend
      },
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Terjadi kesalahan server" }, { status: 500 });
  }
}

