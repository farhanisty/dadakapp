import { extractMessageFromPngBuffer } from "@/lib/stegano";
import fetch from "node-fetch"; // kalau pakai Node.js backend
import { NextResponse } from "next/server";

export async function POST(req: any) {
  try {
    const { imageUrl } = await req.json();
    console.log(imageUrl)
    if (!imageUrl) {
      return NextResponse.json({ error: "imageUrl wajib dikirim" }, { status: 400 });
    }

    // 1️⃣ Unduh file dari Supabase URL (public bucket)
    const res = await fetch(imageUrl);
    if (!res.ok) throw new Error(`Gagal ambil file: ${res.statusText}`);

    const buffer = Buffer.from(await res.arrayBuffer());

    // 2️⃣ Ekstrak pesan stegano dari buffer PNG
    const hiddenMessage = await extractMessageFromPngBuffer(buffer);

    // 3️⃣ Kembalikan hasilnya
    return NextResponse.json({ success: true, message: hiddenMessage });
  } catch (err: any) {
    console.error("❌ Error extract stegano:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

