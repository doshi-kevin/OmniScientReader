"use client";
import { Bot, Sparkles } from "lucide-react";

interface Props {
  content: string;
  timestamp?: string;
}

export default function SystemMessage({ content, timestamp }: Props) {
  return (
    <div className="flex justify-center my-4">
      <div className="max-w-lg bg-gradient-to-r from-violet-50 to-purple-50 border border-violet-200 rounded-2xl px-5 py-4 shadow-sm">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-6 h-6 bg-gradient-to-br from-violet-500 to-purple-600 rounded-full flex items-center justify-center">
            <Sparkles size={14} className="text-white" />
          </div>
          <span className="text-sm font-medium text-violet-700">Social Intel</span>
        </div>
        <p className="text-sm text-gray-700 leading-relaxed">{content}</p>
        {timestamp && (
          <p className="text-xs text-gray-400 mt-2">
            {new Date(timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
          </p>
        )}
      </div>
    </div>
  );
}