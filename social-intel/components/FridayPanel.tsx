"use client";

import { useState, useEffect, useRef } from "react";
import {
  X,
  Search,
  Loader2,
  MapPin,
  Star,
  Globe,
  ExternalLink,
  Bot,
  Send,
  Eye,
  CheckCircle,
  Clock,
  Sparkles,
  Plane,
  Utensils,
  ShoppingBag,
  FileText,
  RefreshCw,
  Copy,
  Check,
  MessageSquare,
  ChevronDown,
  ChevronUp,
  Zap,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface FridayTask {
  id: string;
  taskId?: string;
  liveUrl?: string;
  query: string;
  status: "pending" | "running" | "completed" | "error";
  result?: any;
  steps?: string[];
  startedAt: number;
}

interface FridayPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onPostToChat?: (content: string) => void;
  userId: string;
  userName: string;
}

// Quick action suggestions
const QUICK_ACTIONS = [
  { icon: Utensils, label: "Find restaurants", query: "Find the best Italian restaurants in San Francisco" },
  { icon: Plane, label: "Plan a trip", query: "Plan a 3-day trip to Tokyo with top attractions" },
  { icon: ShoppingBag, label: "Compare products", query: "Compare the latest iPhone vs Samsung Galaxy" },
  { icon: FileText, label: "Research topic", query: "Research the latest AI developments in 2024" },
];

