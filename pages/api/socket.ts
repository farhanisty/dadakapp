import { NextApiRequest } from "next"
import { NextApiResponseServerIO } from "@/types/next"
import { Server as IOServer } from "socket.io"
import { Server as HTTPServer } from "http"
import { prisma } from "@/lib/prisma"
import { encrypt } from "@/lib/crypto"
import { supabase } from "@/config/supabase"

// karena Next.js app router tidak support socket secara native,
// kita buat manual seperti ini:
export const config = {
  api: {
    bodyParser: false,
  },
}

export default function handler(req: NextApiRequest, res: NextApiResponseServerIO) {
  if (!res.socket.server.io) {
    console.log(supabase);
    console.log("🔌 Membuat instance Socket.IO baru...")

    const httpServer: HTTPServer = res.socket.server as any
    const io = new IOServer(httpServer, {
      path: "/api/socket",
      cors: {
        origin: "*",
      },
    })

    // simpan di server
    res.socket.server.io = io

    // handle koneksi
    io.on("connection", (socket) => {
      console.log(`✅ User ${socket.id} tersambung`)

      // join ke room berdasarkan userId
      socket.on("join", (userId: string) => {
        socket.join(userId)
        console.log(`👥 User ${userId} join room`)
      })

      // kirim pesan
      socket.on("send_message", async (data) => {
        const { senderId, receiverId, content } = data

        const encryptedContent = encrypt(content);
        console.log(`🔐 Pesan terenkripsi: ${encryptedContent}`)

        // simpan ke DB
        const message = await prisma.message.create({
          data: {
            chatId: data.chatId,
            senderId,
            receiverId,
            type: data.messageType,
            content: encryptedContent,
          },
        })

        message.content = content; // kembalikan ke pesan asli untuk dikirim ke penerima
        message.messageType = data.messageType;
        console.log(message)

        // kirim ke penerima
        io.to(receiverId).emit("receive_message", message)
      })

      socket.on("disconnect", () => {
        console.log(`❌ ${socket.id} terputus`)
      })
    })
  } else {
    console.log("⚡ Socket.IO sudah aktif")
  }

  res.end()
}


