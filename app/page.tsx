"use client";

import { useEffect, useRef, useState } from "react";

// Komponen chat sederhana bergaya WhatsApp (tapi sedikit berbeda)
// - Responsive: sidebar daftar kontak di kiri, area chat di tengah
// - Bubble kiri = incoming, bubble kanan = outgoing
// - Input dengan tombol attach, emoji (ikon), dan tombol kirim
// - Gunakan TailwindCSS

type Message = {
  id: string;
  fromMe: boolean;
  text: string;
  time: string;
};

export default function ChatPage() {
  const [messages, setMessages] = useState<Message[]>([
    { id: "1", fromMe: false, text: "Hai, selamat datang di DadakApp!", time: "09:01" },
    { id: "2", fromMe: true, text: "Halo! Siap ngobrol nih.", time: "09:02" },
    { id: "3", fromMe: false, text: "Kalau mau share lokasi, tinggal tekan attach ya.", time: "09:03" },
  ]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    // auto scroll ke bawah setiap ada pesan baru
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  // simulasi pesan datang (contoh saja)
  useEffect(() => {
    const t = setTimeout(() => {
      setMessages((m) => [
        ...m,
        { id: String(Date.now()), fromMe: false, text: "Ini pesan otomatis untuk demo.", time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) },
      ]);
    }, 8000);
    return () => clearTimeout(t);
  }, []);

  function handleSend() {
    if (!input.trim()) return;
    const msg: Message = {
      id: String(Date.now()),
      fromMe: true,
      text: input.trim(),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setMessages((m) => [...m, msg]);
    setInput("");
    setTyping(false);

    // di sini nanti emit ke socket (contoh placeholder)
    // socket.emit("send_message", msg)
  }

  return (
    <div className="min-h-screen bg-gray-100">
      <div className="mx-auto h-screen grid grid-cols-12 gap-4 p-4">
        {/* Sidebar kontak */}
        <aside className="col-span-3 hidden flex-col rounded-2xl bg-white p-4 shadow-md md:flex">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Chats</h2>
            <button className="rounded-md bg-blue-600 px-3 py-1 text-sm text-white">New</button>
          </div>

          <div className="flex flex-col gap-3 overflow-y-auto">
            {/* contoh kontak */}
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 rounded-lg p-2 hover:bg-gray-50">
                <div className="h-12 w-12 flex-none rounded-full bg-gradient-to-br from-indigo-500 to-pink-500 p-0.5">
                  <div className="h-full w-full rounded-full bg-white/10 flex items-center justify-center text-white font-semibold">A{i + 1}</div>
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <div className="font-medium">Alvin {i + 1}</div>
                    <div className="text-xs text-gray-400">09:{10 + i}</div>
                  </div>
                  <div className="text-sm text-gray-500">{i % 2 === 0 ? "online" : "Terakhir dilihat 1 jam lalu"}</div>
                </div>
              </div>
            ))}
          </div>
        </aside>

        {/* Area chat */}
        <main className="col-span-12 rounded-2xl bg-white shadow-md md:col-span-9 md:col-start-4 flex flex-col">
          {/* Header chat */}
          <header className="flex items-center justify-between border-b p-4">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 flex-none rounded-full bg-gradient-to-br from-green-400 to-teal-500 p-0.5">
                <div className="h-full w-full rounded-full bg-white/10 flex items-center justify-center text-white font-semibold">B</div>
              </div>
              <div>
                <div className="text-sm font-semibold">BRIAN</div>
                <div className="text-xs text-gray-500">online</div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button className="rounded-full p-2 hover:bg-gray-100"><svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 10l4.553-2.276A2 2 0 0122 9.618V14a2 2 0 01-1.447 1.947L15 18M4 6h16M4 6v12a2 2 0 002 2h12" /></svg></button>
              <button className="rounded-full p-2 hover:bg-gray-100"><svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6 6 0 10-12 0v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" /></svg></button>
            </div>
          </header>

          {/* Messages area */}
          <div ref={scrollRef} className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
            {messages.map((m) => (
              <div key={m.id} className={`flex ${m.fromMe ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[70%] relative rounded-xl px-4 py-2 text-sm ${m.fromMe ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-800"}`}>
                  {/* tail bubble */}
                  <div className={`absolute ${m.fromMe ? "-right-2" : "-left-2"} top-2 h-4 w-4 rotate-45 ${m.fromMe ? "bg-blue-600" : "bg-gray-100"}`} />
                  <div>{m.text}</div>
                  <div className="mt-2 text-right text-xs opacity-60">{m.time}</div>
                </div>
              </div>
            ))}
          </div>

          {/* Typing indicator */}
          <div className="border-t p-4">
            <div className="mb-2 text-xs text-gray-500">{typing ? "BRIAN sedang mengetik..." : ""}</div>

            <div className="flex items-center gap-3">
              <button className="rounded-lg p-2 hover:bg-gray-100">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 10l4.553-2.276A2 2 0 0122 9.618V14a2 2 0 01-1.447 1.947L15 18M4 6h16M4 6v12a2 2 0 002 2h12" /></svg>
              </button>

              <input
                value={input}
                onChange={(e) => { setInput(e.target.value); setTyping(e.target.value.length > 0); }}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleSend(); } }}
                placeholder="Tulis pesan..."
                className="flex-1 rounded-full border border-gray-200 px-4 py-2 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />

              <button onClick={handleSend} className="ml-2 rounded-full bg-blue-600 px-4 py-2 text-white hover:bg-blue-700">Kirim</button>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

