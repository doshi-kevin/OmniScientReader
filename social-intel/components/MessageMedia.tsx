"use client";
import { File, Download } from "lucide-react";

interface Props {
  mediaType: string;
  mediaUrl: string;
  fileName?: string;
  fileSize?: number;
}

export default function MessageMedia({ mediaType, mediaUrl, fileName, fileSize }: Props) {
  const formatSize = (bytes?: number) => {
    if (!bytes) return "";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  if (mediaType === "image") {
    return (
      <img
        src={mediaUrl}
        alt={fileName || "Image"}
        className="max-w-full rounded-lg cursor-pointer hover:opacity-90 transition"
        onClick={() => window.open(mediaUrl, "_blank")}
      />
    );
  }

  if (mediaType === "video") {
    return (
      <video
        src={mediaUrl}
        controls
        className="max-w-full rounded-lg"
        style={{ maxHeight: "300px" }}
      />
    );
  }

  if (mediaType === "audio") {
    return (
      <div className="bg-gradient-to-r from-green-50 to-emerald-50 p-3 rounded-lg">
        <audio src={mediaUrl} controls className="w-full" />
        {fileName && <p className="text-xs text-gray-500 mt-2 truncate">{fileName}</p>}
      </div>
    );
  }

  // File
  return (
    <a
      href={mediaUrl}
      download={fileName}
      className="flex items-center gap-3 bg-gray-50 p-3 rounded-lg hover:bg-gray-100 transition"
    >
      <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center flex-shrink-0">
        <File size={20} className="text-orange-600" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-gray-900 truncate">{fileName || "File"}</p>
        <p className="text-xs text-gray-500">{formatSize(fileSize)}</p>
      </div>
      <Download size={18} className="text-gray-400" />
    </a>
  );
}