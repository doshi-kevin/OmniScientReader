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
  Heart,
  HeartHandshake,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Brain,
  Zap,
  User,
  Calendar,
  Briefcase,
  Users,
  ThumbsUp,
  ThumbsDown,
  Activity,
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

type SkillType = "mental_health" | "wingman" | "profile" | "none";

interface SkillResponse {
  skill: SkillType;
  response: any;
  shouldDisplay: boolean;
  privateToUser: boolean;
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
  const [skillLoading, setSkillLoading] = useState(false);
  const [activeSkill, setActiveSkill] = useState<SkillType | null>(null);
  const [skillResponse, setSkillResponse] = useState<SkillResponse | null>(null);
  const [copied, setCopied] = useState(false);
  const [showAlternatives, setShowAlternatives] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const { sendMessage, onNewMessage, isConnected, joinChat, leaveChat } = useSocket(
    currentUserId || "",
    currentUserName || ""
  );

  // Join/leave chat room
  useEffect(() => {
    if (chatId && joinChat) {
      joinChat(chatId);
      return () => {
        if (leaveChat) leaveChat(chatId);
      };
    }
  }, [chatId, joinChat, leaveChat]);

  // Fetch messages
  useEffect(() => {
    if (!chatId) {
      setMessages([]);
      return;
    }

    setLoading(true);
    fetch(`/api/messages?chatId=${chatId}`)
      .then((r) => r.json())
      .then((data) => {
        setMessages(Array.isArray(data) ? data : []);
        setLoading(false);
      })
      .catch(() => {
        setMessages([]);
        setLoading(false);
      });
  }, [chatId]);

  // Socket listener
  useEffect(() => {
    if (!onNewMessage || !chatId) return;

    const unsub = onNewMessage((msg: Message) => {
      if (msg.chatId === chatId) {
        setMessages((prev) => {
          if (prev.find((m) => m.id === msg.id)) return prev;
          return [...prev, msg];
        });
      }
    });

    return unsub;
  }, [chatId, onNewMessage]);

