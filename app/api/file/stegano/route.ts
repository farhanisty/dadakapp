import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { supabase } from "@/config/supabase";
import { PNG } from "pngjs";
import { embedMessageInPngBuffer } from "@/lib/stegano";

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File;
    const message = (formData.get("message") as string) || "";

    if (!file) return NextResponse.json({ error: "Data tidak lengkap" }, { status: 400 });
    if (!file.type.startsWith("image/"))
      return NextResponse.json({ error: "File bukan gambar" }, { status: 400 });

    const arrayBuffer = await file.arrayBuffer();
    const inputBuffer = Buffer.from(arrayBuffer);

    // pastikan PNG
    let pngBuffer = inputBuffer;
    try {
      PNG.sync.read(inputBuffer);
    } catch {
      const sharp = (await import("sharp")).default;
      pngBuffer = await sharp(inputBuffer).png().toBuffer();
    }

    // ⬇️ embed pesan
    const stegoBuffer = await embedMessageInPngBuffer(pngBuffer, message);

    // ⬆️ upload hasil embedding, bukan file asli
    const fileName = `${randomUUID()}.png`;
    const bucket = "dadakapp-images";

    const { data, error } = await supabase.storage
      .from(bucket)
      .upload(fileName, stegoBuffer, { contentType: "image/png" });

    if (error) {
      console.error(error);
      return NextResponse.json({ error: "Gagal upload ke storage" }, { status: 500 });
    }

    // ambil public URL
    const { data: publicUrlData } = supabase.storage
      .from(bucket)
      .getPublicUrl(data.path);

    return NextResponse.json({
      success: true,
      message: {
        type: "IMAGE",
        content: publicUrlData.publicUrl,
      },
    });
  } catch (err: any) {
    console.error(err);
    return NextResponse.json({ error: err.message || "Terjadi kesalahan server" }, { status: 500 });
  }
}
