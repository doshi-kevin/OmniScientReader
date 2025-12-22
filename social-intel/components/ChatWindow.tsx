"use client";

import { useState, useEffect, useRef } from "react";
import { Send, Sparkles, Brain, Loader2, Search, X, Upload, Mic, Image as ImageIcon, StopCircle, Video } from "lucide-react";
import { useSocket } from "@/hooks/useSocket";
import type { Message as MessageType } from "@/types";
import JarvisChat from "./JarvisChat";
import GeminiLive from "./GeminiLive";

interface FridaySuggestion {
  suggestion: string;
  confidence: number;
  context: {
    keywords: string[];
    factsUsed: number;
    staticFacts: string[];
    dynamicFacts: string[];
    relevantMemories: string[];
  };
}

interface JarvisResult {
  result: string;
  taskId: string;
  steps: string[];
  liveUrl?: string;
}

interface ChatWindowProps {
  chatId: string;
  chatName: string;
  chatType: "dm" | "group";
  currentUserId: string;
  currentUserName: string;
}

export default function ChatWindow({
  chatId,
  chatName,
  chatType,
  currentUserId,
  currentUserName,
}: ChatWindowProps) {
  const [messages, setMessages] = useState<MessageType[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [fridaySuggestion, setFridaySuggestion] = useState<FridaySuggestion | null>(null);
  const [loadingSuggestion, setLoadingSuggestion] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Jarvis state - Now using JarvisChat component
  const [showJarvisChat, setShowJarvisChat] = useState(false);
  const [jarvisInitialQuery, setJarvisInitialQuery] = useState<string | undefined>(undefined);

  // Gemini Live state
  const [showGeminiLive, setShowGeminiLive] = useState(false);

  // Media upload state
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [fileProcessing, setFileProcessing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Friday Intelligence Panel - Always visible context
  const [showFridayPanel, setShowFridayPanel] = useState(true);
  const [contextMemories, setContextMemories] = useState<{
    static: string[];
    dynamic: string[];
    total: number;
  }>({ static: [], dynamic: [], total: 0 });
  const [autoSuggestion, setAutoSuggestion] = useState<string | null>(null);
  const [loadingAutoSuggestion, setLoadingAutoSuggestion] = useState(false);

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
    if (!chatId) {
      console.log("[ChatWindow] No chatId, clearing messages");
      setMessages([]);
      return;
    }

    console.log(`[ChatWindow] 📥 Fetching messages for chat: ${chatId}`);
    setLoading(true);

    fetch(`/api/messages?chatId=${chatId}`)
      .then((res) => {
        console.log(`[ChatWindow] 📬 Fetch response status: ${res.status}`);
        return res.json();
      })
      .then((data) => {
        console.log(`[ChatWindow] 📨 Received data:`, data);
        if (Array.isArray(data)) {
          console.log(`[ChatWindow] ✓ Setting ${data.length} messages`);
          setMessages(data);
        } else {
          console.error("[ChatWindow] ✗ Data is not an array:", data);
          setMessages([]);
        }
      })
      .catch((error) => {
        console.error("[ChatWindow] ✗ Error fetching messages:", error);
        setMessages([]);
      })
      .finally(() => {
        console.log("[ChatWindow] 🏁 Fetch complete");
        setLoading(false);
      });
  }, [chatId]);

  // Listen for new messages + Auto-suggest with Friday
  useEffect(() => {
    if (onNewMessage) {
      const unsubscribe = onNewMessage((msg: MessageType) => {
        if (msg.chatId === chatId) {
          setMessages((prev) =>
            prev.find((m) => m.id === msg.id) ? prev : [...prev, msg]
          );

          // FRIDAY: Auto-suggest when someone else sends a message
          const senderName = msg.sender?.name || 'Unknown';
          console.log(`[ChatWindow] New message from ${senderName} (ID: ${msg.senderId}), current user: ${currentUserId}`);
          if (msg.senderId !== currentUserId && msg.sender) {
            console.log('[ChatWindow] Triggering Friday suggestion...');
            requestFridaySuggestion(msg.content, senderName);
          } else {
            console.log('[ChatWindow] Skipping Friday (own message)');
          }
        }
      });
      return () => { if (typeof unsubscribe === "function") unsubscribe(); };
    }
  }, [chatId, onNewMessage, currentUserId]);

  // Load context memories when chat changes
  useEffect(() => {
    if (chatName && chatType === "dm") {
      loadContextMemories();
    }
  }, [chatName, chatType]);

  // Scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, fridaySuggestion]);

  /**
   * Load available memories about the current chat person
   */
  const loadContextMemories = async () => {
    if (!chatName) return;

    try {
      console.log(`[Friday Context] Loading memories for ${chatName}`);
      const response = await fetch(`/api/intelligence?userName=${encodeURIComponent(chatName)}&message=`);
      const data = await response.json();

      if (data.success) {
        setContextMemories({
          static: data.context.static || [],
          dynamic: data.context.dynamic || [],
          total: data.totalMemories || 0,
        });
        console.log(`[Friday Context] Loaded ${data.totalMemories} memories`);

        // Auto-generate a conversation starter based on recent context
        if (data.context.dynamic.length > 0 || data.context.static.length > 0) {
          generateAutoSuggestion(data.context);
        }
      }
    } catch (error) {
      console.error('[Friday Context] Failed to load memories:', error);
    }
  };

  /**
   * Generate automatic suggestion based on available context
   */
  const generateAutoSuggestion = async (context: { static: string[]; dynamic: string[] }) => {
    setLoadingAutoSuggestion(true);

    try {
      // Get the last message FROM THE CHAT PARTNER (what they said to us)
      // We want Friday to help US (currentUser) reply to THEM (chatName)
      const lastMessage = messages.length > 0 ? messages[messages.length - 1].content : null;
      const lastMessageSender = messages.length > 0 ? messages[messages.length - 1].senderId : null;

      // CRITICAL FIX: Determine who sent the last message
      // If THEY sent it, we're replying to them - use their name as sender
      // If WE sent it, we need context about them - use our name as sender
      const isTheirMessage = lastMessageSender && lastMessageSender !== currentUserId;

      console.log(`[Friday] Last message from: ${isTheirMessage ? chatName : currentUserName}`);
      console.log(`[Friday] Suggesting reply for: ${currentUserName} to ${chatName}`);

      const response = await fetch('/api/friday/suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: lastMessage || `Start a conversation with ${chatName}`,
          senderName: isTheirMessage ? chatName : currentUserName, // Who sent the last message
          currentUserName, // Who needs the suggestion (always current user)
        }),
      });

      const data = await response.json();

      if (data.success && data.suggestion) {
        setAutoSuggestion(data.suggestion);
      }
    } catch (error) {
      console.error('[Friday Auto-Suggestion] Error:', error);
    } finally {
      setLoadingAutoSuggestion(false);
    }
  };

  /**
   * Request Friday suggestion (continuous monitoring)
   */
  const requestFridaySuggestion = async (messageContent: string, senderName: string) => {
    console.log('[ChatWindow] requestFridaySuggestion called');
    console.log('[ChatWindow] Message:', messageContent);
    console.log('[ChatWindow] Sender:', senderName);
    console.log('[ChatWindow] Current User:', currentUserName);

    setLoadingSuggestion(true);
    setFridaySuggestion(null);

    try {
      console.log('[ChatWindow] Fetching /api/friday/suggest...');
      const response = await fetch('/api/friday/suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: messageContent,
          senderName: senderName,
          currentUserName: currentUserName
        })
      });

      console.log('[ChatWindow] Response status:', response.status);

      if (!response.ok) {
        console.error("[ChatWindow] Friday suggestion failed:", response.status);
        return;
      }

      const data = await response.json();
      console.log('[ChatWindow] Friday response data:', data);

      // Only show suggestion if Friday thinks it's relevant
      if (data.success && data.shouldSuggest) {
        console.log('[ChatWindow] Setting Friday suggestion:', data.suggestion);
        setFridaySuggestion({
          suggestion: data.suggestion,
          confidence: data.confidence,
          context: data.context
        });
      } else {
        console.log(`[ChatWindow] No suggestion: ${data.reason || 'not relevant'}`);
      }

    } catch (error) {
      console.error("Friday error:", error);
    } finally {
      setLoadingSuggestion(false);
    }
  };

  // Send message
  const handleSend = async () => {
    if ((!input.trim() && !uploadedFile) || !chatId) return;

    const content = input.trim();
    const file = uploadedFile;

    setInput("");
    setUploadedFile(null);
    setFridaySuggestion(null); // Clear suggestion

    try {
      // If there's a file, upload it to Supermemory first
      if (file) {
        setUploadingFile(true);

        // CRITICAL FIX: Store file in CHAT PARTNER's container, not current user's!
        // Example: Kevin uploads audio recording of Sam talking -> store in SAM's container
        // This way when Friday suggests a reply TO Sam, it can access this context
        console.log(`[ChatWindow] 📎 Uploading file: ${file.name}`);
        console.log(`[ChatWindow] 👤 Uploader (current user): ${currentUserName}`);
        console.log(`[ChatWindow] 💬 About (chat partner): ${chatName}`);
        console.log(`[ChatWindow] 📦 Will store in container: user-${chatName.toLowerCase().replace(/\s+/g, '-')}`);

        const formData = new FormData();
        formData.append("file", file);
        formData.append("userId", currentUserId);
        formData.append("chatId", chatId);
        formData.append("userName", currentUserName); // Who uploaded it
        formData.append("chatPartnerName", chatName); // CRITICAL: Who it's ABOUT

        console.log(`[ChatWindow] 🚀 Calling /api/supermemory/upload...`);

        const uploadResponse = await fetch("/api/supermemory/upload", {
          method: "POST",
          body: formData,
        });

        console.log(`[ChatWindow] 📥 Upload response status: ${uploadResponse.status}`);
        const uploadData = await uploadResponse.json();
        console.log(`[ChatWindow] 📄 Upload result:`, uploadData);
        setUploadingFile(false);

        if (uploadData.success) {
          // File uploaded successfully! Give it a moment to process
          setFileProcessing(true);
          console.log(`[ChatWindow] ✓ File uploaded to Supermemory. Context extraction in progress...`);

          // Add file info to message content
          const fileMessage = content
            ? `${content}\n\n📎 Attached: ${file.name}`
            : `📎 Attached: ${file.name}`;

          const res = await fetch("/api/messages", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              content: fileMessage,
              senderId: currentUserId,
              chatId
            }),
          });

          const savedMsg = await res.json();
          setMessages((prev) =>
            prev.find((m) => m.id === savedMsg.id) ? prev : [...prev, savedMsg]
          );

          if (sendMessage) sendMessage(savedMsg);

          // Store message + file context in Supermemory
          fetch("/api/intelligence", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              message: `${fileMessage}\n\n[File uploaded: ${file.name} - Supermemory is extracting context from ${file.type}]`,
              senderId: currentUserId,
              senderName: currentUserName,
              chatId,
              chatType
            }),
          }).catch(console.error);

          // Reload Friday context after file upload
          // Different file types need different processing times:
          // - PDFs: 10-15 seconds (text extraction + OCR for scanned pages)
          // - Audio/Video: 8-12 seconds (transcription)
          // - Images: 3-5 seconds (OCR)
          let processingDelay = 3000; // Default for images

          if (file.type === 'application/pdf' || file.name.endsWith('.pdf')) {
            processingDelay = 12000; // 12 seconds for PDFs
          } else if (file.type.startsWith('audio/') || file.type.startsWith('video/')) {
            processingDelay = 10000; // 10 seconds for audio/video
          }

          console.log(`[ChatWindow] ⏳ Waiting ${processingDelay/1000}s for Supermemory to process ${file.type || file.name}...`);

          setTimeout(() => {
            console.log(`[ChatWindow] 🔄 Reloading Friday context after file processing...`);
            loadContextMemories();
            setFileProcessing(false);
          }, processingDelay);

          return;
        } else {
          console.error(`[ChatWindow] File upload failed:`, uploadData.error);
          setFileProcessing(false);
          // Continue with regular message even if upload failed
        }
      }

      // Regular text message (no file)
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
      setMessages((prev) =>
        prev.find((m) => m.id === savedMsg.id) ? prev : [...prev, savedMsg]
      );

      if (sendMessage) sendMessage(savedMsg);

      // Store in Supermemory (background)
      fetch("/api/intelligence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: content,
          senderId: currentUserId,
          senderName: currentUserName,
          chatId,
          chatType
        }),
      }).catch(console.error);

    } catch (error) {
      console.error("Send error:", error);
    }
  };

  // Use Friday's suggestion
  const useSuggestion = () => {
    if (fridaySuggestion) {
      setInput(fridaySuggestion.suggestion);
      setFridaySuggestion(null);
    }
  };

  // Jarvis: Execute complex web query
  // Old executeJarvisQuery function removed - now using JarvisChat component

  // TESTING: Simulate receiving a message (for development)
  const simulateIncomingMessage = () => {
    const testMessages = [
      "Want to grab lunch tomorrow?",
      "How's the AI project going?",
      "What do you think about the new feature?",
      "I just had a baby boy!",
      "Let's discuss the budget next week"
    ];
    const randomMessage = testMessages[Math.floor(Math.random() * testMessages.length)];
    // Use chatName for DM, or default to "Sam Altman" if chatName is empty
    const testSender = chatName || "Sam Altman";

    console.log('[ChatWindow] 🧪 SIMULATING INCOMING MESSAGE');
    console.log(`[ChatWindow] Test sender: ${testSender}, Message: ${randomMessage}`);
    requestFridaySuggestion(randomMessage, testSender);
  };

  return (
    <>
      <div className="flex h-full bg-gradient-to-b from-gray-50 to-gray-100">
        {/* Main Chat Area */}
        <div className="flex-1 flex flex-col">
          {/* Header */}
          <div className="bg-white border-b border-gray-200 px-8 py-5 flex items-center justify-between shadow-sm">
            <div>
          <h2 className="text-2xl font-bold text-gray-900">{chatName}</h2>
          <div className="flex items-center gap-2 mt-1">
            <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500 animate-pulse' : 'bg-gray-400'}`} />
            <p className="text-sm text-gray-600 font-medium">
              {isConnected ? "Connected" : "Connecting..."}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-purple-50 to-blue-50 rounded-full border border-purple-200 shadow-sm">
            <Sparkles className="w-5 h-5 text-purple-600" />
            <span className="text-sm font-semibold text-purple-900">Friday watching</span>
          </div>

          {/* Jarvis Button - AI Browser Assistant */}
          <button
            onClick={() => {
              setJarvisInitialQuery(undefined);
              setShowJarvisChat(true);
            }}
            className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-cyan-500 to-blue-600 text-white text-sm font-semibold rounded-xl hover:from-cyan-600 hover:to-blue-700 transition-all shadow-lg hover:shadow-xl transform hover:scale-105"
          >
            <Search className="w-5 h-5" />
            Ask Jarvis
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-8 space-y-6">
        {loading && (
          <div className="text-center">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-purple-200 border-t-purple-600"></div>
            <p className="text-gray-500 mt-2 text-sm">Loading messages...</p>
          </div>
        )}

        {messages.map((msg) => {
          const isOwn = msg.senderId === currentUserId;
          return (
            <div
              key={msg.id}
              className={`flex ${isOwn ? "justify-end" : "justify-start"} animate-fadeIn`}
            >
              <div
                className={`max-w-[75%] rounded-lg px-6 py-4 shadow-lg border-2 ${
                  isOwn
                    ? "bg-gradient-to-br from-purple-400 via-purple-500 to-purple-600 text-white border-purple-300"
                    : "bg-gradient-to-br from-yellow-100 via-yellow-50 to-amber-100 text-gray-900 border-yellow-300"
                }`}
              >
                {!isOwn && (
                  <div className="text-xs font-bold mb-2 text-amber-900">
                    {msg.sender?.name}
                  </div>
                )}
                <p className="text-base leading-relaxed font-medium">{msg.content}</p>
                <div className={`text-xs mt-2 font-semibold ${isOwn ? "text-purple-200" : "text-amber-700"}`}>
                  {new Date(msg.timestamp || msg.createdAt || "").toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </div>
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* Friday Suggestion Panel */}
      {(loadingSuggestion || fridaySuggestion) && (
        <div className="border-t border-purple-200 bg-gradient-to-r from-purple-50 via-blue-50 to-purple-50 px-8 py-6 shadow-lg">
          {loadingSuggestion ? (
            <div className="flex items-center gap-4">
              <Loader2 className="w-6 h-6 text-purple-600 animate-spin" />
              <div>
                <span className="text-sm font-semibold text-purple-900">Friday is thinking...</span>
                <p className="text-xs text-purple-600">Searching through memories...</p>
              </div>
            </div>
          ) : fridaySuggestion && (
            <div className="space-y-3">
              {/* Main suggestion */}
              <div className="flex items-start gap-4">
                <div className="flex-shrink-0 mt-1">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center shadow-md">
                    <Sparkles className="w-5 h-5 text-white" />
                  </div>
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-sm font-bold text-purple-900">Friday suggests</span>
                    <div className="px-3 py-1 bg-gradient-to-r from-purple-200 to-blue-200 rounded-full">
                      <span className="text-xs font-bold text-purple-900">
                        {fridaySuggestion.confidence}/10
                      </span>
                    </div>
                  </div>
                  <div className="bg-white rounded-xl px-5 py-4 shadow-md text-base text-gray-800 border border-purple-100 leading-relaxed">
                    {fridaySuggestion.suggestion}
                  </div>
                </div>
                <button
                  onClick={useSuggestion}
                  className="px-6 py-3 bg-gradient-to-r from-purple-600 to-blue-600 text-white text-sm font-semibold rounded-xl hover:from-purple-700 hover:to-blue-700 transition-all shadow-md hover:shadow-lg"
                >
                  Use this
                </button>
              </div>

              {/* Context info */}
              {fridaySuggestion.context && (
                <div className="pl-14 text-xs text-purple-700 flex items-center gap-4">
                  <div className="flex items-center gap-1.5">
                    <Brain className="w-4 h-4" />
                    <span className="font-medium">{fridaySuggestion.context.factsUsed} memories used</span>
                  </div>
                  {fridaySuggestion.context.keywords.length > 0 && (
                    <div className="flex items-center gap-1.5">
                      <span className="font-medium">Keywords:</span>
                      <span>{fridaySuggestion.context.keywords.join(", ")}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Input */}
      <div className="bg-white border-t border-gray-200 px-8 py-5 shadow-lg">
        {/* File Preview & Processing Status */}
        {uploadedFile && (
          <div className="mb-3 px-4 py-3 bg-blue-50 rounded-lg border border-blue-200 flex items-center gap-3">
            <ImageIcon className="w-5 h-5 text-blue-600" />
            <div className="flex-1">
              <p className="text-sm font-medium text-gray-900">{uploadedFile.name}</p>
              <p className="text-xs text-gray-600">
                {(uploadedFile.size / 1024 / 1024).toFixed(2)} MB • Will be analyzed by Friday
              </p>
            </div>
            <button
              onClick={() => setUploadedFile(null)}
              className="text-red-600 hover:text-red-700"
              disabled={uploadingFile}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Upload Progress */}
        {uploadingFile && (
          <div className="mb-3 px-4 py-3 bg-purple-50 rounded-lg border border-purple-200 flex items-center gap-3">
            <Loader2 className="w-5 h-5 text-purple-600 animate-spin" />
            <p className="text-sm text-purple-900">Uploading to Supermemory...</p>
          </div>
        )}

        {/* Processing Status */}
        {fileProcessing && (
          <div className="mb-3 px-4 py-3 bg-green-50 rounded-lg border border-green-200 flex items-center gap-3">
            <Loader2 className="w-5 h-5 text-green-600 animate-spin" />
            <p className="text-sm text-green-900">Friday is analyzing the file and extracting context...</p>
          </div>
        )}

        <div className="flex gap-3 items-end">
          {/* Media Upload Buttons */}
          <div className="flex gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.txt"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) setUploadedFile(file);
              }}
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="w-10 h-10 rounded-xl bg-white border-2 border-purple-300 hover:border-purple-500 hover:bg-purple-50 flex items-center justify-center transition-colors"
              title="Upload file"
            >
              <Upload className="w-5 h-5 text-purple-600" />
            </button>

            {!isRecording ? (
              <button
                onClick={async () => {
                  try {
                    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                    const recorder = new MediaRecorder(stream);
                    const chunks: Blob[] = [];

                    recorder.ondataavailable = (e) => chunks.push(e.data);
                    recorder.onstop = () => {
                      const blob = new Blob(chunks, { type: "audio/webm" });
                      const file = new File([blob], "recording.webm", { type: "audio/webm" });
                      setUploadedFile(file);
                      stream.getTracks().forEach(track => track.stop());
                    };

                    recorder.start();
                    setMediaRecorder(recorder);
                    setIsRecording(true);
                  } catch (error) {
                    console.error("Microphone error:", error);
                    alert("Could not access microphone");
                  }
                }}
                className="w-10 h-10 rounded-xl bg-white border-2 border-purple-300 hover:border-red-500 hover:bg-red-50 flex items-center justify-center transition-colors"
                title="Record audio"
              >
                <Mic className="w-5 h-5 text-purple-600" />
              </button>
            ) : (
              <button
                onClick={() => {
                  if (mediaRecorder) {
                    mediaRecorder.stop();
                    setMediaRecorder(null);
                    setIsRecording(false);
                  }
                }}
                className="w-10 h-10 rounded-xl bg-red-500 border-2 border-red-600 hover:bg-red-600 flex items-center justify-center transition-colors animate-pulse"
                title="Stop recording"
              >
                <StopCircle className="w-5 h-5 text-white" />
              </button>
            )}
          </div>

          {/* Text Input */}
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={(e) => e.key === "Enter" && !e.shiftKey && handleSend()}
            placeholder="Type your message..."
            className="flex-1 px-5 py-3 border-2 border-purple-300 rounded-xl text-base text-gray-900 bg-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all font-medium"
          />
          <button
            onClick={handleSend}
            disabled={!input.trim() && !uploadedFile}
            className="px-8 py-3 bg-gradient-to-r from-purple-600 to-blue-600 text-white font-semibold rounded-xl hover:from-purple-700 hover:to-blue-700 disabled:from-gray-300 disabled:to-gray-300 disabled:cursor-not-allowed transition-all shadow-md hover:shadow-lg flex items-center gap-2"
          >
            <Send className="w-5 h-5" />
            Send
          </button>
        </div>
        <p className="text-xs text-gray-500 mt-2">
          💡 Upload photos, videos, or audio for Friday to analyze and remember
        </p>
      </div>
    </div>

      {/* Friday Intelligence Sidebar - Always Visible */}
      {showFridayPanel && chatType === "dm" && (
        <div className="w-96 bg-gradient-to-b from-purple-50 to-blue-50 border-l-2 border-purple-200 flex flex-col">
          {/* Sidebar Header */}
          <div className="bg-gradient-to-r from-purple-600 to-blue-600 px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Brain className="w-6 h-6 text-white" />
              <h3 className="text-lg font-bold text-white">Friday Intelligence</h3>
            </div>
            <button
              onClick={() => setShowFridayPanel(false)}
              className="text-white hover:bg-white hover:bg-opacity-20 rounded-lg p-1.5"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Sidebar Content */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {/* Auto-Generated Suggestion - PROMINENTLY DISPLAYED */}
            {loadingAutoSuggestion && (
              <div className="bg-gradient-to-br from-purple-100 to-blue-100 rounded-xl p-5 border-2 border-purple-300 shadow-lg">
                <div className="flex items-center gap-3">
                  <Loader2 className="w-6 h-6 text-purple-600 animate-spin" />
                  <span className="text-sm font-semibold text-purple-900">
                    Friday is composing a suggested message...
                  </span>
                </div>
              </div>
            )}

            {autoSuggestion && (
              <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-xl p-6 border-3 border-green-400 shadow-xl">
                <div className="flex items-center gap-2 mb-4">
                  <Sparkles className="w-6 h-6 text-green-600" />
                  <h4 className="text-base font-bold text-green-900">Suggested Message</h4>
                </div>
                <div className="bg-white rounded-lg p-4 mb-4 border-2 border-green-200">
                  <p className="text-base text-gray-800 leading-relaxed whitespace-pre-wrap">
                    {autoSuggestion}
                  </p>
                </div>
                <div className="flex gap-3">
                  <button
                    onClick={() => {
                      setInput(autoSuggestion);
                      setAutoSuggestion(null);
                    }}
                    className="flex-1 px-5 py-3 bg-gradient-to-r from-green-600 to-emerald-600 text-white text-sm font-bold rounded-lg hover:from-green-700 hover:to-emerald-700 transition-all shadow-md hover:shadow-lg"
                  >
                    Use This Message
                  </button>
                  <button
                    onClick={() => {
                      const lastMsg = messages.length > 0 ? messages[messages.length - 1] : null;
                      if (lastMsg) {
                        generateAutoSuggestion({ static: contextMemories.static, dynamic: contextMemories.dynamic });
                      }
                    }}
                    disabled={loadingAutoSuggestion}
                    className="px-5 py-3 bg-white border-2 border-green-600 text-green-700 text-sm font-bold rounded-lg hover:bg-green-50 transition-all shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
                    title="Generate a different suggestion"
                  >
                    {loadingAutoSuggestion ? '...' : '↻'}
                  </button>
                </div>
              </div>
            )}

            {/* Context Summary - Show top 5 recent facts */}
            <div>
              <h4 className="text-xs font-bold text-gray-600 mb-2 flex items-center gap-2">
                <Brain className="w-4 h-4" />
                <span>Context ({contextMemories.dynamic.length} recent facts)</span>
              </h4>

              {/* Show only top 5 dynamic facts - most relevant */}
              {contextMemories.dynamic.length > 0 && (
                <div className="bg-white rounded-lg p-3 border border-blue-200 shadow-sm">
                  <ul className="space-y-1.5">
                    {contextMemories.dynamic.slice(0, 5).map((fact, idx) => (
                      <li key={idx} className="text-xs text-gray-700 flex items-start gap-2">
                        <span className="text-blue-500">•</span>
                        <span>{fact}</span>
                      </li>
                    ))}
                  </ul>
                  {contextMemories.dynamic.length > 5 && (
                    <p className="text-xs text-blue-600 mt-2">+ {contextMemories.dynamic.length - 5} more...</p>
                  )}
                </div>
              )}

              {/* No Memories */}
              {contextMemories.dynamic.length === 0 && (
                <div className="bg-amber-50 rounded-lg p-3 border border-amber-200">
                  <p className="text-xs text-amber-800">
                    No memories yet. Start chatting!
                  </p>
                </div>
              )}
            </div>

            {/* Total Memories */}
            <div className="bg-purple-100 rounded-lg p-4 border border-purple-300">
              <div className="flex items-center gap-2 mb-2">
                <Brain className="w-5 h-5 text-purple-700" />
                <span className="text-sm font-bold text-purple-900">Memory Stats</span>
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-purple-700 font-semibold">{contextMemories.static.length}</p>
                  <p className="text-purple-600 text-xs">Static Facts</p>
                </div>
                <div>
                  <p className="text-blue-700 font-semibold">{contextMemories.dynamic.length}</p>
                  <p className="text-blue-600 text-xs">Recent Facts</p>
                </div>
              </div>
            </div>

            {/* Active Suggestion */}
            {fridaySuggestion && (
              <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-lg p-4 border-2 border-green-300 shadow-md">
                <div className="flex items-center gap-2 mb-3">
                  <Sparkles className="w-5 h-5 text-green-600" />
                  <span className="text-sm font-bold text-green-900">Suggested Reply</span>
                  <div className="px-2 py-0.5 bg-green-200 rounded-full ml-auto">
                    <span className="text-xs font-bold text-green-900">
                      {fridaySuggestion.confidence}/10
                    </span>
                  </div>
                </div>
                <p className="text-sm text-gray-800 mb-3 leading-relaxed">
                  {fridaySuggestion.suggestion}
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={useSuggestion}
                    className="flex-1 px-4 py-2 bg-gradient-to-r from-green-600 to-emerald-600 text-white text-sm font-semibold rounded-lg hover:from-green-700 hover:to-emerald-700 transition-all shadow-md"
                  >
                    Use This Reply
                  </button>
                  <button
                    onClick={() => {
                      const lastMsg = messages.length > 0 ? messages[messages.length - 1] : null;
                      if (lastMsg && lastMsg.senderId !== currentUserId) {
                        requestFridaySuggestion(lastMsg.content, lastMsg.sender.name);
                      }
                    }}
                    disabled={loadingSuggestion}
                    className="px-4 py-2 bg-white border-2 border-green-600 text-green-700 text-sm font-semibold rounded-lg hover:bg-green-50 transition-all shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
                    title="Generate a different reply"
                  >
                    {loadingSuggestion ? '...' : '↻'}
                  </button>
                </div>
              </div>
            )}

            {/* Gemini Live Button */}
            <div className="bg-gradient-to-br from-orange-50 to-red-50 rounded-xl p-5 border-2 border-orange-300 shadow-lg">
              <div className="flex items-center gap-2 mb-3">
                <Video className="w-6 h-6 text-orange-600" />
                <h4 className="text-base font-bold text-orange-900">Gemini Live</h4>
              </div>
              <p className="text-xs text-gray-700 mb-4">
                Have a real-time voice/video conversation with AI and auto-save context to memory
              </p>
              <button
                onClick={() => setShowGeminiLive(true)}
                className="w-full px-4 py-3 bg-gradient-to-r from-orange-500 to-red-500 text-white text-sm font-bold rounded-lg hover:from-orange-600 hover:to-red-600 transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2"
              >
                <Video className="w-5 h-5" />
                Start Live Session
              </button>
              <p className="text-xs text-orange-700 mt-3 text-center">
                💡 Best for: Voice coaching, meeting notes, brainstorming
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Jarvis Chat Component */}
      <JarvisChat
        isOpen={showJarvisChat}
        onClose={() => setShowJarvisChat(false)}
        initialQuery={jarvisInitialQuery}
      />

      {/* Gemini Live Component */}
      {showGeminiLive && (
        <GeminiLive
          userName={currentUserName}
          chatPartnerName={chatType === "dm" ? chatName : undefined}
          onClose={() => setShowGeminiLive(false)}
        />
      )}
      </div>
    </>
  );
}
