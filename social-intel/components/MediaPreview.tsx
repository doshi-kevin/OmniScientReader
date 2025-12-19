"use client";
import { X, File, Upload } from "lucide-react";

interface Props {
  file: File;
  uploading: boolean;
  onRemove: () => void;
}

export default function MediaPreview({ file, uploading, onRemove }: Props) {
  const isImage = file.type.startsWith("image/");
  const isVideo = file.type.startsWith("video/");
  const isAudio = file.type.startsWith("audio/");

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="mx-4 mb-2 p-3 bg-gray-100 rounded-xl flex items-center gap-3">
      {isImage && (
        <img src={URL.createObjectURL(file)} alt="Preview" className="w-16 h-16 object-cover rounded-lg" />
      )}
      {isVideo && (
        <video src={URL.createObjectURL(file)} className="w-16 h-16 object-cover rounded-lg" />
      )}
      {isAudio && (
        <div className="w-16 h-16 bg-green-100 rounded-lg flex items-center justify-center">
          <span className="text-2xl">🎵</span>
        </div>
      )}
      {!isImage && !isVideo && !isAudio && (
        <div className="w-16 h-16 bg-orange-100 rounded-lg flex items-center justify-center">
          <File size={24} className="text-orange-600" />
        </div>
      )}

      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-gray-900 truncate">{file.name}</p>
        <p className="text-xs text-gray-500">{formatSize(file.size)}</p>
      </div>

      {uploading ? (
        <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
      ) : (
        <button onClick={onRemove} className="p-2 hover:bg-gray-200 rounded-full">
          <X size={18} className="text-gray-500" />
        </button>
      )}
    </div>
  );
}