  // Auto scroll
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, skillResponse]);

  // Detect skill triggers
  const detectSkillTrigger = (message: string): { skill: SkillType; style?: string } => {
    const lowerMsg = message.toLowerCase();

    if (!lowerMsg.startsWith("friday")) {
      return { skill: "none" };
    }

    // Profile triggers - "Friday tell me about Alice"
    if (/friday\s+(?:tell\s+me\s+(?:everything\s+)?about|what\s+do\s+you\s+know\s+about|dossier|profile|who\s+is)/i.test(message)) {
      return { skill: "profile" };
    }

    // Wingman triggers
    if (/friday\s+(suggest|give)\s+(me\s+)?a?\s*reply/i.test(message)) {
      return { skill: "wingman", style: "smooth" };
    }
    if (/friday\s+(be\s+)?(my\s+)?wingman/i.test(message)) {
      return { skill: "wingman", style: "smooth" };
    }
    if (/friday\s+cheesy/i.test(message)) {
      return { skill: "wingman", style: "cheesy" };
    }
    if (/friday\s+smooth/i.test(message)) {
      return { skill: "wingman", style: "smooth" };
    }
    if (/friday\s+witty/i.test(message)) {
      return { skill: "wingman", style: "witty" };
    }
    if (/friday\s+genuine/i.test(message)) {
      return { skill: "wingman", style: "genuine" };
    }
    if (/friday\s+playful/i.test(message)) {
      return { skill: "wingman", style: "playful" };
    }

    // Mental health triggers
    if (/friday\s+(help\s+me\s+respond|what\s+should\s+i\s+say|how\s+(do|should)\s+i\s+respond)/i.test(message)) {
      return { skill: "mental_health" };
    }
    if (/friday\s+(support|comfort|console)/i.test(message)) {
      return { skill: "mental_health" };
    }

    return { skill: "none" };
  };

  // Handle send
  const handleSend = async () => {
    if (!input.trim() || !chatId) return;

    const content = input.trim();
    const { skill } = detectSkillTrigger(content);

    if (skill !== "none") {
      setInput("");
      setActiveSkill(skill);

      const contextMessages = messages.map((m) => ({
        sender: m.sender?.name || "Unknown",
        senderId: m.senderId,
        content: m.content,
      }));

      setSkillLoading(true);
      setSkillResponse(null);

      try {
        const res = await fetch("/api/friday/skill", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: content,
            messages: contextMessages,
            userId: currentUserId,
            userName: currentUserName,
            chatId,
          }),
        });

        const data = await res.json();

        if (data.success && data.skill !== "none" && data.shouldDisplay) {
          setActiveSkill(data.skill);
          setSkillResponse(data);
        } else {
          setActiveSkill(null);
        }
      } catch (error) {
        console.error("[Skill] Error:", error);
        setActiveSkill(null);
      }

      setSkillLoading(false);
      return;
    }

    setInput("");

    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, senderId: currentUserId, chatId }),
      });

      const savedMsg = await res.json();

      setMessages((prev) => {
        if (prev.find((m) => m.id === savedMsg.id)) return prev;
        return [...prev, savedMsg];
      });

      if (sendMessage) {
        sendMessage({ ...savedMsg, chatId });
      }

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
      }).catch(console.error);
    } catch (error) {
      console.error("Failed to send:", error);
    }
  };

  const copyText = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const useResponse = (text: string) => {
    setInput(text);
    setSkillResponse(null);
    setActiveSkill(null);
  };

  const clearSkill = () => {
    setSkillResponse(null);
    setActiveSkill(null);
    setShowAlternatives(false);
  };

  const renderMessage = (msg: Message) => {
    const isOwn = msg.senderId === currentUserId;
    const isFriday = msg.senderId === "friday";
    const timestamp = msg.timestamp || msg.createdAt;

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

  // Get icon for section
  const getSectionIcon = (title: string) => {
    if (title.includes("Date") || title.includes("Birthday")) return <Calendar className="w-4 h-4" />;
    if (title.includes("Like")) return <ThumbsUp className="w-4 h-4" />;
    if (title.includes("Dislike")) return <ThumbsDown className="w-4 h-4" />;
    if (title.includes("Work")) return <Briefcase className="w-4 h-4" />;
    if (title.includes("Relationship")) return <Users className="w-4 h-4" />;
    if (title.includes("Health")) return <Activity className="w-4 h-4" />;
    return <Sparkles className="w-4 h-4" />;
  };

  // Render skill response panel
  const renderSkillPanel = () => {
    if (skillLoading) {
      return (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className={`mx-6 mb-4 p-4 rounded-xl border ${
            activeSkill === "mental_health"
              ? "bg-emerald-900/20 border-emerald-500/30"
              : activeSkill === "profile"
              ? "bg-blue-900/20 border-blue-500/30"
              : "bg-pink-900/20 border-pink-500/30"
          }`}
        >
          <div className="flex items-center gap-3">
            <div className="animate-pulse">
              {activeSkill === "mental_health" ? (
                <HeartHandshake className="w-6 h-6 text-emerald-400" />
              ) : activeSkill === "profile" ? (
                <User className="w-6 h-6 text-blue-400" />
              ) : (
                <Heart className="w-6 h-6 text-pink-400" />
              )}
            </div>
            <div>
              <p className={activeSkill === "mental_health" ? "text-emerald-300" : activeSkill === "profile" ? "text-blue-300" : "text-pink-300"}>
                Friday is {activeSkill === "profile" ? "gathering memories..." : "thinking..."}
              </p>
              <p className="text-xs text-slate-500">
                {activeSkill === "profile"
                  ? "Searching Supermemory for everything I know..."
                  : activeSkill === "mental_health"
                  ? "Analyzing emotional context..."
                  : "Reading the vibe..."}
              </p>
            </div>
          </div>
        </motion.div>
      );
    }

    if (!skillResponse || !skillResponse.response) return null;

    const { skill, response } = skillResponse;

    // === PROFILE PANEL ===
    if (skill === "profile") {
      return (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mx-6 mb-4 bg-gradient-to-br from-blue-900/40 to-indigo-900/30 border border-blue-500/30 rounded-xl overflow-hidden"
        >
          {/* Header */}
          <div className="p-4 bg-blue-900/30 border-b border-blue-500/20">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-500/20 rounded-xl">
                  <User className="w-6 h-6 text-blue-400" />
                </div>
                <div>
                  <h3 className="text-blue-300 font-semibold text-lg">
                    {response.targetName}'s Profile
                  </h3>
                  <p className="text-xs text-blue-400/60">
                    {response.totalMemories} memories stored in Supermemory
                  </p>
                </div>
              </div>
              <button onClick={clearSkill} className="text-slate-500 hover:text-slate-300 text-xl">×</button>
            </div>
          </div>

          {/* Sections */}
          <div className="p-4 space-y-4 max-h-[400px] overflow-y-auto">
            {response.sections && response.sections.length > 0 ? (
              response.sections.map((section: any, i: number) => (
                <div key={i} className="bg-black/20 rounded-lg p-3">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-lg">{section.emoji}</span>
                    {getSectionIcon(section.title)}
                    <span className="text-blue-300 font-medium text-sm">{section.title}</span>
                    <span className="text-xs text-slate-500">({section.items.length})</span>
                  </div>
                  <ul className="space-y-1.5">
                    {section.items.slice(0, 8).map((item: string, j: number) => (
                      <li key={j} className="text-sm text-slate-300 flex items-start gap-2">
                        <span className="text-slate-600 mt-1">•</span>
                        <span>{item}</span>
                      </li>
                    ))}
                    {section.items.length > 8 && (
                      <li className="text-xs text-slate-500 italic">
                        +{section.items.length - 8} more...
                      </li>
                    )}
                  </ul>
                </div>
              ))
            ) : (
              <div className="text-center py-8">
                <User className="w-12 h-12 text-slate-600 mx-auto mb-3" />
                <p className="text-slate-400">No memories found for {response.targetName}</p>
                <p className="text-xs text-slate-500 mt-1">Chat more and I'll learn about them!</p>
              </div>
            )}
          </div>

          {/* Summary */}
          <div className="p-3 bg-blue-900/20 border-t border-blue-500/20 text-center">
            <p className="text-xs text-blue-300/70">{response.summary}</p>
          </div>
        </motion.div>
      );
    }

    // === MENTAL HEALTH PANEL ===
    if (skill === "mental_health") {
      return (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mx-6 mb-4 bg-gradient-to-br from-emerald-900/40 to-teal-900/30 border border-emerald-500/30 rounded-xl p-4"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-emerald-500/20 rounded-lg">
                <HeartHandshake className="w-5 h-5 text-emerald-400" />
              </div>
              <div>
                <h3 className="text-emerald-300 font-medium">Friday - Support Mode</h3>
                <p className="text-xs text-emerald-400/60">
                  Tone: {response.tone} • {response.approach}
                </p>
              </div>
            </div>
            <button onClick={clearSkill} className="text-slate-500 hover:text-slate-300 text-sm">✕</button>
          </div>

          {response.emotionalContext && (
            <div className="bg-black/20 rounded-lg p-3 mb-3 text-sm">
              <div className="flex items-center gap-2 mb-1">
                <Brain className="w-4 h-4 text-emerald-400/70" />
                <span className="text-emerald-300/80">Emotional Analysis</span>
              </div>
              <p className="text-zinc-400 text-xs">
                {response.emotionalContext.primaryEmotion} (intensity: {response.emotionalContext.intensity}/10)
              </p>
            </div>
          )}

          <div className="bg-black/30 rounded-lg p-3 mb-3">
            <p className="text-white leading-relaxed">{response.suggestedReply}</p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => useResponse(response.suggestedReply)}
              className="flex-1 flex items-center justify-center gap-2 py-2 px-4 bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/30 rounded-lg text-emerald-300 transition"
            >
              <Zap className="w-4 h-4" /> Use Response
            </button>
            <button
              onClick={() => copyText(response.suggestedReply)}
              className="p-2 bg-zinc-700/50 hover:bg-zinc-600/50 rounded-lg text-zinc-400 transition"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            </button>
          </div>
        </motion.div>
      );
    }

    // === WINGMAN PANEL ===
    if (skill === "wingman") {
      const styleColors: Record<string, string> = {
        cheesy: "from-pink-900/40 to-rose-900/30 border-pink-500/30",
        smooth: "from-purple-900/40 to-indigo-900/30 border-purple-500/30",
        witty: "from-amber-900/40 to-orange-900/30 border-amber-500/30",
        genuine: "from-blue-900/40 to-cyan-900/30 border-blue-500/30",
        playful: "from-fuchsia-900/40 to-pink-900/30 border-fuchsia-500/30",
      };

      return (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className={`mx-6 mb-4 bg-gradient-to-br ${styleColors[response.style] || styleColors.smooth} border rounded-xl p-4`}
        >
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-pink-500/20 rounded-lg">
                <Heart className="w-5 h-5 text-pink-400" />
              </div>
              <div>
                <h3 className="text-pink-300 font-medium">Friday - Wingman Mode</h3>
                <div className="flex items-center gap-2">
                  <span className="text-xs px-2 py-0.5 bg-pink-500/20 rounded-full text-pink-300 capitalize">
                    {response.style}
                  </span>
                  <span className="text-xs text-zinc-500">
                    Confidence: {response.confidence}/10 • {response.memoriesUsed || 0} memories
                  </span>
                </div>
              </div>
            </div>
            <button onClick={clearSkill} className="text-slate-500 hover:text-slate-300 text-sm">✕</button>
          </div>

          <div className="bg-black/30 rounded-lg p-3 mb-3">
            <p className="text-white text-lg leading-relaxed">{response.suggestedLine}</p>
          </div>

          {response.context && (
            <p className="text-xs text-zinc-500 mb-3 italic">💡 {response.context}</p>
          )}

          <div className="flex items-center gap-2">
            <button
              onClick={() => useResponse(response.suggestedLine)}
              className="flex-1 flex items-center justify-center gap-2 py-2 px-4 bg-pink-500/20 hover:bg-pink-500/30 border border-pink-500/30 rounded-lg text-pink-300 transition"
            >
              <Zap className="w-4 h-4" /> Send It!
            </button>
            <button
              onClick={() => copyText(response.suggestedLine)}
              className="p-2 bg-zinc-700/50 hover:bg-zinc-600/50 rounded-lg text-zinc-400 transition"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            </button>
            {response.alternatives && (
              <button
                onClick={() => setShowAlternatives(!showAlternatives)}
                className="p-2 bg-zinc-700/50 hover:bg-zinc-600/50 rounded-lg text-zinc-400 transition"
              >
                {showAlternatives ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
            )}
          </div>

          <AnimatePresence>
            {showAlternatives && response.alternatives && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden mt-3 space-y-2"
              >
                <p className="text-xs text-zinc-500 uppercase tracking-wide">More Options</p>
                {response.alternatives.map((alt: string, i: number) => (
                  <button
                    key={i}
                    onClick={() => useResponse(alt)}
                    className="w-full text-left p-2 bg-black/20 hover:bg-black/30 rounded-lg text-sm text-zinc-300 transition"
                  >
                    {alt}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      );
    }

    return null;
  };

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

  return (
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
                <span className={`w-2 h-2 rounded-full ${isConnected ? "bg-green-500 animate-pulse" : "bg-slate-500"}`} />
                <span className="text-xs text-slate-400">{isConnected ? "Online" : "Connecting..."}</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500 bg-slate-800/50 px-3 py-1.5 rounded-lg">
            💬 Try: <span className="text-violet-400">"Friday tell me about {chatName}"</span>
          </div>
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
            <p className="text-slate-500 max-w-sm mb-4">Chat naturally, then ask Friday for help!</p>
            <div className="space-y-2 text-sm">
              <p className="text-slate-600">
                <span className="text-pink-400">💕</span> "Friday be my wingman"
              </p>
              <p className="text-slate-600">
                <span className="text-blue-400">📋</span> "Friday tell me about Alice"
              </p>
              <p className="text-slate-600">
                <span className="text-emerald-400">💚</span> "Friday help me respond"
              </p>
            </div>
          </div>
        ) : (
          <>
            {messages.map(renderMessage)}
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      {/* Skill Panel */}
      {(skillLoading || skillResponse) && renderSkillPanel()}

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
              <button className="p-1.5 text-slate-500 hover:text-slate-300">
                <Smile size={18} />
              </button>
              <button className="p-1.5 text-slate-500 hover:text-slate-300">
                <Mic size={18} />
              </button>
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
        <div className="flex justify-center gap-4 mt-2 text-xs">
          <span className="text-slate-600">
            <span className="text-pink-400/70">💕</span> "Friday be my wingman"
          </span>
          <span className="text-slate-600">
            <span className="text-blue-400/70">📋</span> "Friday tell me about..."
          </span>
          <span className="text-slate-600">
            <span className="text-emerald-400/70">💚</span> "Friday help me respond"
          </span>
        </div>
      </div>
    </div>
  );
}