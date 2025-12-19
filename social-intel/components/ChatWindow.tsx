"use client";
import { useState, useEffect, useRef } from "react";
import { Send, Paperclip, Smile, Phone, Video, MoreVertical } from "lucide-react";
import { useChatStore } from "@/stores/chatStore";
import { useSocket } from "@/hooks/useSocket";
import { Message, ChatMessage } from "@/types";
import MediaPicker from "./MediaPicker";
import MediaPreview from "./MediaPreview";
import MessageMedia from "./MessageMedia";
import SystemMessage from "./SystemMessage";
import FridayPanel from "./FridayPanel";

export default function ChatWindow() {
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [showMediaPicker, setShowMediaPicker] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const typingTimeoutRef = useRef<NodeJS.Timeout>();
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const { currentChat, currentUser, messages, addMessage, addSystemMessage, fetchMessages } = useChatStore();
  const { isConnected, typingUsers, joinChat, leaveChat, sendMessage, startTyping, stopTyping, onNewMessage } = useSocket(
    currentUser?.id || "",
    currentUser?.name || ""
  );

  const chatMessages = currentChat ? messages[currentChat.id] || [] : [];
  const currentTyping = currentChat ? typingUsers.get(currentChat.id) || [] : [];

  const [fridayOpen, setFridayOpen] = useState(false);
  const [fridayQuery, setFridayQuery] = useState<{ query?: string; cuisine?: string }>({});

  useEffect(() => {
    if (currentChat) {
      fetchMessages(currentChat.id);
      joinChat(currentChat.id);
      return () => leaveChat(currentChat.id);
    }
  }, [currentChat?.id]);

  useEffect(() => {
    return onNewMessage((msg: Message) => {
      if (currentChat && msg.chatId === currentChat.id) {
        addMessage(currentChat.id, msg);
      }
    });
  }, [currentChat?.id, onNewMessage, addMessage]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInput(e.target.value);
    if (currentChat && !isTyping) {
      setIsTyping(true);
      startTyping(currentChat.id);
    }
    clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      setIsTyping(false);
      if (currentChat) stopTyping(currentChat.id);
    }, 1000);
  };

  const uploadFile = async (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    const res = await fetch("/api/upload", { method: "POST", body: formData });
    if (!res.ok) throw new Error("Upload failed");
    return res.json();
  };

  const processWithIntelligence = async (content: string) => {
    if (!currentChat || !currentUser) return;

    try {
      setProcessing(true);
      const res = await fetch("/api/intelligence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: content,
          senderId: currentUser.id,
          senderName: currentUser.name,
          chatId: currentChat.id,
          chatType: currentChat.type,
          groupId: currentChat.groupId,
          participantIds: currentChat.participants?.map((p) => p.userId) || [],
        }),
      });

      if (res.ok) {
        const result = await res.json();
        if (result.shouldRespond && result.systemMessage) {
          addSystemMessage(currentChat.id, result.systemMessage);
        }
        // When intent is detected (in your message handling):
        if (result.intent?.intent === "FRIDAY_SEARCH" || result.intent?.intent === "RESTAURANT_SEARCH") {
          setFridayQuery({
            cuisine: result.intent.params.cuisine,
            query: result.intent.params.query,
          });
          setFridayOpen(true);
        }
      }
    } catch (err) {
      console.error("Intelligence processing failed:", err);
    } finally {
      setProcessing(false);
    }
  };

  const handleSend = async () => {
    if ((!input.trim() && !selectedFile) || !currentChat || !currentUser) return;

    let mediaData = null;
    const messageContent = input.trim();

    if (selectedFile) {
      setUploading(true);
      try {
        mediaData = await uploadFile(selectedFile);
      } catch (err) {
        console.error("Upload failed:", err);
        setUploading(false);
        return;
      }
      setUploading(false);
      setSelectedFile(null);
    }

    const newMessage: Message & { sender: any } = {
      id: `temp-${Date.now()}`,
      chatId: currentChat.id,
      senderId: currentUser.id,
      content: messageContent,
      createdAt: new Date().toISOString(),
      sender: currentUser,
      mediaType: mediaData?.mediaType,
      mediaUrl: mediaData?.url,
      fileName: mediaData?.fileName,
      fileSize: mediaData?.fileSize,
    };

    setInput("");
    setIsTyping(false);
    stopTyping(currentChat.id);
    addMessage(currentChat.id, newMessage);
    sendMessage(newMessage);

    // Save to DB
    await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chatId: currentChat.id,
        senderId: currentUser.id,
        content: messageContent,
        mediaType: mediaData?.mediaType,
        mediaUrl: mediaData?.url,
        fileName: mediaData?.fileName,
        fileSize: mediaData?.fileSize,
      }),
    });

    // Process with intelligence (async, non-blocking)
    if (messageContent) {
      processWithIntelligence(messageContent);
    }
  };

  const formatTime = (date?: string) => {
    if (!date) return "";
    return new Date(date).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  const isSystemMessage = (msg: ChatMessage): msg is { id: string; type: "system"; content: string; chatId: string; createdAt: string } => {
    return "type" in msg && msg.type === "system";
  };

  if (!currentChat) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100">
        <div className="w-24 h-24 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center mb-6">
          <Send size={40} className="text-white" />
        </div>
        <h2 className="text-2xl font-semibold text-gray-800 mb-2">Welcome to Social Intel</h2>
        <p className="text-gray-500">Select a chat or create a new one to start messaging</p>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-white relative">
      {/* Header */}
      <div className="px-6 py-4 border-b bg-white shadow-sm flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white font-semibold text-lg">
            {currentChat.name?.charAt(0).toUpperCase() || "?"}
          </div>
          <div>
            <h2 className="font-semibold text-gray-900 text-lg">{currentChat.name || "Chat"}</h2>
            <p className="text-sm text-gray-500">
              {processing ? (
                <span className="flex items-center gap-1 text-violet-600">
                  <span className="w-2 h-2 bg-violet-500 rounded-full animate-pulse" />
                  Processing...
                </span>
              ) : isConnected ? (
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 bg-green-500 rounded-full" />
                  Online
                </span>
              ) : (
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 bg-gray-400 rounded-full" />
                  Connecting...
                </span>
              )}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button className="p-2 hover:bg-gray-100 rounded-full transition">
            <Phone size={20} className="text-gray-600" />
          </button>
          <button className="p-2 hover:bg-gray-100 rounded-full transition">
            <Video size={20} className="text-gray-600" />
          </button>
          <button className="p-2 hover:bg-gray-100 rounded-full transition">
            <MoreVertical size={20} className="text-gray-600" />
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-6 bg-gradient-to-b from-slate-50 to-white">
        <div className="max-w-3xl mx-auto space-y-4">
          {chatMessages.length === 0 && (
            <div className="text-center py-12">
              <p className="text-gray-400">No messages yet. Say hello! 👋</p>
            </div>
          )}

          {chatMessages.map((msg, idx) => {
            // System message
            if (isSystemMessage(msg)) {
              return <SystemMessage key={msg.id} content={msg.content} timestamp={msg.createdAt} />;
            }

            // Regular message
            const isOwn = msg.senderId === currentUser?.id;
            const showAvatar = !isOwn && (idx === 0 || chatMessages[idx - 1]?.senderId !== msg.senderId);

            return (
              <div key={msg.id} className={`flex ${isOwn ? "justify-end" : "justify-start"}`}>
                <div className={`flex items-end gap-2 max-w-[70%] ${isOwn ? "flex-row-reverse" : ""}`}>
                  {!isOwn && (
                    <div className={`w-8 h-8 rounded-full bg-gradient-to-br from-violet-400 to-violet-600 flex items-center justify-center text-white text-sm font-medium flex-shrink-0 ${showAvatar ? "visible" : "invisible"}`}>
                      {msg.sender?.name?.charAt(0).toUpperCase() || "?"}
                    </div>
                  )}
                  <div className="space-y-1">
                    {!isOwn && showAvatar && (
                      <p className="text-xs text-gray-500 ml-1">{msg.sender?.name}</p>
                    )}

                    {msg.mediaUrl && msg.mediaType && (
                      <div className={`rounded-2xl overflow-hidden ${isOwn ? "rounded-br-md" : "rounded-bl-md"}`}>
                        <MessageMedia
                          mediaType={msg.mediaType}
                          mediaUrl={msg.mediaUrl}
                          fileName={msg.fileName || undefined}
                          fileSize={msg.fileSize || undefined}
                        />
                      </div>
                    )}

                    {msg.content && (
                      <div
                        className={`px-4 py-2.5 rounded-2xl ${
                          isOwn
                            ? "bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-br-md"
                            : "bg-white border border-gray-200 text-gray-800 rounded-bl-md shadow-sm"
                        }`}
                      >
                        <p className="text-sm leading-relaxed">{msg.content}</p>
                      </div>
                    )}

                    <p className={`text-xs text-gray-400 ${isOwn ? "text-right mr-1" : "ml-1"}`}>
                      {formatTime(msg.createdAt || msg.timestamp)}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}

          {currentTyping.length > 0 && (
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center">
                <div className="flex gap-1">
                  <span className="w-1.5 h-1.5 bg-gray-500 rounded-full animate-bounce" />
                  <span className="w-1.5 h-1.5 bg-gray-500 rounded-full animate-bounce [animation-delay:0.1s]" />
                  <span className="w-1.5 h-1.5 bg-gray-500 rounded-full animate-bounce [animation-delay:0.2s]" />
                </div>
              </div>
              <span className="text-sm text-gray-500">Someone is typing...</span>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Media Preview */}
      {selectedFile && (
        <MediaPreview file={selectedFile} uploading={uploading} onRemove={() => setSelectedFile(null)} />
      )}

      {/* Media Picker */}
      <MediaPicker
        isOpen={showMediaPicker}
        onClose={() => setShowMediaPicker(false)}
        onSelect={(file) => setSelectedFile(file)}
      />

      {/* Input */}
      <div className="p-4 border-t bg-white">
        <div className="max-w-3xl mx-auto flex items-center gap-3">
          <button
            onClick={() => setShowMediaPicker(!showMediaPicker)}
            className={`p-2.5 rounded-full transition ${showMediaPicker ? "bg-blue-100 text-blue-600" : "hover:bg-gray-100 text-gray-500"}`}
          >
            <Paperclip size={22} />
          </button>
          <div className="flex-1 flex items-center bg-gray-100 rounded-full px-5 py-3">
            <input
              type="text"
              value={input}
              onChange={handleInputChange}
              onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSend()}
              placeholder="Type a message..."
              className="flex-1 bg-transparent outline-none text-sm text-gray-800 placeholder-gray-500"
            />
            <button className="ml-2 text-gray-500 hover:text-gray-700 transition">
              <Smile size={22} />
            </button>
          </div>
          <button
            onClick={handleSend}
            disabled={(!input.trim() && !selectedFile) || uploading}
            className="p-3 bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-full disabled:opacity-50 hover:shadow-lg transition-all disabled:hover:shadow-none"
          >
            <Send size={20} />
          </button>
        </div>
      </div>

      <FridayPanel
        isOpen={fridayOpen}
        onClose={() => setFridayOpen(false)}
        cuisine={fridayQuery.cuisine}
        searchQuery={fridayQuery.query}
        userId={currentUser?.id}
        chatType={currentChat.type}
        groupId={currentChat.groupId}
        memberIds={currentChat.participants?.map((p) => p.userId) || []}
      />
    </div>
  );
}
