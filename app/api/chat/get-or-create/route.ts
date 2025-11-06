import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server"

export async function POST(req: Request) {
  try {
    const { userA, userB } = await req.json()

    if (!userA || !userB) {
      return NextResponse.json(
        { error: "userA dan userB wajib diisi" },
        { status: 400 }
      )
    }

    console.log(prisma);

    // cek apakah sudah ada chat antara userA dan userB
    const existingChat = await prisma.chat.findFirst({
      where: {
        isGroup: false,
        participants: {
          every: {
            userId: { in: [userA, userB] },
          },
        },
      },
      include: { participants: true },
    })

    if (existingChat) {
      return NextResponse.json({ chatId: existingChat.id })
    }

    // kalau belum ada, buat baru
    const newChat = await prisma.chat.create({
      data: {
        isGroup: false,
        participants: {
          create: [
            { userId: userA },
            { userId: userB },
          ],
        },
      },
    })

    return NextResponse.json({ chatId: newChat.id })
  } catch (err) {
    console.error(err)
    return NextResponse.json({ error: "Terjadi kesalahan server" }, { status: 500 })
  }
}
