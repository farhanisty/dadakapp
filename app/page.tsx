"use client";

import { generateShortName, randomGradient } from "@/lib/utils";
import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client"
import { isLogin } from "@/lib/auth";
import { DialogStegano } from "./DialogStegano";
import { DialogFile } from "./DialogFile";

interface Message {
  id: string;
  fromMe: boolean;
  text: string;
  time: string;
  messageType: string;
};

interface SteganoMessage extends Message {
  hiddenMessage: string | null;
}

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
  const receiverRef = useRef<User | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const socketRef = useRef<any>(null)
  const [revealedMessages, setRevealedMessages] = useState<Record<string, string>>({})
  const [revealing, setRevealing] = useState<Record<string, boolean>>({})

  useEffect(() => {
    const fetchCurrentUser = async () => {
      const me = await isLogin();
      if (!me) window.location.href = "/auth/login";
      setCurrentUser(me);
    };
    fetchCurrentUser();
  }, []);

  useEffect(() => {
    if (!currentUser) return;

    const fetchUsers = async () => {
      try {
        const res = await fetch(`/api/user?userId=${currentUser.id}`);
        if (!res.ok) throw new Error("Gagal mengambil data user");
        const data = await res.json();
        setUsers(data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoadingUser(false);
      }
    };
    fetchUsers();
  }, [currentUser]);

  useEffect(() => {
    if (!currentUser) return;

    import("socket.io-client").then(({ io }) => {
      fetch("/api/socket");
      socketRef.current = socket;

      socket.emit("join", currentUser.id);

      socket.on("receive_message", (msg: any) => {
        if (receiverRef.current === null || msg.senderId !== receiverRef.current.id) return

        const formatted: Message = {
          id: msg.id,
          fromMe: msg.senderId === currentUser.id,
          text: msg.content,
          messageType: msg.type,
          time: new Date(msg.createdAt).toLocaleTimeString(),
        };
        setMessages((prev) => [...prev, formatted]);
      });
    });

    return () => {
      socketRef.current?.disconnect();
    };
  }, [currentUser]);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages]);

  const sendMessage = (messageText: string, messageType: string = "TEXT") => {
    if (!messageText.trim()) return;
    let msg: Message = {
      id: String(Date.now()),
      fromMe: true,
      text: messageText,
      messageType,
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    socket.emit("send_message", {
      senderId: currentUser?.id,
      receiverId: receiverRef.current?.id,
      content: messageText,
      messageType,
      chatId: activeChatId,
    });

    setMessages((m) => [...m, msg]);
    setInput("");
  };

  const getUserById = async (userId: string) => {
    const res = await fetch(`/api/user/${userId}`);
    return res.json();
  };

  const startChat = async (receiverId: string) => {
    const friend = await getUserById(receiverId);
    receiverRef.current = friend;

    const res = await fetch("/api/chat/get-or-create", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userA: currentUser?.id,
        userB: receiverId,
      }),
    });

    const data = await res.json();
    setActiveChatId(data.chatId);

    const resMessages = await fetch(`/api/message/${data.chatId}`);
    const dataMessages = await resMessages.json();

    const formatted: Message[] = dataMessages.map((msg: any) => ({
      id: msg.id,
      fromMe: msg.senderId === currentUser?.id,
      text: msg.content,
      messageType: msg.type,
      time: new Date(msg.createdAt).toLocaleTimeString(),
    }));

    setMessages(formatted);
  };

  const handleReveal = async (message: Message) => {
    if (revealedMessages[message.id]) return; // sudah pernah di-reveal
    setRevealing((prev) => ({ ...prev, [message.id]: true }));

    try {
      const res = await fetch("/api/file/stegano/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageUrl: message.text }),
      });
      const data = await res.json();
      if (data.success && data.message) {
        setRevealedMessages((prev) => ({
          ...prev,
          [message.id]: data.message,
        }));
      } else {
        setRevealedMessages((prev) => ({
          ...prev,
          [message.id]: "(Tidak ada pesan tersembunyi)",
        }));
      }
    } catch (e) {
      console.error(e);
    } finally {
      setRevealing((prev) => ({ ...prev, [message.id]: false }));
    }
  };

  if (loadingUser) {
    return (
      <main className="fixed inset-0 bg-gray-100 flex justify-center items-center">
        <section className="flex flex-col gap-4 items-center">
          <h1 className="text-blue-600 font-bold text-5xl">DadakApp</h1>
          <h2 className="text-gray-600 font-semibold">Load Chat....</h2>
        </section>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100">
      <div className="mx-auto h-screen grid grid-cols-12 gap-4 p-4">
        {/* Sidebar */}
        <aside className="col-span-3 hidden flex-col rounded-2xl bg-white p-4 shadow-md md:flex">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg text-black font-semibold">Chats</h2>
            <button className="rounded-md bg-blue-600 px-3 py-1 text-sm text-white">New</button>
          </div>

          <div className="flex flex-col gap-3 overflow-y-auto">
            {users.map((user) => (
              <div
                key={user.id}
                className={`cursor-pointer flex items-center gap-3 rounded-lg p-2 ${user.id === receiverRef.current?.id ? "bg-red-200" : "hover:bg-gray-50"}`}
                onClick={() => startChat(user.id)}
              >
                <div className={`h-12 w-12 flex-none rounded-full bg-gradient-to-br ${randomGradient()} p-0.5`}>
                  <div className="h-full w-full rounded-full bg-white/10 flex items-center justify-center text-white font-semibold">
                    {generateShortName(user.name)}
                  </div>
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

        {/* Chat Area */}
        <main className="col-span-12 rounded-2xl bg-white shadow-md md:col-span-9 md:col-start-4 flex flex-col">
          {receiverRef.current === null ? (
            <section className="flex w-full h-full justify-center items-center flex-col gap-4 items-center">
              <h1 className="text-blue-600 font-bold text-5xl">DadakApp</h1>
              <h2 className="text-gray-600 font-semibold">Kriptografi Menyenangkan</h2>
            </section>
          ) : (
            <>
              <header className="flex items-center justify-between border-b p-4">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 flex-none rounded-full bg-gradient-to-br from-green-400 to-teal-500 p-0.5">
                    <div className="h-full w-full rounded-full bg-white/10 flex items-center justify-center text-white font-semibold">
                      {generateShortName(receiverRef.current.name)}
                    </div>
                  </div>
                  <div>
                    <div className="text-sm text-black font-semibold">{receiverRef.current.name}</div>
                    <div className="text-xs text-gray-500">online</div>
                  </div>
                </div>
              </header>

              <div ref={scrollRef} className="flex h-[80vh] flex-col gap-4 overflow-y-auto p-4">
                {messages.map((m) => (
                  <div key={m.id} className={`flex ${m.fromMe ? "justify-end" : "justify-start"}`}>
                    <div className={`max-w-[70%] relative rounded-xl px-4 py-2 text-sm ${m.fromMe ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-800"}`}>
                      <div className={`absolute ${m.fromMe ? "-right-2" : "-left-2"} top-2 h-4 w-4 rotate-45 ${m.fromMe ? "bg-blue-600" : "bg-gray-100"}`} />
                      {m.messageType === "TEXT" && (
                        <div>{m.text}</div>
                      )}
                      {m.messageType === "IMAGE" && (
                        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden mt-2">
                          <img
                            src={m.text}
                            alt="Gambar Stegano"
                            className="max-w-full max-h-[300px] object-contain rounded-t-xl"
                          />
                          <div className="p-3 flex flex-col gap-2">
                            <button
                              onClick={() => handleReveal(m)}
                              disabled={revealing[m.id]}
                              className="bg-blue-50 hover:bg-blue-100 text-blue-600 font-semibold py-2 rounded-md transition text-sm"
                            >
                              {revealing[m.id] ? "Memproses..." : "Reveal Pesan Tersembunyi"}
                            </button>
                            {revealedMessages[m.id] && (
                              <div className="bg-gray-50 text-gray-700 p-2 rounded-md text-xs border border-gray-100 break-words">
                                {revealedMessages[m.id]}
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {m.messageType === "FILE" && (
                        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-3 flex items-center gap-4 mt-2 hover:shadow-md transition">
                          <div className="flex items-center justify-center w-12 h-12 bg-blue-100 rounded-xl">
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              className="h-7 w-7 text-blue-600"
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth="2"
                                d="M12 4v16m8-8H4"
                              />
                            </svg>
                          </div>
                          <div className="flex flex-col flex-1">
                            <span className="font-semibold text-sm text-gray-800 truncate max-w-[220px]">
                              {m.text.split("/").pop()}
                            </span>
                            <button
                              onClick={async () => {
                                try {
                                  const res = await fetch(`/api/file/decrypt?fileUrl=${encodeURIComponent(m.text)}`);
                                  if (!res.ok) throw new Error("Gagal mendownload file");

                                  const blob = await res.blob();
                                  const url = window.URL.createObjectURL(blob);
                                  const a = document.createElement("a");
                                  a.href = url;
                                  a.download = m.text.split("/").pop() || "file";
                                  document.body.appendChild(a);
                                  a.click();
                                  a.remove();
                                  window.URL.revokeObjectURL(url);
                                } catch (err) {
                                  console.error(err);
                                  alert("Gagal mendownload file");
                                }
                              }}
                              className="text-xs text-blue-600 hover:underline"
                            >
                              Download File
                            </button>
                          </div>
                        </div>
                      )}
                      <div className="mt-2 text-right text-xs opacity-60">{m.time}</div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="border-t p-4">
                <div className="flex items-center gap-3">
                  <DialogStegano currentId={currentUser.id} receiverId={receiverRef.current?.id} chatId={activeChatId} sendMessage={sendMessage} />
                  <DialogFile currentId={currentUser.id} receiverId={receiverRef.current?.id} chatId={activeChatId} sendMessage={sendMessage} />
                  <input
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") sendMessage(input); }}
                    placeholder="Tulis pesan..."
                    className="flex-1 text-black rounded-full border border-gray-200 px-4 py-2 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  <button onClick={() => sendMessage(input)} className="ml-2 cursor-pointer rounded-full bg-blue-600 px-4 py-2 text-white hover:bg-blue-700">
                    Kirim
                  </button>
                </div>
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
