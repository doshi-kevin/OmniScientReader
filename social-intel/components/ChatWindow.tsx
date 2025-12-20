"use client";

import { useState, useEffect, useRef } from "react";
import {
  Send,
  Paperclip,
  Smile,
  Mic,
  Bot,
  Sparkles,
  Loader2,
  MapPin,
  Star,
  ExternalLink,
} from "lucide-react";
import { useSocket } from "@/hooks/useSocket";
import FridayPanel from "./FridayPanel";

interface Message {
  id: string;
  content: string;
  senderId: string;
  sender: { id: string; name: string; avatar?: string };
  timestamp?: string;
  createdAt?: string;
  chatId?: string;
  metadata?: string;
}

interface ChatWindowProps {
  chatId: string;
  chatName: string;
  chatType: "dm" | "group";
  currentUserId: string;
  currentUserName: string;
  groupId?: string;
  memberIds?: string[];
}

interface FridayTask {
  id: string;
  type: string;
  status: "thinking" | "searching" | "complete" | "error";
  query: string;
}

export default function ChatWindow({
  chatId,
  chatName,
  chatType,
  currentUserId,
  currentUserName,
  groupId,
  memberIds,
}: ChatWindowProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [fridayTask, setFridayTask] = useState<FridayTask | null>(null);
  const [showFridayPanel, setShowFridayPanel] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const { sendMessage, onNewMessage, isConnected, joinChat, leaveChat } = useSocket(
    currentUserId || "",
    currentUserName || ""
  );

  // Join/leave chat room when chatId changes
  useEffect(() => {
    if (chatId && joinChat) {
      joinChat(chatId);
      return () => {
        if (leaveChat) leaveChat(chatId);
      };
    }
  }, [chatId, joinChat, leaveChat]);

  // Fetch messages when chat changes
  useEffect(() => {
    if (!chatId) {
      setMessages([]);
      return;
    }

    setLoading(true);
    fetch(`/api/messages?chatId=${chatId}`)
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setMessages(data);
        } else {
          setMessages([]);
        }
        setLoading(false);
      })
      .catch(() => {
        setMessages([]);
        setLoading(false);
      });
  }, [chatId]);

  // Listen for new messages via socket
  useEffect(() => {
    if (!onNewMessage || !chatId) return;

    const unsub = onNewMessage((msg: Message) => {
      // Only add if it's for this chat and not already in the list
      if (msg.chatId === chatId) {
        setMessages((prev) => {
          // Check if message already exists
          if (prev.find((m) => m.id === msg.id)) {
            return prev;
          }
          return [...prev, msg];
        });
      }
    });

    return unsub;
  }, [chatId, onNewMessage]);

  // Auto scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Guard for missing chat
  if (!chatId) {
    return (
      <div className="flex-1 flex items-center justify-center bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950">
        <div className="text-center">
          <Sparkles className="w-12 h-12 text-violet-500 mx-auto mb-4" />
          <p className="text-slate-400">Select a chat to start messaging</p>
        </div>
      </div>
    );
  }

  const extractCuisine = (text: string): string | null => {
    const cuisines = [
      "italian", "japanese", "chinese", "mexican", "indian", "thai",
      "korean", "vietnamese", "french", "american", "mediterranean",
      "greek", "spanish", "sushi", "pizza", "burger", "ramen",
    ];
    const lower = text.toLowerCase();
    for (const c of cuisines) {
      if (lower.includes(c)) return c.charAt(0).toUpperCase() + c.slice(1);
    }
    return null;
  };

  const addFridayMessage = (content: string, metadata?: Record<string, unknown>) => {
    const msg: Message = {
      id: `friday-${Date.now()}`,
      content,
      senderId: "friday",
      sender: { id: "friday", name: "Friday", avatar: "🤖" },
      createdAt: new Date().toISOString(),
      chatId,
      metadata: metadata ? JSON.stringify(metadata) : undefined,
    };
    setMessages((prev) => [...prev, msg]);
  };

  const handleFridaySearch = async (cuisine: string) => {
    setFridayTask({
      id: Date.now().toString(),
      type: "restaurant",
      status: "searching",
      query: cuisine,
    });

    addFridayMessage(
      `🔍 Searching for ${cuisine} restaurants in San Francisco...`,
      { type: "searching" }
    );

    try {
      const res = await fetch("/api/friday/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cuisine,
          limit: 5,
          userId: currentUserId,
          chatType,
          groupId,
          memberIds,
        }),
      });

      const data = await res.json();

      if (data.success && data.restaurants?.length > 0) {
        setFridayTask((prev) => prev ? { ...prev, status: "complete" } : null);

        const resultsMsg: Message = {
          id: `friday-results-${Date.now()}`,
          content: `Found ${data.restaurants.length} ${cuisine} restaurants`,
          senderId: "friday",
          sender: { id: "friday", name: "Friday", avatar: "🤖" },
          createdAt: new Date().toISOString(),
          chatId,
          metadata: JSON.stringify({
            type: "restaurant_results",
            restaurants: data.restaurants,
            cuisine,
          }),
        };
        setMessages((prev) => [...prev, resultsMsg]);
      } else {
        setFridayTask((prev) => prev ? { ...prev, status: "error" } : null);
        addFridayMessage(`Sorry, I couldn't find any ${cuisine} restaurants. Try another cuisine!`);
      }
    } catch (e) {
      setFridayTask((prev) => (prev ? { ...prev, status: "error" } : null));
      addFridayMessage("Something went wrong. Please try again.");
    }
  };

  const handleSend = async () => {
    if (!input.trim() || !chatId) return;

    const content = input.trim();
    setInput("");

    try {
      // Save message to database
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          content, 
          senderId: currentUserId, 
          chatId 
        }),
      });

      const savedMsg = await res.json();

      // Add to local state immediately for instant feedback
      setMessages((prev) => {
        if (prev.find((m) => m.id === savedMsg.id)) return prev;
        return [...prev, savedMsg];
      });

      // Broadcast via socket to other users
      if (sendMessage) {
        sendMessage({ ...savedMsg, chatId });
      }

      // Process with intelligence (async, don't block UI)
      fetch("/api/intelligence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: content,
          senderId: currentUserId,
          senderName: currentUserName,
          chatId,
          chatType,
          groupId,
          participantIds: memberIds,
        }),
      })
        .then((r) => r.json())
        .then((intel) => {
          if (
            intel.intent?.intent === "FRIDAY_SEARCH" ||
            intel.intent?.intent === "RESTAURANT_SEARCH"
          ) {
            const cuisine = intel.intent.params?.cuisine || extractCuisine(content);
            if (cuisine) {
              handleFridaySearch(cuisine);
            } else {
              addFridayMessage("What type of cuisine are you looking for? Try Italian, Japanese, Mexican, etc.");
            }
          } else if (intel.shouldRespond && intel.systemMessage) {
            addFridayMessage(intel.systemMessage);
          }
        })
        .catch(console.error);

    } catch (error) {
      console.error("Failed to send message:", error);
    }
  };

  const renderMessage = (msg: Message) => {
    const isOwn = msg.senderId === currentUserId;
    const isFriday = msg.senderId === "friday";
    const timestamp = msg.timestamp || msg.createdAt;
    let metadata: Record<string, unknown> = {};

    try {
      if (msg.metadata) {
        metadata = JSON.parse(msg.metadata);
      }
    } catch {
      metadata = {};
    }

    // Restaurant results
    if (isFriday && metadata.type === "restaurant_results") {
      const restaurants = (metadata.restaurants || []) as Array<{
        name: string;
        rating: number;
        reviews: number;
        priceLevel: string;
        address: string;
      }>;
      const cuisine = (metadata.cuisine || "") as string;

      return (
        <div key={msg.id} className="flex justify-start mb-4">
          <div className="flex items-start gap-3 max-w-[90%]">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center text-lg shadow-lg shadow-purple-500/20 flex-shrink-0">
              🤖
            </div>
            <div className="flex-1">
              <div className="bg-gradient-to-br from-slate-800 to-slate-900 border border-slate-700 rounded-2xl rounded-tl-md overflow-hidden shadow-xl">
                <div className="px-4 py-3 bg-gradient-to-r from-violet-500/10 to-purple-500/10 border-b border-slate-700/50">
                  <p className="text-xs text-violet-400 font-medium flex items-center gap-1">
                    <Sparkles className="w-3 h-3" /> Friday AI
                  </p>
                  <p className="text-white font-medium mt-1">🍽️ Top {cuisine} Restaurants in SF</p>
                </div>
                <div className="p-3 space-y-2">
                  {restaurants.map((r, i) => (
                    <div key={i} className="flex items-start gap-3 p-3 bg-slate-800/50 rounded-xl hover:bg-slate-700/50 transition group">
                      <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-orange-500 to-red-500 flex items-center justify-center text-white font-bold text-sm flex-shrink-0 shadow-lg">
                        {i + 1}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="font-medium text-white truncate group-hover:text-violet-300 transition">{r.name}</h4>
                        <div className="flex items-center gap-3 mt-1">
                          <div className="flex items-center gap-1">
                            <Star size={12} className="text-yellow-500 fill-yellow-500" />
                            <span className="text-sm text-yellow-500 font-medium">{r.rating || "N/A"}</span>
                          </div>
                          {r.reviews > 0 && <span className="text-xs text-slate-500">({r.reviews} reviews)</span>}
                          <span className="text-sm text-green-400 font-medium">{r.priceLevel || "$$"}</span>
                        </div>
                        {r.address && (
                          <div className="flex items-center gap-1 mt-1">
                            <MapPin size={12} className="text-slate-500" />
                            <span className="text-xs text-slate-400 truncate">{r.address}</span>
                          </div>
                        )}
                      </div>
                      <a
                        href={`https://www.google.com/maps/search/${encodeURIComponent(r.name + " " + (r.address || "San Francisco"))}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 text-slate-500 hover:text-violet-400 transition opacity-0 group-hover:opacity-100"
                      >
                        <ExternalLink size={16} />
                      </a>
                    </div>
                  ))}
                </div>
                <div className="px-4 py-2 bg-slate-800/30 border-t border-slate-700/50">
                  <p className="text-xs text-slate-500 text-center">📍 San Francisco • Powered by Browser Use Skills</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      );
    }

    // Searching indicator
    if (isFriday && metadata.type === "searching") {
      return (
        <div key={msg.id} className="flex justify-start mb-4">
          <div className="flex items-start gap-3 max-w-[80%]">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center text-lg shadow-lg shadow-purple-500/20">
              🤖
            </div>
            <div className="bg-gradient-to-br from-violet-500/10 to-purple-500/10 border border-violet-500/20 rounded-2xl rounded-tl-md px-4 py-3">
              <div className="flex items-center gap-2 text-violet-300">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{msg.content}</span>
              </div>
            </div>
          </div>
        </div>
      );
    }

    // Friday message
    if (isFriday) {
      return (
        <div key={msg.id} className="flex justify-start mb-4">
          <div className="flex items-start gap-3 max-w-[80%]">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center text-lg shadow-lg shadow-purple-500/20">
              🤖
            </div>
            <div className="bg-gradient-to-br from-slate-800 to-slate-900 border border-slate-700 rounded-2xl rounded-tl-md px-4 py-3 shadow-xl">
              <p className="text-xs text-violet-400 font-medium mb-1 flex items-center gap-1">
                <Sparkles className="w-3 h-3" /> Friday AI
              </p>
              <p className="text-slate-200">{msg.content}</p>
            </div>
          </div>
        </div>
      );
    }

    // Regular user message
    return (
      <div key={msg.id} className={`flex ${isOwn ? "justify-end" : "justify-start"} mb-4`}>
        <div className={`flex items-end gap-2 max-w-[75%] ${isOwn ? "flex-row-reverse" : ""}`}>
          {!isOwn && (
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center text-white text-sm font-medium shadow-lg">
              {msg.sender?.name?.charAt(0) || "?"}
            </div>
          )}
          <div>
            {!isOwn && <p className="text-xs text-slate-500 mb-1 ml-1">{msg.sender?.name || "Unknown"}</p>}
            <div
              className={`px-4 py-2.5 rounded-2xl ${
                isOwn
                  ? "bg-gradient-to-r from-blue-600 to-blue-500 text-white rounded-br-md shadow-lg shadow-blue-500/20"
                  : "bg-slate-800 text-slate-200 rounded-bl-md shadow-lg"
              }`}
            >
              <p>{msg.content}</p>
            </div>
            {timestamp && (
              <p className={`text-[10px] text-slate-600 mt-1 ${isOwn ? "text-right mr-1" : "ml-1"}`}>
                {new Date(timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </p>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-1 h-full">
      <div className="flex-1 flex flex-col bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800/50 bg-slate-900/50 backdrop-blur-xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white font-semibold shadow-lg">
                {chatName?.charAt(0) || "💬"}
              </div>
              <div>
                <h2 className="font-semibold text-white">{chatName || "Chat"}</h2>
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${isConnected ? "bg-green-500 animate-pulse" : "bg-slate-500"}`}></span>
                  <span className="text-xs text-slate-400">{isConnected ? "Online" : "Connecting..."}</span>
                </div>
              </div>
            </div>
            <button
              onClick={() => setShowFridayPanel(!showFridayPanel)}
              className={`p-2.5 rounded-xl transition-all ${
                showFridayPanel ? "bg-violet-500 text-white shadow-lg shadow-violet-500/30" : "bg-slate-800 text-slate-400 hover:bg-slate-700"
              }`}
            >
              <Bot size={20} />
            </button>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {loading ? (
            <div className="flex items-center justify-center h-full">
              <Loader2 className="w-8 h-8 text-violet-500 animate-spin" />
            </div>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center">
              <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-violet-500/20 to-purple-500/20 flex items-center justify-center mb-4">
                <Sparkles className="w-10 h-10 text-violet-400" />
              </div>
              <h3 className="text-xl font-semibold text-white mb-2">Start a conversation</h3>
              <p className="text-slate-500 max-w-sm">
                Try: <span className="text-violet-400">&quot;Hey Friday, find me Italian restaurants&quot;</span>
              </p>
            </div>
          ) : (
            <>
              {messages.map(renderMessage)}
              <div ref={messagesEndRef} />
            </>
          )}
        </div>

        {/* Input */}
        <div className="px-6 py-4 border-t border-slate-800/50 bg-slate-900/30">
          <div className="flex items-center gap-3">
            <button className="p-2.5 rounded-xl bg-slate-800 text-slate-400 hover:bg-slate-700 transition">
              <Paperclip size={20} />
            </button>
            <div className="flex-1 relative">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSend()}
                placeholder="Message or ask Friday..."
                className="w-full bg-slate-800/50 border border-slate-700/50 rounded-xl px-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:border-violet-500/50 focus:ring-2 focus:ring-violet-500/20 transition"
              />
              <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1">
                <button className="p-1.5 text-slate-500 hover:text-slate-300"><Smile size={18} /></button>
                <button className="p-1.5 text-slate-500 hover:text-slate-300"><Mic size={18} /></button>
              </div>
            </div>
            <button
              onClick={handleSend}
              disabled={!input.trim()}
              className="p-3 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 text-white shadow-lg shadow-violet-500/30 disabled:opacity-50 transition-all"
            >
              <Send size={20} />
            </button>
          </div>
          <p className="text-xs text-slate-600 mt-2 text-center">💡 Try: &quot;Hey Friday, find me Japanese restaurants&quot;</p>
        </div>
      </div>

      {showFridayPanel && (
        <FridayPanel
          isOpen={showFridayPanel}
          onClose={() => setShowFridayPanel(false)}
          userId={currentUserId}
          chatType={chatType}
          groupId={groupId}
          memberIds={memberIds}
          onSearch={handleFridaySearch}
        />
      )}
    </div>
  );
}