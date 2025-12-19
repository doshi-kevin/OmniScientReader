"use client";
import { useRef } from "react";
import { Image, Video, Mic, File, X } from "lucide-react";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (file: File) => void;
}

export default function MediaPicker({ isOpen, onClose, onSelect }: Props) {
  const imageRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onSelect(file);
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="absolute bottom-20 left-4 bg-white rounded-2xl shadow-xl border p-2 flex gap-1">
      <input ref={imageRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
      <input ref={videoRef} type="file" accept="video/*" className="hidden" onChange={handleFileChange} />
      <input ref={audioRef} type="file" accept="audio/*" className="hidden" onChange={handleFileChange} />
      <input ref={fileRef} type="file" className="hidden" onChange={handleFileChange} />

      <button
        onClick={() => imageRef.current?.click()}
        className="p-3 hover:bg-blue-50 rounded-xl transition flex flex-col items-center gap-1"
      >
        <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
          <Image size={20} className="text-blue-600" />
        </div>
        <span className="text-xs text-gray-600">Photo</span>
      </button>

      <button
        onClick={() => videoRef.current?.click()}
        className="p-3 hover:bg-purple-50 rounded-xl transition flex flex-col items-center gap-1"
      >
        <div className="w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center">
          <Video size={20} className="text-purple-600" />
        </div>
        <span className="text-xs text-gray-600">Video</span>
      </button>

      <button
        onClick={() => audioRef.current?.click()}
        className="p-3 hover:bg-green-50 rounded-xl transition flex flex-col items-center gap-1"
      >
        <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
          <Mic size={20} className="text-green-600" />
        </div>
        <span className="text-xs text-gray-600">Audio</span>
      </button>

      <button
        onClick={() => fileRef.current?.click()}
        className="p-3 hover:bg-orange-50 rounded-xl transition flex flex-col items-center gap-1"
      >
        <div className="w-10 h-10 bg-orange-100 rounded-full flex items-center justify-center">
          <File size={20} className="text-orange-600" />
        </div>
        <span className="text-xs text-gray-600">File</span>
      </button>

      <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full self-start">
        <X size={16} className="text-gray-500" />
      </button>
    </div>
  );
}