export default function FridayPanel({
  isOpen,
  onClose,
  onPostToChat,
  userId,
  userName,
}: FridayPanelProps) {
  const [input, setInput] = useState("");
  const [currentTask, setCurrentTask] = useState<FridayTask | null>(null);
  const [taskHistory, setTaskHistory] = useState<FridayTask[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showLivePreview, setShowLivePreview] = useState(false);
  const pollingRef = useRef<NodeJS.Timeout | null>(null);

  // Cleanup polling on unmount
  useEffect(() => {
    return () => {
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
      }
    };
  }, []);

  // Poll for task completion
  const pollTaskStatus = async (taskId: string) => {
    try {
      const res = await fetch("/api/friday/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskId }),
      });

      const data = await res.json();
      
      if (data.status === "completed" || data.status === "finished" || data.status === "done") {
        if (pollingRef.current) {
          clearInterval(pollingRef.current);
          pollingRef.current = null;
        }

        setCurrentTask((prev) => prev ? {
          ...prev,
          status: "completed",
          result: data.result || data.output,
          steps: data.steps,
        } : null);
      } else if (data.status === "error" || data.status === "failed") {
        if (pollingRef.current) {
          clearInterval(pollingRef.current);
          pollingRef.current = null;
        }

        setCurrentTask((prev) => prev ? {
          ...prev,
          status: "error",
          result: data.error || "Task failed",
        } : null);
      } else {
        // Still running - update steps
        setCurrentTask((prev) => prev ? {
          ...prev,
          steps: data.steps || prev.steps,
        } : null);
      }
    } catch (error) {
      console.error("[Friday] Polling error:", error);
    }
  };

  // Start a new task
  const startTask = async (query: string) => {
    if (!query.trim()) return;

    // Clear any existing polling
    if (pollingRef.current) {
      clearInterval(pollingRef.current);
      pollingRef.current = null;
    }

    const newTask: FridayTask = {
      id: Date.now().toString(),
      query,
      status: "pending",
      startedAt: Date.now(),
    };

    setCurrentTask(newTask);
    setInput("");
    setShowLivePreview(false);

    try {
      const res = await fetch("/api/friday", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: query,
          userId,
          userName,
        }),
      });

      const data = await res.json();

      if (data.success) {
        const updatedTask: FridayTask = {
          ...newTask,
          taskId: data.data?.taskId,
          liveUrl: data.data?.liveUrl,
          status: data.data?.taskId ? "running" : "completed",
          result: data.data?.output || data.data?.restaurants || data.data,
        };

        setCurrentTask(updatedTask);

        // Start polling if we have a taskId
        if (data.data?.taskId) {
          pollingRef.current = setInterval(() => {
            pollTaskStatus(data.data.taskId);
          }, 3000);

          // Auto-stop polling after 2 minutes
          setTimeout(() => {
            if (pollingRef.current) {
              clearInterval(pollingRef.current);
              pollingRef.current = null;
            }
          }, 120000);
        }
      } else {
        setCurrentTask({
          ...newTask,
          status: "error",
          result: data.message || "Request failed",
        });
      }
    } catch (error) {
      setCurrentTask({
        ...newTask,
        status: "error",
        result: error instanceof Error ? error.message : "Request failed",
      });
    }
  };

  // Copy result to clipboard
  const copyResult = () => {
    if (!currentTask?.result) return;
    
    const text = typeof currentTask.result === "string" 
      ? currentTask.result 
      : JSON.stringify(currentTask.result, null, 2);
    
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Post result to chat
  const postToChat = () => {
    if (!currentTask?.result || !onPostToChat) return;

    let content = `🤖 **Friday found:**\n\n`;
    
    if (typeof currentTask.result === "string") {
      content += currentTask.result;
    } else if (currentTask.result.restaurants) {
      content += currentTask.result.restaurants
        .map((r: any, i: number) => `${i + 1}. **${r.name}** ${r.rating ? `⭐ ${r.rating}` : ""} ${r.priceLevel || ""}`)
        .join("\n");
    } else {
      content += JSON.stringify(currentTask.result, null, 2);
    }

    onPostToChat(content);
    
    // Add to history
    setTaskHistory((prev) => [currentTask, ...prev].slice(0, 10));
    setCurrentTask(null);
  };

  // Format elapsed time
  const formatElapsed = (startTime: number) => {
    const seconds = Math.floor((Date.now() - startTime) / 1000);
    if (seconds < 60) return `${seconds}s`;
    const minutes = Math.floor(seconds / 60);
    return `${minutes}m ${seconds % 60}s`;
  };

  // Render result content
  const renderResult = () => {
    if (!currentTask?.result) return null;

    const result = currentTask.result;

    // Handle restaurants
    if (result.restaurants && Array.isArray(result.restaurants)) {
      return (
        <div className="space-y-2">
          {result.restaurants.map((r: any, i: number) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.1 }}
              className="p-3 bg-slate-800/50 hover:bg-slate-800/70 border border-slate-700/50 rounded-xl transition group"
            >
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-orange-500 to-red-500 flex items-center justify-center text-white text-sm font-bold flex-shrink-0">
                  {i + 1}
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="font-medium text-white text-sm">{r.name}</h4>
                  <div className="flex items-center gap-2 mt-1 flex-wrap">
                    {r.rating && (
                      <div className="flex items-center gap-1">
                        <Star size={12} className="text-yellow-500 fill-yellow-500" />
                        <span className="text-yellow-500 text-xs">{r.rating}</span>
                      </div>
                    )}
                    {r.priceLevel && (
                      <span className="text-green-400 text-xs">{r.priceLevel}</span>
                    )}
                  </div>
                  {r.address && (
                    <div className="flex items-center gap-1 mt-1">
                      <MapPin size={10} className="text-slate-500" />
                      <span className="text-xs text-slate-500 truncate">{r.address}</span>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      );
    }

    // Handle string result
    if (typeof result === "string") {
      return (
        <div className="p-4 bg-slate-800/30 rounded-xl">
          <pre className="text-sm text-slate-300 whitespace-pre-wrap font-sans leading-relaxed">
            {result}
          </pre>
        </div>
      );
    }

    // Handle JSON result
    return (
      <div className="p-4 bg-slate-800/30 rounded-xl overflow-auto max-h-96">
        <pre className="text-xs text-slate-400 whitespace-pre-wrap">
          {JSON.stringify(result, null, 2)}
        </pre>
      </div>
    );
  };

  if (!isOpen) return null;

  return (
    <motion.div
      initial={{ x: 400, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: 400, opacity: 0 }}
      className="w-[420px] bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 border-l border-slate-800/50 flex flex-col h-full"
    >
      {/* Header */}
      <div className="p-4 border-b border-slate-800/50 bg-gradient-to-r from-violet-900/20 to-purple-900/20">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-violet-500 via-purple-500 to-fuchsia-500 flex items-center justify-center text-2xl shadow-lg shadow-purple-500/30">
              🤖
            </div>
            <div>
              <h3 className="font-bold text-white text-lg flex items-center gap-2">
                Friday
                <Sparkles className="w-4 h-4 text-violet-400" />
              </h3>
              <p className="text-xs text-slate-400">AI Browser Agent</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-slate-800 rounded-xl transition"
          >
            <X size={20} className="text-slate-400" />
          </button>
        </div>
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto">
        {/* No active task - show quick actions */}
        {!currentTask && (
          <div className="p-4 space-y-4">
            <div className="text-center py-6">
              <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-violet-500/20 to-purple-500/20 border border-violet-500/20 flex items-center justify-center mx-auto mb-4">
                <Globe className="w-10 h-10 text-violet-400" />
              </div>
              <h4 className="text-white font-semibold text-lg">What can I help with?</h4>
              <p className="text-slate-500 text-sm mt-1">I can browse the web and complete tasks for you</p>
            </div>

            {/* Quick Actions */}
            <div className="space-y-2">
              <p className="text-xs text-slate-500 font-medium uppercase tracking-wider px-1">Quick Actions</p>
              <div className="grid grid-cols-2 gap-2">
                {QUICK_ACTIONS.map((action, i) => (
                  <button
                    key={i}
                    onClick={() => startTask(action.query)}
                    className="p-3 bg-slate-800/50 hover:bg-violet-500/20 border border-slate-700/50 hover:border-violet-500/30 rounded-xl text-left transition group"
                  >
                    <action.icon size={18} className="text-slate-400 group-hover:text-violet-400 mb-2" />
                    <p className="text-sm text-slate-300 group-hover:text-white font-medium">{action.label}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* History */}
            {taskHistory.length > 0 && (
              <div className="pt-4 border-t border-slate-800/50">
                <button
                  onClick={() => setShowHistory(!showHistory)}
                  className="flex items-center justify-between w-full px-1 mb-2"
                >
                  <span className="text-xs text-slate-500 font-medium uppercase tracking-wider">Recent Tasks</span>
                  {showHistory ? <ChevronUp size={14} className="text-slate-500" /> : <ChevronDown size={14} className="text-slate-500" />}
                </button>
                <AnimatePresence>
                  {showHistory && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="space-y-2 overflow-hidden"
                    >
                      {taskHistory.slice(0, 5).map((task) => (
                        <button
                          key={task.id}
                          onClick={() => startTask(task.query)}
                          className="w-full p-3 bg-slate-800/30 hover:bg-slate-800/50 rounded-xl text-left transition"
                        >
                          <p className="text-sm text-slate-300 truncate">{task.query}</p>
                          <p className="text-xs text-slate-500 mt-1">
                            {task.status === "completed" ? "✓ Completed" : "⚠ " + task.status}
                          </p>
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
          </div>
        )}

        {/* Active Task */}
        {currentTask && (
          <div className="p-4 space-y-4">
            {/* Task Query */}
            <div className="p-3 bg-slate-800/30 rounded-xl">
              <p className="text-xs text-slate-500 mb-1">Your request:</p>
              <p className="text-sm text-white">{currentTask.query}</p>
            </div>

            {/* Status */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {currentTask.status === "pending" && (
                  <>
                    <Loader2 size={16} className="text-violet-400 animate-spin" />
                    <span className="text-sm text-slate-400">Starting...</span>
                  </>
                )}
                {currentTask.status === "running" && (
                  <>
                    <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                    <span className="text-sm text-green-400">Running</span>
                  </>
                )}
                {currentTask.status === "completed" && (
                  <>
                    <CheckCircle size={16} className="text-green-500" />
                    <span className="text-sm text-green-400">Completed</span>
                  </>
                )}
                {currentTask.status === "error" && (
                  <>
                    <X size={16} className="text-red-500" />
                    <span className="text-sm text-red-400">Failed</span>
                  </>
                )}
              </div>
              <div className="flex items-center gap-1 text-xs text-slate-500">
                <Clock size={12} />
                {formatElapsed(currentTask.startedAt)}
              </div>
            </div>

            {/* Live Preview Button */}
            {currentTask.liveUrl && currentTask.status === "running" && (
              <div className="space-y-2">
                <button
                  onClick={() => setShowLivePreview(!showLivePreview)}
                  className="w-full p-3 bg-gradient-to-r from-violet-600/20 to-purple-600/20 hover:from-violet-600/30 hover:to-purple-600/30 border border-violet-500/30 rounded-xl flex items-center justify-center gap-2 transition"
                >
                  <Eye size={16} className="text-violet-400" />
                  <span className="text-sm text-violet-300 font-medium">
                    {showLivePreview ? "Hide Live Preview" : "Watch Live"}
                  </span>
                  <ExternalLink size={14} className="text-violet-400" />
                </button>

                <AnimatePresence>
                  {showLivePreview && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 300, opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="rounded-xl overflow-hidden border border-slate-700/50"
                    >
                      <iframe
                        src={currentTask.liveUrl}
                        className="w-full h-full bg-slate-900"
                        title="Live Browser Preview"
                      />
                    </motion.div>
                  )}
                </AnimatePresence>

                <a
                  href={currentTask.liveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block text-center text-xs text-slate-500 hover:text-violet-400 transition"
                >
                  Open in new tab ↗
                </a>
              </div>
            )}

            {/* Steps Progress */}
            {currentTask.steps && currentTask.steps.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs text-slate-500 font-medium">Progress:</p>
                <div className="space-y-1 max-h-32 overflow-y-auto">
                  {currentTask.steps.slice(-5).map((step, i) => (
                    <div key={i} className="flex items-start gap-2 text-xs">
                      <Zap size={12} className="text-violet-400 mt-0.5 flex-shrink-0" />
                      <span className="text-slate-400">{step}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Result */}
            {(currentTask.status === "completed" || currentTask.status === "error") && currentTask.result && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-slate-500 font-medium uppercase tracking-wider">Result</p>
                  <div className="flex gap-1">
                    <button
                      onClick={copyResult}
                      className="p-1.5 hover:bg-slate-800 rounded-lg transition"
                      title="Copy"
                    >
                      {copied ? <Check size={14} className="text-green-400" /> : <Copy size={14} className="text-slate-500" />}
                    </button>
                    <button
                      onClick={() => startTask(currentTask.query)}
                      className="p-1.5 hover:bg-slate-800 rounded-lg transition"
                      title="Retry"
                    >
                      <RefreshCw size={14} className="text-slate-500" />
                    </button>
                  </div>
                </div>

                {renderResult()}

                {/* Action Buttons */}
                <div className="flex gap-2 pt-2">
                  {onPostToChat && (
                    <button
                      onClick={postToChat}
                      className="flex-1 py-2.5 bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 rounded-xl text-white text-sm font-medium flex items-center justify-center gap-2 transition shadow-lg shadow-violet-500/20"
                    >
                      <MessageSquare size={16} />
                      Post to Chat
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setTaskHistory((prev) => [currentTask, ...prev].slice(0, 10));
                      setCurrentTask(null);
                    }}
                    className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 rounded-xl text-slate-300 text-sm font-medium transition"
                  >
                    Done
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Input */}
      <div className="p-4 border-t border-slate-800/50 bg-slate-900/50">
        <div className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask Friday anything..."
            className="flex-1 bg-slate-800/50 border border-slate-700/50 rounded-xl px-4 py-3 text-sm text-white placeholder-slate-500 outline-none focus:border-violet-500/50 focus:ring-2 focus:ring-violet-500/20 transition"
            onKeyDown={(e) => e.key === "Enter" && !currentTask && startTask(input)}
            disabled={currentTask?.status === "pending" || currentTask?.status === "running"}
          />
          <button
            onClick={() => startTask(input)}
            disabled={!input.trim() || currentTask?.status === "pending" || currentTask?.status === "running"}
            className="px-4 py-3 bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 disabled:from-slate-700 disabled:to-slate-700 rounded-xl transition shadow-lg shadow-violet-500/20 disabled:shadow-none"
          >
            {currentTask?.status === "running" ? (
              <Loader2 size={18} className="text-white animate-spin" />
            ) : (
              <Send size={18} className="text-white" />
            )}
          </button>
        </div>
        <p className="text-xs text-slate-600 text-center mt-2">
          Powered by Browser Use MCP • Tasks may take 30-60s
        </p>
      </div>
    </motion.div>
  );
}