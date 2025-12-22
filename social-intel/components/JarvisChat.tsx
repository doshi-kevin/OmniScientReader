"use client";

import { useState, useRef, useEffect } from "react";
import { Send, Loader2, X, Upload, Mic, Image as ImageIcon, Video, FileText, StopCircle } from "lucide-react";

interface JarvisMessage {
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
  media?: {
    type: "image" | "video" | "audio" | "document";
    url: string;
    name: string;
  };
}

interface JarvisChatProps {
  isOpen: boolean;
  onClose: () => void;
  initialQuery?: string;
}

export default function JarvisChat({ isOpen, onClose, initialQuery }: JarvisChatProps) {
  const [messages, setMessages] = useState<JarvisMessage[]>([]);
  const [input, setInput] = useState(initialQuery || "");
  const [loading, setLoading] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null);
  const [audioChunks, setAudioChunks] = useState<Blob[]>([]);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Send initial query if provided
  useEffect(() => {
    if (initialQuery && messages.length === 0) {
      handleSendMessage(initialQuery);
    }
  }, [initialQuery]);

  const handleSendMessage = async (queryText?: string) => {
    const query = queryText || input.trim();
    if (!query && !uploadedFile) return;

    const userMessage: JarvisMessage = {
      role: "user",
      content: query,
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInput("");
    setLoading(true);

    try {
      // If there's a file, upload it to Supermemory first for context
      let fileContext = "";
      if (uploadedFile) {
        fileContext = await uploadFileToSupermemory(uploadedFile);
      }

      // Build conversation history for context
      const conversationContext = messages
        .slice(-4) // Last 4 messages for context
        .map(m => `${m.role === "user" ? "User" : "Jarvis"}: ${m.content}`)
        .join("\n");

      const fullQuery = fileContext
        ? `${query}\n\nContext from uploaded file: ${fileContext}`
        : conversationContext
        ? `Previous conversation:\n${conversationContext}\n\nCurrent query: ${query}`
        : query;

      const response = await fetch("/api/jarvis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: fullQuery }),
      });

      const data = await response.json();

      if (data.success) {
        const assistantMessage: JarvisMessage = {
          role: "assistant",
          content: data.result,
          timestamp: new Date(),
        };
        setMessages(prev => [...prev, assistantMessage]);
      } else {
        throw new Error(data.error || "Failed to get response");
      }
    } catch (error) {
      console.error("[Jarvis Chat] Error:", error);
      const errorMessage: JarvisMessage = {
        role: "assistant",
        content: `Sorry, I encountered an error: ${error instanceof Error ? error.message : "Unknown error"}`,
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setLoading(false);
      setUploadedFile(null);
    }
  };

  const uploadFileToSupermemory = async (file: File): Promise<string> => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("userId", "jarvis_user");
    formData.append("chatId", "jarvis_chat");

    const response = await fetch("/api/supermemory/upload", {
      method: "POST",
      body: formData,
    });

    if (!response.ok) {
      throw new Error("Failed to upload file to Supermemory");
    }

    const data = await response.json();
    return data.success ? `File uploaded and being processed for context extraction.` : "Upload failed";
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setUploadedFile(file);
    }
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);

      recorder.ondataavailable = (event) => {
        setAudioChunks(prev => [...prev, event.data]);
      };

      recorder.onstop = () => {
        const audioBlob = new Blob(audioChunks, { type: "audio/webm" });
        const audioFile = new File([audioBlob], "recording.webm", { type: "audio/webm" });
        setUploadedFile(audioFile);
        setAudioChunks([]);
      };

      recorder.start();
      setMediaRecorder(recorder);
      setIsRecording(true);
    } catch (error) {
      console.error("Error starting recording:", error);
      alert("Could not access microphone. Please check permissions.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorder && isRecording) {
      mediaRecorder.stop();
      mediaRecorder.stream.getTracks().forEach(track => track.stop());
      setIsRecording(false);
      setMediaRecorder(null);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl h-[80vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200 bg-gradient-to-r from-blue-600 to-purple-600">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center">
              <span className="text-2xl">🤖</span>
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">Jarvis</h2>
              <p className="text-sm text-blue-100">AI Browser Assistant</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
          >
            <X className="w-5 h-5 text-white" />
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {messages.length === 0 && (
            <div className="text-center py-12">
              <div className="w-20 h-20 rounded-full bg-gradient-to-br from-blue-100 to-purple-100 mx-auto mb-4 flex items-center justify-center">
                <span className="text-4xl">🤖</span>
              </div>
              <h3 className="text-xl font-bold text-gray-800 mb-2">Ask Jarvis Anything</h3>
              <p className="text-gray-600 mb-6 max-w-md mx-auto">
                I can search the web, find information, compare options, and answer follow-up questions.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-w-2xl mx-auto text-left">
                <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                  <p className="text-sm text-gray-700">Find the best coffee shops in San Francisco</p>
                </div>
                <div className="p-4 bg-purple-50 rounded-lg border border-purple-200">
                  <p className="text-sm text-gray-700">Compare iPhone 15 Pro vs Samsung Galaxy S24</p>
                </div>
                <div className="p-4 bg-green-50 rounded-lg border border-green-200">
                  <p className="text-sm text-gray-700">What are the top AI news this week?</p>
                </div>
                <div className="p-4 bg-orange-50 rounded-lg border border-orange-200">
                  <p className="text-sm text-gray-700">Find hotels in NYC under $200 per night</p>
                </div>
              </div>
            </div>
          )}

          {messages.map((message, index) => (
            <div
              key={index}
              className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[80%] rounded-2xl px-5 py-3 ${
                  message.role === "user"
                    ? "bg-gradient-to-br from-blue-500 to-purple-600 text-white"
                    : "bg-gray-100 text-gray-900"
                }`}
              >
                <p className="text-sm whitespace-pre-wrap leading-relaxed">{message.content}</p>
                <p className="text-xs opacity-60 mt-2">
                  {message.timestamp.toLocaleTimeString()}
                </p>
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex justify-start">
              <div className="bg-gray-100 rounded-2xl px-5 py-3 flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                <p className="text-sm text-gray-600">Jarvis is thinking...</p>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* File Preview */}
        {uploadedFile && (
          <div className="px-6 py-3 bg-blue-50 border-t border-blue-200">
            <div className="flex items-center gap-3">
              <FileText className="w-5 h-5 text-blue-600" />
              <div className="flex-1">
                <p className="text-sm font-medium text-gray-900">{uploadedFile.name}</p>
                <p className="text-xs text-gray-600">
                  {(uploadedFile.size / 1024 / 1024).toFixed(2)} MB
                </p>
              </div>
              <button
                onClick={() => setUploadedFile(null)}
                className="text-red-600 hover:text-red-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Input Area */}
        <div className="p-6 border-t border-gray-200 bg-gray-50">
          <div className="flex items-end gap-3">
            {/* Media Buttons */}
            <div className="flex gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.txt"
                className="hidden"
                onChange={handleFileSelect}
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-10 h-10 rounded-xl bg-white border-2 border-gray-300 hover:border-blue-500 hover:bg-blue-50 flex items-center justify-center transition-colors"
                title="Upload file"
              >
                <Upload className="w-5 h-5 text-gray-600" />
              </button>

              {!isRecording ? (
                <button
                  onClick={startRecording}
                  className="w-10 h-10 rounded-xl bg-white border-2 border-gray-300 hover:border-red-500 hover:bg-red-50 flex items-center justify-center transition-colors"
                  title="Record audio"
                >
                  <Mic className="w-5 h-5 text-gray-600" />
                </button>
              ) : (
                <button
                  onClick={stopRecording}
                  className="w-10 h-10 rounded-xl bg-red-500 border-2 border-red-600 hover:bg-red-600 flex items-center justify-center transition-colors animate-pulse"
                  title="Stop recording"
                >
                  <StopCircle className="w-5 h-5 text-white" />
                </button>
              )}
            </div>

            {/* Text Input */}
            <div className="flex-1 flex gap-3">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage();
                  }
                }}
                placeholder="Ask Jarvis anything... (Shift+Enter for new line)"
                className="flex-1 px-5 py-3 border-2 border-gray-300 rounded-xl text-base text-gray-900 bg-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all resize-none"
                rows={1}
                disabled={loading}
              />
              <button
                onClick={() => handleSendMessage()}
                disabled={loading || (!input.trim() && !uploadedFile)}
                className="px-6 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl hover:from-blue-700 hover:to-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center gap-2 font-medium shadow-lg hover:shadow-xl"
              >
                <Send className="w-5 h-5" />
                Send
              </button>
            </div>
          </div>
          <p className="text-xs text-gray-500 mt-2">
            💡 Tip: Upload images, videos, or documents for context-aware answers
          </p>
        </div>
      </div>
    </div>
  );
}
