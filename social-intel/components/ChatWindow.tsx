"use client";

import { useState, useEffect, useRef } from "react";
import {
  Send,
  Paperclip,
  Bot,
  Loader2,
  Copy,
  Check,
  MapPin,
  Star,
  Globe,
  ExternalLink,
  CheckCircle,
  Clock,
  Sparkles,
  X,
  MessageSquare,
  RefreshCw,
  Play,
  Zap,
  ArrowRight,
} from "lucide-react";
import { useSocket } from "@/hooks/useSocket";
import { AnimatePresence, motion } from "framer-motion";

interface Message {
  id: string;
  content: string;
  senderId: string;
  sender: { id: string; name: string; avatar?: string };
  timestamp?: string;
  createdAt?: string;
  chatId?: string;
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
  taskId?: string;
  liveUrl?: string;
  query: string;
  status: "pending" | "running" | "completed" | "error";
  result?: string;
  steps?: string[];
  totalSteps?: number;
  startedAt: number;
}

export default function ChatWindow({
  chatId,
  chatName,
  chatType,
  currentUserId,
  currentUserName,
}: ChatWindowProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [fridayTask, setFridayTask] = useState<FridayTask | null>(null);
  const [copied, setCopied] = useState(false);
  const [elapsedTime, setElapsedTime] = useState(0);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const pollingRef = useRef<NodeJS.Timeout | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const { sendMessage, onNewMessage, isConnected, joinChat, leaveChat } = useSocket(
    currentUserId || "",
    currentUserName || ""
  );

  // Join/leave chat
  useEffect(() => {
    if (chatId && joinChat) {
      joinChat(chatId);
      return () => { if (leaveChat) leaveChat(chatId); };
    }
  }, [chatId, joinChat, leaveChat]);

  // Fetch messages
  useEffect(() => {
    if (!chatId) { setMessages([]); return; }
    setLoading(true);
    fetch(`/api/messages?chatId=${chatId}`)
      .then((res) => res.json())
      .then((data) => { if (Array.isArray(data)) setMessages(data); })
      .finally(() => setLoading(false));
  }, [chatId]);

  // Socket messages
  useEffect(() => {
    if (onNewMessage) {
      const unsubscribe = onNewMessage((msg: Message) => {
        if (msg.chatId === chatId) {
          setMessages((prev) => prev.find((m) => m.id === msg.id) ? prev : [...prev, msg]);
        }
      });
      return () => { if (typeof unsubscribe === "function") unsubscribe(); };
    }
  }, [chatId, onNewMessage]);

  // Cleanup
  useEffect(() => {
    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  // Scroll
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, fridayTask]);

  // Timer for elapsed time
  useEffect(() => {
    if (fridayTask?.status === "running" || fridayTask?.status === "pending") {
      timerRef.current = setInterval(() => {
        setElapsedTime(Math.floor((Date.now() - fridayTask.startedAt) / 1000));
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [fridayTask?.status, fridayTask?.startedAt]);

  // Poll task status
  const pollTaskStatus = async (taskId: string) => {
    try {
      const res = await fetch("/api/friday/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskId }),
      });
      const data = await res.json();
      
      console.log("[Poll]", data.status, "steps:", data.totalSteps, "hasResult:", !!data.result);

      if (data.status === "completed") {
        if (pollingRef.current) { clearInterval(pollingRef.current); pollingRef.current = null; }
        setFridayTask((prev) => prev ? {
          ...prev,
          status: "completed",
          result: data.result,
          steps: data.steps,
          totalSteps: data.totalSteps,
        } : null);
      } else if (data.status === "error") {
        if (pollingRef.current) { clearInterval(pollingRef.current); pollingRef.current = null; }
        setFridayTask((prev) => prev ? { ...prev, status: "error", result: data.error } : null);
      } else {
        // Update steps while running
        setFridayTask((prev) => prev ? {
          ...prev,
          steps: data.steps || prev.steps,
          totalSteps: data.totalSteps || prev.totalSteps,
        } : null);
      }
    } catch (error) {
      console.error("[Poll] Error:", error);
    }
  };

  // Start Friday task
  const startFridayTask = async (query: string) => {
    if (pollingRef.current) { clearInterval(pollingRef.current); pollingRef.current = null; }

    const cleanQuery = query.replace(/^friday\s+/i, "").trim();
    const newTask: FridayTask = {
      id: Date.now().toString(),
      query: cleanQuery,
      status: "pending",
      startedAt: Date.now(),
    };

    setFridayTask(newTask);
    setElapsedTime(0);

    try {
      const res = await fetch("/api/friday", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: cleanQuery, userId: currentUserId, userName: currentUserName }),
      });
      const data = await res.json();

      if (data.success && data.data) {
        setFridayTask({
          ...newTask,
          taskId: data.data.taskId,
          liveUrl: data.data.liveUrl,
          status: data.data.taskId ? "running" : "completed",
          result: data.data.result,
        });

        if (data.data.taskId) {
          // Start polling every 2 seconds
          pollingRef.current = setInterval(() => pollTaskStatus(data.data.taskId), 2000);
          // Auto-stop after 3 minutes
          setTimeout(() => {
            if (pollingRef.current) { clearInterval(pollingRef.current); pollingRef.current = null; }
          }, 180000);
        }
      } else {
        setFridayTask({ ...newTask, status: "error", result: data.error || "Failed to start task" });
      }
    } catch (error) {
      setFridayTask({ ...newTask, status: "error", result: error instanceof Error ? error.message : "Error" });
    }
  };

  // Handle send
  const handleSend = async () => {
    if (!input.trim() || !chatId) return;
    const content = input.trim();
    setInput("");

    // Friday command
    if (content.toLowerCase().startsWith("friday")) {
      await startFridayTask(content);
      return;
    }

    // Normal message
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, senderId: currentUserId, chatId }),
      });
      const savedMsg = await res.json();
      setMessages((prev) => prev.find((m) => m.id === savedMsg.id) ? prev : [...prev, savedMsg]);
      if (sendMessage) sendMessage(savedMsg, chatId);

      // Intelligence
      fetch("/api/intelligence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: content, senderId: currentUserId, senderName: currentUserName, chatId, chatType }),
      }).catch(console.error);
    } catch (error) {
      console.error("Send error:", error);
    }
  };

  // Post result to chat
  const postResultToChat = async () => {
    if (!fridayTask?.result) return;
    const content = `🤖 **Friday found:**\n\n${fridayTask.result.slice(0, 2000)}`;
    
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, senderId: currentUserId, chatId }),
      });
      const savedMsg = await res.json();
      setMessages((prev) => [...prev, savedMsg]);
      if (sendMessage) sendMessage(savedMsg, chatId);
      setFridayTask(null);
    } catch (error) {
      console.error("Post error:", error);
    }
  };

  const dismissFriday = () => {
    if (pollingRef.current) { clearInterval(pollingRef.current); pollingRef.current = null; }
    setFridayTask(null);
  };

  const copyResult = () => {
    if (!fridayTask?.result) return;
    navigator.clipboard.writeText(fridayTask.result);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return m > 0 ? `${m}m ${s}s` : `${s}s`;
  };

  // Render Friday panel
  const renderFriday = () => {
    if (!fridayTask) return null;

    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 20 }}
        className="mx-4 mb-4"
      >
        <div className="bg-gradient-to-br from-violet-900/50 via-purple-900/40 to-slate-900/50 border border-violet-500/30 rounded-2xl overflow-hidden shadow-2xl">
          {/* Header */}
          <div className="px-4 py-3 bg-black/30 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center">
                <Bot size={20} className="text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-white">Friday</span>
                  <Sparkles size={14} className="text-violet-400" />
                </div>
                <p className="text-xs text-slate-400 max-w-[250px] truncate">{fridayTask.query}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              {/* Status Badge */}
              <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium ${
                fridayTask.status === "pending" ? "bg-yellow-500/20 text-yellow-400" :
                fridayTask.status === "running" ? "bg-green-500/20 text-green-400" :
                fridayTask.status === "completed" ? "bg-blue-500/20 text-blue-400" :
                "bg-red-500/20 text-red-400"
              }`}>
                {fridayTask.status === "pending" && <Loader2 size={12} className="animate-spin" />}
                {fridayTask.status === "running" && <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />}
                {fridayTask.status === "completed" && <CheckCircle size={12} />}
                {fridayTask.status === "error" && <X size={12} />}
                <span className="capitalize">{fridayTask.status}</span>
              </div>
              {/* Timer */}
              <div className="flex items-center gap-1 text-xs text-slate-500">
                <Clock size={12} />
                {formatTime(elapsedTime)}
              </div>
              <button onClick={dismissFriday} className="p-1.5 hover:bg-white/10 rounded-lg">
                <X size={16} className="text-slate-400" />
              </button>
            </div>
          </div>

          {/* Live Preview Link (not iframe since it's blocked) */}
          {fridayTask.liveUrl && fridayTask.status === "running" && (
            <div className="px-4 py-3 bg-gradient-to-r from-violet-600/20 to-purple-600/20 border-y border-violet-500/20">
              <a
                href={fridayTask.liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-black/30 border border-violet-500/30 flex items-center justify-center">
                    <Globe size={24} className="text-violet-400" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-white group-hover:text-violet-300 transition">
                      Watch Live Browser
                    </p>
                    <p className="text-xs text-slate-400">Click to open in new tab</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-violet-400 group-hover:translate-x-1 transition-transform">
                  <span className="text-sm">Open</span>
                  <ExternalLink size={16} />
                </div>
              </a>
            </div>
          )}

          {/* Progress Steps */}
          {fridayTask.status === "running" && fridayTask.steps && fridayTask.steps.length > 0 && (
            <div className="px-4 py-3 border-b border-violet-500/20">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs text-slate-500 font-medium">Progress</p>
                <p className="text-xs text-slate-500">{fridayTask.totalSteps || 0} / 8 steps</p>
              </div>
              {/* Progress bar */}
              <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden mb-3">
                <motion.div
                  className="h-full bg-gradient-to-r from-violet-500 to-purple-500"
                  initial={{ width: 0 }}
                  animate={{ width: `${((fridayTask.totalSteps || 0) / 8) * 100}%` }}
                  transition={{ duration: 0.3 }}
                />
              </div>
              {/* Steps */}
              <div className="space-y-2 max-h-32 overflow-y-auto">
                {fridayTask.steps.slice(-3).map((step, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="flex items-start gap-2"
                  >
                    <Zap size={12} className="text-violet-400 mt-0.5 flex-shrink-0" />
                    <p className="text-xs text-slate-400 leading-relaxed">{step}</p>
                  </motion.div>
                ))}
              </div>
            </div>
          )}

          {/* Pending State */}
          {fridayTask.status === "pending" && (
            <div className="px-4 py-8 flex flex-col items-center justify-center">
              <Loader2 size={32} className="text-violet-400 animate-spin mb-3" />
              <p className="text-sm text-slate-400">Starting browser agent...</p>
            </div>
          )}

          {/* Results */}
          {fridayTask.status === "completed" && fridayTask.result && (
            <div className="p-4">
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs text-slate-500 font-medium uppercase tracking-wider">Results</p>
                <div className="flex gap-1">
                  <button onClick={copyResult} className="p-1.5 hover:bg-white/10 rounded-lg" title="Copy">
                    {copied ? <Check size={14} className="text-green-400" /> : <Copy size={14} className="text-slate-400" />}
                  </button>
                  <button onClick={() => startFridayTask(fridayTask.query)} className="p-1.5 hover:bg-white/10 rounded-lg" title="Retry">
                    <RefreshCw size={14} className="text-slate-400" />
                  </button>
                </div>
              </div>

              {/* Result Content */}
              <div className="bg-slate-900/50 border border-slate-700/50 rounded-xl p-4 max-h-80 overflow-y-auto">
                <p className="text-sm text-slate-200 whitespace-pre-wrap leading-relaxed">
                  {fridayTask.result}
                </p>
              </div>

              {/* Actions */}
              <div className="flex gap-2 mt-4">
                <button
                  onClick={postResultToChat}
                  className="flex-1 py-2.5 bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 rounded-xl text-white text-sm font-medium flex items-center justify-center gap-2 shadow-lg shadow-violet-500/20 transition"
                >
                  <MessageSquare size={16} />
                  Share to Chat
                </button>
                <button
                  onClick={dismissFriday}
                  className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 rounded-xl text-slate-300 text-sm transition"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {/* Error */}
          {fridayTask.status === "error" && (
            <div className="p-4">
              <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl mb-3">
                <p className="text-sm text-red-400">{fridayTask.result || "Something went wrong"}</p>
              </div>
              <button
                onClick={() => startFridayTask(fridayTask.query)}
                className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 rounded-xl text-slate-300 text-sm flex items-center justify-center gap-2 transition"
              >
                <RefreshCw size={14} />
                Try Again
              </button>
            </div>
          )}
        </div>
      </motion.div>
    );
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-slate-950">
      {/* Header */}
      <div className="px-6 py-4 border-b border-slate-800/50 bg-slate-900/50">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-600 to-purple-600 flex items-center justify-center text-white font-semibold">
            {chatName?.[0] || "?"}
          </div>
          <div>
            <h2 className="font-semibold text-white">{chatName || "Chat"}</h2>
            <p className="text-xs text-slate-500 flex items-center gap-1">
              <span className={`w-2 h-2 rounded-full ${isConnected ? "bg-green-500" : "bg-slate-500"}`} />
              {isConnected ? "Online" : "Connecting..."}
            </p>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <Loader2 className="w-6 h-6 animate-spin text-violet-500" />
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-slate-500">
            <Bot size={48} className="mb-4 text-slate-600" />
            <p className="mb-2">No messages yet</p>
            <p className="text-sm text-violet-400">Try: "Friday find pizza restaurants in NYC"</p>
          </div>
        ) : (
          messages.map((msg) => {
            const isOwn = msg.senderId === currentUserId;
            return (
              <div key={msg.id} className={`flex ${isOwn ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[70%]`}>
                  {!isOwn && <p className="text-xs text-slate-500 mb-1 ml-1">{msg.sender?.name}</p>}
                  <div className={`px-4 py-2.5 rounded-2xl ${
                    isOwn ? "bg-gradient-to-r from-violet-600 to-purple-600 text-white" : "bg-slate-800 text-slate-200"
                  }`}>
                    <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                  </div>
                  <p className="text-xs text-slate-600 mt-1 ml-1">
                    {new Date(msg.createdAt || Date.now()).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </p>
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Friday Panel */}
      <AnimatePresence>{renderFriday()}</AnimatePresence>

      {/* Input */}
      <div className="p-4 border-t border-slate-800/50 bg-slate-900/30">
        <div className="flex items-center gap-2">
          <button className="p-2 hover:bg-slate-800 rounded-lg transition">
            <Paperclip size={20} className="text-slate-500" />
          </button>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && (e.preventDefault(), handleSend())}
            placeholder="Message or 'Friday find restaurants in NYC'"
            className="flex-1 bg-slate-800/50 border border-slate-700/50 rounded-xl px-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-violet-500/50 transition"
            disabled={fridayTask?.status === "pending"}
          />
          <button
            onClick={handleSend}
            disabled={!input.trim() || fridayTask?.status === "pending"}
            className="p-2.5 bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 disabled:from-slate-700 disabled:to-slate-700 rounded-xl transition"
          >
            <Send size={18} className="text-white" />
          </button>
        </div>
        <p className="text-xs text-slate-600 text-center mt-2 flex items-center justify-center gap-1">
          <Bot size={12} className="text-violet-500" />
          Start with "Friday" for AI browser tasks
        </p>
      </div>
    </div>
  );
}