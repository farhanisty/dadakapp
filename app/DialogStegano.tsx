import * as Dialog from "@radix-ui/react-dialog";
import { useRef, useState } from "react";
import { Upload, Loader2 } from "lucide-react";

export const DialogStegano = ({ sendMessage }: any) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false); // 🔹 kontrol manual dialog

  const handleClick = () => fileInputRef.current?.click();

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;

    if (!selected.type.startsWith("image/")) {
      alert("Hanya file gambar yang diizinkan!");
      return;
    }

    setFile(selected);
    const reader = new FileReader();
    reader.onload = () => setPreview(reader.result as string);
    reader.readAsDataURL(selected);
  };

  const handleUpload = async () => {
    if (!file || !message.trim()) {
      alert("Gambar dan pesan wajib diisi!");
      return;
    }

    setLoading(true);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("message", message);

      const res = await fetch("/api/file/stegano", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) throw new Error("Gagal mengirim pesan steganografi");

      const data = await res.json();

      sendMessage(data.message.content, "IMAGE");

      // reset
      setFile(null);
      setPreview(null);
      setMessage("");

      // ✅ baru tutup dialog di sini
      setOpen(false);
    } catch (err) {
      console.error(err);
      alert("Terjadi kesalahan saat mengirim");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button className="inline-flex h-[35px] items-center justify-center rounded bg-indigo-500 px-[15px] font-medium text-white hover:bg-indigo-600 transition">
          Kirim Stegano
        </button>
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-[rgba(0,0,0,.4)] data-[state=open]:animate-overlayShow" />
        <Dialog.Content className="fixed left-1/2 top-1/2 max-h-[85vh] w-[90vw] max-w-[500px] -translate-x-1/2 -translate-y-1/2 rounded-xl bg-white text-black p-[25px] shadow-lg focus:outline-none data-[state=open]:animate-contentShow">
          <Dialog.Title className="mb-5 text-lg font-semibold text-gray-800">
            Kirim Pesan Steganografi
          </Dialog.Title>

          <div className="flex flex-col items-center gap-4">
            {/* Tombol Upload */}
            <button
              onClick={handleClick}
              className="flex flex-col items-center justify-center w-44 h-44 rounded-2xl border-2 border-dashed border-gray-400 hover:border-indigo-500 hover:bg-indigo-50 transition cursor-pointer"
            >
              {preview ? (
                <img
                  src={preview}
                  alt="Preview"
                  className="object-cover w-full h-full rounded-xl"
                />
              ) : (
                <>
                  <Upload size={40} className="text-gray-500" />
                  <span className="text-sm text-gray-600 mt-2">Pilih Gambar</span>
                </>
              )}
            </button>

            <input
              type="file"
              accept="image/*"
              ref={fileInputRef}
              onChange={handleChange}
              className="hidden"
            />

            {/* Input pesan */}
            <input
              type="text"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Tulis pesan tersembunyi..."
              className="w-full px-3 py-2 rounded-md border border-gray-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none"
            />
          </div>

          {/* Tombol Kirim */}
          <div className="mt-6 flex justify-end">
            <button
              onClick={handleUpload}
              disabled={loading}
              className="flex items-center justify-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 transition disabled:opacity-70"
            >
              {loading && <Loader2 className="animate-spin" size={18} />}
              Kirim
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
