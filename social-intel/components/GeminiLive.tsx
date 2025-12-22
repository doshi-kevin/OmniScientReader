"use client";

import { useState, useRef, useEffect } from "react";
import { Mic, MicOff, Video, VideoOff, Save, X } from "lucide-react";

interface GeminiLiveProps {
  userName: string;
  chatPartnerName?: string;
  onClose: () => void;
}

type SessionMode = "voice" | "video" | "screen";

export default function GeminiLive({ userName, chatPartnerName, onClose }: GeminiLiveProps) {
  const [isConnected, setIsConnected] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [mode, setMode] = useState<SessionMode>("voice");
  const [transcript, setTranscript] = useState<string[]>([]);
  const [status, setStatus] = useState("Initializing...");
  const [isSaving, setIsSaving] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    initializeSession();
    return () => {
      cleanup();
    };
  }, []);

  async function initializeSession() {
    try {
      setStatus("Ready to start");
      setIsConnected(true);
    } catch (error) {
      console.error("[Gemini Live] Initialization error:", error);
      setStatus(`Error: ${error}`);
    }
  }

  async function startRecording() {
    try {
      setStatus("Starting recording...");

      let stream: MediaStream;

      if (mode === "voice") {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } else if (mode === "video") {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: true
        });
      } else {
        // Screen sharing mode
        stream = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: true
        });
      }

      streamRef.current = stream;

      // Create MediaRecorder to capture audio
      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: "audio/webm",
      });

      const audioChunks: Blob[] = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunks.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        // Process complete recording when stopped
        const audioBlob = new Blob(audioChunks, { type: "audio/webm" });
        await processAudioWithGemini(audioBlob);
      };

      mediaRecorder.start();
      mediaRecorderRef.current = mediaRecorder;
      setIsRecording(true);
      setStatus(`Recording (${mode} mode)... Click Stop when done`);

    } catch (error) {
      console.error("[Gemini Live] Recording error:", error);
      setStatus(`Recording error: ${error}`);
    }
  }

  async function processAudioWithGemini(audioBlob: Blob) {
    try {
      setStatus("Processing with Gemini...");

      // Convert blob to base64
      const reader = new FileReader();
      reader.readAsDataURL(audioBlob);

      reader.onloadend = async () => {
        const base64Audio = (reader.result as string).split(",")[1];

        // Send to our API endpoint
        const response = await fetch("/api/gemini-live/stream", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "process_audio",
            userName,
            chatPartnerName,
            audioData: base64Audio,
          }),
        });

        const data = await response.json();

        if (data.success) {
          // Add to transcript
          setTranscript(prev => [
            ...prev,
            `You: [Audio message]`,
            `Gemini: ${data.response}`
          ]);
          setStatus("Ready to record again");
        } else {
          setStatus(`Error: ${data.error}`);
        }
      };
    } catch (error) {
      console.error("[Gemini Live] Process error:", error);
      setStatus(`Process error: ${error}`);
    }
  }

  function stopRecording() {
    if (mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current = null;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }

    setIsRecording(false);
    setStatus("Recording stopped");
  }

  async function saveToSupermemory() {
    if (transcript.length === 0) {
      alert("No conversation to save");
      return;
    }

    try {
      setIsSaving(true);
      setStatus("Saving to Supermemory...");

      const response = await fetch("/api/gemini-live/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_session",
          userName,
          chatPartnerName,
          transcript: transcript.join("\n"),
        }),
      });

      const data = await response.json();

      if (data.success) {
        setStatus("Saved to Supermemory!");
        setTimeout(() => setStatus("Ready to start"), 2000);
      } else {
        setStatus(`Save error: ${data.error}`);
      }

    } catch (error) {
      console.error("[Gemini Live] Save error:", error);
      setStatus(`Save error: ${error}`);
    } finally {
      setIsSaving(false);
    }
  }

  function cleanup() {
    stopRecording();
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl w-full max-w-2xl mx-4 flex flex-col max-h-[80vh]">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
          <div>
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
              Gemini Live Session
            </h2>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {chatPartnerName ? `About: ${chatPartnerName}` : "General conversation"}
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
          >
            <X size={24} />
          </button>
        </div>

        {/* Status Bar */}
        <div className="px-4 py-2 bg-gray-50 dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700">
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-600 dark:text-gray-300">
              {status}
            </span>
            <div className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} />
              <span className="text-xs text-gray-500">
                {isConnected ? 'Connected' : 'Disconnected'}
              </span>
            </div>
          </div>
        </div>

        {/* Mode Selector */}
        <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700">
          <div className="flex gap-2">
            <button
              onClick={() => setMode("voice")}
              disabled={isRecording}
              className={`flex-1 py-2 px-4 rounded-lg font-medium transition-colors ${
                mode === "voice"
                  ? "bg-blue-500 text-white"
                  : "bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600"
              } disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              Voice Only
            </button>
            <button
              onClick={() => setMode("video")}
              disabled={isRecording}
              className={`flex-1 py-2 px-4 rounded-lg font-medium transition-colors ${
                mode === "video"
                  ? "bg-blue-500 text-white"
                  : "bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600"
              } disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              Video
            </button>
            <button
              onClick={() => setMode("screen")}
              disabled={isRecording}
              className={`flex-1 py-2 px-4 rounded-lg font-medium transition-colors ${
                mode === "screen"
                  ? "bg-blue-500 text-white"
                  : "bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600"
              } disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              Screen Share
            </button>
          </div>
        </div>

        {/* Transcript Display */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {transcript.length === 0 ? (
            <div className="text-center text-gray-500 dark:text-gray-400 py-8">
              No conversation yet. Start recording to begin.
            </div>
          ) : (
            transcript.map((line, idx) => (
              <div
                key={idx}
                className={`p-2 rounded-lg ${
                  line.startsWith("You:")
                    ? "bg-blue-50 dark:bg-blue-900/20"
                    : "bg-gray-50 dark:bg-gray-700"
                }`}
              >
                <p className="text-sm text-gray-800 dark:text-gray-200">{line}</p>
              </div>
            ))
          )}
        </div>

        {/* Controls */}
        <div className="p-4 border-t border-gray-200 dark:border-gray-700">
          <div className="flex gap-3">
            {!isRecording ? (
              <button
                onClick={startRecording}
                disabled={!isConnected}
                className="flex-1 py-3 px-4 bg-green-500 hover:bg-green-600 text-white rounded-lg font-medium transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {mode === "voice" && <Mic size={20} />}
                {mode === "video" && <Video size={20} />}
                {mode === "screen" && <Video size={20} />}
                Start Recording
              </button>
            ) : (
              <button
                onClick={stopRecording}
                className="flex-1 py-3 px-4 bg-red-500 hover:bg-red-600 text-white rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
              >
                {mode === "voice" && <MicOff size={20} />}
                {mode === "video" && <VideoOff size={20} />}
                {mode === "screen" && <VideoOff size={20} />}
                Stop Recording
              </button>
            )}

            <button
              onClick={saveToSupermemory}
              disabled={transcript.length === 0 || isSaving}
              className="py-3 px-4 bg-purple-500 hover:bg-purple-600 text-white rounded-lg font-medium transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Save size={20} />
              {isSaving ? "Saving..." : "Save"}
            </button>
          </div>

          <p className="text-xs text-gray-500 dark:text-gray-400 mt-3 text-center">
            Conversations are automatically transcribed and can be saved to Supermemory
          </p>
        </div>
      </div>
    </div>
  );
}
