import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { decrypt } from "@/lib/crypto"

export async function GET(
  req: Request,
  { params }: { params: { chatId: string } }
) {
  try {
    const { chatId } = await params
    console.log(chatId)

    // pastikan chatId valid
    if (!chatId) {
      return NextResponse.json(
        { error: "Chat ID is required" },
        { status: 400 }
      )
    }

    // ambil pesan berdasarkan chatId
    const encryptedMessage = await prisma.message.findMany({
      where: { chatId },
      orderBy: { createdAt: "asc" }, // urutkan dari yang paling lama
      include: {
        sender: {
          select: { id: true, name: true },
        },
        receiver: {
          select: { id: true, name: true },
        },
      },
    })

    console.log("Encrypted messages:", encryptedMessage)

    const decryptedMessages = encryptedMessage.map((msg) => {
      return {
        ...msg,
        content: decrypt(msg.content)
      }
    });

    return NextResponse.json(decryptedMessages);
  } catch (err: any) {
    console.error("Error fetching messages:", err)
    return NextResponse.json(
      { error: "Failed to fetch messages" },
      { status: 500 }
    )
  }
}
