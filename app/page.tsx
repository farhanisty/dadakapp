"use client";

import { generateShortName, randomGradient } from "@/lib/utils";
import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client"
import { isLogin } from "@/lib/auth";
import { DialogStegano } from "./DialogStegano";

type Message = {
  id: string;
  fromMe: boolean;
  text: string;
  time: string;
  messageType: string;
};

type User = {
  id: string;
  name: string;
  email: string;
}

const socket = io({
  path: "/api/socket",
})

export default function ChatPage() {
  const [currentUser, setCurrentUser] = useState<User | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [users, setUsers] = useState<User[]>([])
  const [loadingUser, setLoadingUser] = useState(true)
  const [input, setInput] = useState("")
  const [activeChatId, setActiveChatId] = useState<string | null>(null)
  const [receiver, setReceiver] = useState<User | null>(null)
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const socketRef = useRef<any>(null) // simpan socket instance

  useEffect(() => {
    const fetchCurrentUser = async () => {
      const me = await isLogin();
      console.log("ini jalan gak seih");
      console.log(me)

      if (!me) {
        window.location.href = "/auth/login"
      }

      setCurrentUser(me) // simpan di state
    }

    fetchCurrentUser()
  }, [])

  useEffect(() => {
    if (!currentUser) return

    const fetchUsers = async () => {
      try {
        const res = await fetch(`/api/user?userId=${currentUser.id}`) // backend filter
        if (!res.ok) throw new Error("Gagal mengambil data user")
        const data = await res.json()
        setUsers(data)
      } catch (err) {
        console.error(err)
      } finally {
        setLoadingUser(false)
      }
    }

    fetchUsers()
  }, [currentUser])

  useEffect(() => {
    if (!currentUser) return

    // inisialisasi socket
    import("socket.io-client").then(({ io }) => {
      fetch("/api/socket")
      socketRef.current = socket

      // join room user
      socket.emit("join", currentUser.id)

      socket.on("receive_message", (msg: any) => {
        const formatted: Message = {
          id: msg.id,
          fromMe: msg.senderId === currentUser.id,
          text: msg.content,
          messageType: msg.type,
          time: new Date(msg.createdAt).toLocaleTimeString(),
        }
        setMessages((prev) => [...prev, formatted])
      })
    })

    return () => {
      socketRef.current?.disconnect()
    }
  }, [currentUser])

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    })
  }, [messages])


  const sendMessage = (messageText: string, messageType: string = "TEXT") => {
    if (!messageText.trim()) return;
    console.log(messageType)

    const msg: Message = {
      id: String(Date.now()),
      fromMe: true,
      text: messageText,
      messageType: messageType,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    socket.emit("send_message", {
      senderId: currentUser?.id,
      receiverId: receiver?.id,
      content: messageText,
      messageType: messageType,
      chatId: activeChatId,
    })

    setMessages((m) => [...m, msg]);
    setInput("")
  }

  const getUserById = async (userId: string) => {
    const res = await fetch(`/api/user/${userId}`);

    const data = await res.json();

    return data;
  }

  const startChat = async (receiverId: string) => {
    const friend = await getUserById(receiverId);
    setReceiver(friend);

    console.log("Memulai chat dengan:", receiverId);

    const res = await fetch("/api/chat/get-or-create", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userA: currentUser?.id,
        userB: receiverId,
      }),
    })

    const data = await res.json()
    console.log("Chat ID:", data.chatId)

    // bisa simpan ke state atau navigate ke halaman chat tersebut
    setActiveChatId(data.chatId)

    const resMessages = await fetch(`/api/message/${data.chatId}`)
    const dataMessages = await resMessages.json();

    const formatted: Message[] = dataMessages.map((msg: any) => ({
      id: msg.id,
      fromMe: msg.senderId === currentUser?.id,
      text: msg.content,
      messageType: msg.type,
      time: new Date(msg.createdAt).toLocaleTimeString(),
    }))

    setMessages(formatted);

  }

  if (loadingUser) {
    return (
      <main className="fixed inset-0 bg-gray-100 flex justify-center items-center">
        <section className="flex flex-col gap-4 items-center">
          <h1 className="text-blue-600 font-bold text-5xl">DadakApp</h1>
          <h2 className="text-gray-600 font-semibold">Load Chat....</h2>
        </section>
      </main>
    )
  }

  return (
    <div className="min-h-screen bg-gray-100">
      <div className="mx-auto h-screen grid grid-cols-12 gap-4 p-4">
        {/* Sidebar kontak */}
        <aside className="col-span-3 hidden flex-col rounded-2xl bg-white p-4 shadow-md md:flex">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg text-black font-semibold">Chats</h2>
            <button className="rounded-md bg-blue-600 px-3 py-1 text-sm text-white">New</button>
          </div>

          <div className="flex flex-col gap-3 overflow-y-auto">
            {/* contoh kontak */}
            {users.map((user) => (
              <div key={user.id} className={`cursor-pointer flex items-center gap-3 rounded-lg p-2 ${user.id === receiver?.id ? 'bg-red-200' : 'hover:bg-gray-50'}`} onClick={() => { startChat(user.id) }}>
                <div className={`h-12 w-12 flex-none rounded-full bg-gradient-to-br ${randomGradient()} p-0.5`}>
                  <div className="h-full w-full rounded-full bg-white/10 flex items-center justify-center text-white font-semibold">{generateShortName(user.name)}</div>
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <div className="font-medium text-black">{user.name}</div>
                    <div className="text-xs text-gray-400">09:10</div>
                  </div>
                  <div className="text-sm text-gray-500">online</div>
                </div>
              </div>
            ))}
          </div>
        </aside>

        {/* Area chat */}
        <main className="col-span-12 rounded-2xl bg-white shadow-md md:col-span-9 md:col-start-4 flex flex-col">
          {receiver === null ? (
            <section className="flex w-full h-full justify-center items-center flex-col gap-4 items-center">
              <h1 className="text-blue-600 font-bold text-5xl">DadakApp</h1>
              <h2 className="text-gray-600 font-semibold">Kriptografi Menyenangkan</h2>
            </section>
          ) : (
            <>            < header className="flex items-center justify-between border-b p-4">
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 flex-none rounded-full bg-gradient-to-br from-green-400 to-teal-500 p-0.5">
                  <div className="h-full w-full rounded-full bg-white/10 flex items-center justify-center text-white font-semibold">{generateShortName(receiver ? receiver.name : "N")}</div>
                </div>
                <div>
                  <div className="text-sm text-black font-semibold">{receiver ? receiver.name : 'NoNe'}</div>
                  <div className="text-xs text-gray-500">online</div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <button className="rounded-full p-2 hover:bg-gray-100"><svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 10l4.553-2.276A2 2 0 0122 9.618V14a2 2 0 01-1.447 1.947L15 18M4 6h16M4 6v12a2 2 0 002 2h12" /></svg></button>
                <button className="rounded-full p-2 hover:bg-gray-100"><svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6 6 0 10-12 0v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" /></svg></button>
              </div>
            </header>

              <div ref={scrollRef} className="flex h-[80vh] flex-col gap-4 overflow-y-auto p-4">
                {messages.map((m) => {
                  console.log(m)
                  return (
                    <div key={m.id} className={`flex ${m.fromMe ? "justify-end" : "justify-start"}`}>
                      <div className={`max-w-[70%] relative rounded-xl px-4 py-2 text-sm ${m.fromMe ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-800"}`}>
                        {/* tail bubble */}
                        <div className={`absolute ${m.fromMe ? "-right-2" : "-left-2"} top-2 h-4 w-4 rotate-45 ${m.fromMe ? "bg-blue-600" : "bg-gray-100"}`} />
                        {m.messageType === "TEXT" ? (
                          <div>{m.text}</div>
                        ) : (
                          <div>
                            <img src={m.text} alt="Gambar Stegano" className="max-w-full max-h-[300px] rounded-lg" />
                            <button className="bg-gray-100 hover:bg-gray-200 rounded py-2 font-bold uppercase cursor-pointer text-gray-600 w-full">Reveal</button>
                          </div>
                        )}
                        <div className="mt-2 text-right text-xs opacity-60">{m.time}</div>
                      </div>
                    </div>
                  )
                })}
              </div>

              <div className="border-t p-4">

                <div className="flex items-center gap-3">
                  <DialogStegano currentId={currentUser.id} receiverId={receiver.id} chatId={activeChatId} sendMessage={sendMessage} />

                  <input
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); sendMessage(input); } }}
                    placeholder="Tulis pesan..."
                    className="flex-1 text-black rounded-full border border-gray-200 px-4 py-2 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />

                  <button onClick={() => sendMessage(input)} className="ml-2 cursor-pointer rounded-full bg-blue-600 px-4 py-2 text-white hover:bg-blue-700">Kirim</button>
                </div>
              </div>
            </>
          )}
        </main>
      </div>
    </div >
  );
}
