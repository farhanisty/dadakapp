"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useRef, useState } from "react";
import { Upload, Loader2, File as FileIcon } from "lucide-react";

export const DialogFile = ({ sendMessage }: { sendMessage: (content: string, type: string) => void }) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  const handleClick = () => fileInputRef.current?.click();

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;
    setFile(selected);
  };

  const handleUpload = async () => {
    if (!file) {
      alert("Pilih file terlebih dahulu!");
      return;
    }

    setLoading(true);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/file/encrypt", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) throw new Error("Gagal mengenkripsi file");

      const data = await res.json();

      if (!data.success) throw new Error(data.error || "Encrypt gagal");

      // Kirim pesan FILE ke chat (gunakan public URL hasil upload)
      sendMessage(data.url, "FILE");

      // reset
      setFile(null);
      setOpen(false);
    } catch (err) {
      console.error(err);
      alert("Terjadi kesalahan saat upload file terenkripsi");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button className="inline-flex h-[35px] items-center justify-center rounded bg-emerald-500 px-[15px] font-medium text-white hover:bg-emerald-600 transition">
          Kirim File
        </button>
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-[rgba(0,0,0,.4)] data-[state=open]:animate-overlayShow" />
        <Dialog.Content className="fixed left-1/2 top-1/2 max-h-[85vh] w-[90vw] max-w-[500px] -translate-x-1/2 -translate-y-1/2 rounded-xl bg-white text-black p-[25px] shadow-lg focus:outline-none data-[state=open]:animate-contentShow">
          <Dialog.Title className="mb-5 text-lg font-semibold text-gray-800">
            Kirim File Terenkripsi (ChaCha20)
          </Dialog.Title>

          <div className="flex flex-col items-center gap-4">
            <button
              onClick={handleClick}
              className="flex flex-col items-center justify-center w-44 h-44 rounded-2xl border-2 border-dashed border-gray-400 hover:border-emerald-500 hover:bg-emerald-50 transition cursor-pointer"
            >
              {file ? (
                <>
                  <FileIcon size={40} className="text-emerald-600" />
                  <span className="text-sm text-gray-700 mt-2">{file.name}</span>
                </>
              ) : (
                <>
                  <Upload size={40} className="text-gray-500" />
                  <span className="text-sm text-gray-600 mt-2">Pilih File</span>
                </>
              )}
            </button>

            <input
              type="file"
              ref={fileInputRef}
              onChange={handleChange}
              className="hidden"
            />
          </div>

          <div className="mt-6 flex justify-end">
            <button
              onClick={handleUpload}
              disabled={loading}
              className="flex items-center justify-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-md hover:bg-emerald-700 transition disabled:opacity-70"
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
