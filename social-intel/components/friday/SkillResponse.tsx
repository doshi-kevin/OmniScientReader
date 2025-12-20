"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { SupportResponse, WingmanResponse } from "@/lib/skills";
import { 
  Heart, 
  HeartHandshake, 
  Sparkles, 
  Copy, 
  Check, 
  ChevronDown, 
  ChevronUp,
  AlertTriangle,
  Brain,
  Zap
} from "lucide-react";

interface SkillResponseProps {
  skill: "mental_health" | "wingman";
  response: SupportResponse | WingmanResponse;
  onUseResponse?: (text: string) => void;
  onDismiss?: () => void;
}

export function SkillResponse({ skill, response, onUseResponse, onDismiss }: SkillResponseProps) {
  const [copied, setCopied] = useState(false);
  const [showAlternatives, setShowAlternatives] = useState(false);
  const [showDetails, setShowDetails] = useState(false);

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleUse = (text: string) => {
    if (onUseResponse) {
      onUseResponse(text);
    } else {
      copyToClipboard(text);
    }
  };

  if (skill === "mental_health") {
    const mhResponse = response as SupportResponse;
    return (
      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -10, scale: 0.95 }}
        className="bg-gradient-to-br from-emerald-900/40 to-teal-900/30 border border-emerald-500/30 rounded-xl p-4 mb-4"
      >
        {/* Header */}
        <div className="flex items-center gap-2 mb-3">
          <div className="p-2 bg-emerald-500/20 rounded-lg">
            <HeartHandshake className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <h3 className="text-emerald-300 font-medium">Friday - Support Mode</h3>
            <p className="text-xs text-emerald-400/60">
              Tone: {mhResponse.tone} • {mhResponse.approach}
            </p>
          </div>
        </div>

        {/* Emotional Context */}
        {mhResponse.emotionalContext && (
          <div className="bg-black/20 rounded-lg p-3 mb-3 text-sm">
            <div className="flex items-center gap-2 mb-1">
              <Brain className="w-4 h-4 text-emerald-400/70" />
              <span className="text-emerald-300/80">Emotional Analysis</span>
            </div>
            <p className="text-zinc-400 text-xs">
              {mhResponse.emotionalContext.primaryEmotion} (intensity: {mhResponse.emotionalContext.intensity}/10)
              {mhResponse.emotionalContext.isDistressed && (
                <span className="ml-2 text-amber-400">• Distressed</span>
              )}
            </p>
            <p className="text-zinc-500 text-xs mt-1">{mhResponse.emotionalContext.context}</p>
          </div>
        )}

        {/* Main Response */}
        <div className="bg-black/30 rounded-lg p-3 mb-3">
          <p className="text-white leading-relaxed">{mhResponse.suggestedReply}</p>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => handleUse(mhResponse.suggestedReply)}
            className="flex-1 flex items-center justify-center gap-2 py-2 px-4 bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/30 rounded-lg text-emerald-300 transition-colors"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? "Copied!" : "Use Response"}
          </button>
          <button
            onClick={() => setShowAlternatives(!showAlternatives)}
            className="p-2 bg-zinc-700/50 hover:bg-zinc-600/50 rounded-lg text-zinc-400 transition-colors"
          >
            {showAlternatives ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>

        {/* Alternatives */}
        <AnimatePresence>
          {showAlternatives && mhResponse.alternatives && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div className="mt-3 space-y-2">
                <p className="text-xs text-zinc-500 uppercase tracking-wide">Alternatives</p>
                {mhResponse.alternatives.map((alt, i) => (
                  <button
                    key={i}
                    onClick={() => handleUse(alt)}
                    className="w-full text-left p-2 bg-black/20 hover:bg-black/30 rounded-lg text-sm text-zinc-300 transition-colors"
                  >
                    {alt}
                  </button>
                ))}
              </div>

              {/* What to Avoid */}
              {mhResponse.doNot && mhResponse.doNot.length > 0 && (
                <div className="mt-3 p-2 bg-red-900/20 border border-red-500/20 rounded-lg">
                  <div className="flex items-center gap-2 text-red-400 text-xs mb-1">
                    <AlertTriangle className="w-3 h-3" />
                    <span>Avoid saying:</span>
                  </div>
                  <ul className="text-xs text-red-300/70 space-y-1">
                    {mhResponse.doNot.map((item, i) => (
                      <li key={i}>• {item}</li>
                    ))}
                  </ul>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    );
  }

  if (skill === "wingman") {
    const wmResponse = response as WingmanResponse;
    const styleColors: Record<string, string> = {
      cheesy: "from-pink-900/40 to-rose-900/30 border-pink-500/30",
      smooth: "from-purple-900/40 to-indigo-900/30 border-purple-500/30",
      witty: "from-amber-900/40 to-orange-900/30 border-amber-500/30",
      genuine: "from-blue-900/40 to-cyan-900/30 border-blue-500/30",
      playful: "from-fuchsia-900/40 to-pink-900/30 border-fuchsia-500/30",
    };

    return (
      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -10, scale: 0.95 }}
        className={`bg-gradient-to-br ${styleColors[wmResponse.style] || styleColors.smooth} border rounded-xl p-4 mb-4`}
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-pink-500/20 rounded-lg">
              <Heart className="w-5 h-5 text-pink-400" />
            </div>
            <div>
              <h3 className="text-pink-300 font-medium">Friday - Wingman Mode</h3>
              <div className="flex items-center gap-2">
                <span className="text-xs px-2 py-0.5 bg-pink-500/20 rounded-full text-pink-300 capitalize">
                  {wmResponse.style}
                </span>
                <span className="text-xs text-zinc-500">
                  Confidence: {wmResponse.confidence}/10
                </span>
              </div>
            </div>
          </div>
          <Sparkles className="w-5 h-5 text-pink-400/50" />
        </div>

        {/* Warning if present */}
        {wmResponse.warning && (
          <div className="flex items-center gap-2 p-2 bg-amber-900/30 border border-amber-500/20 rounded-lg mb-3 text-xs text-amber-300">
            <AlertTriangle className="w-4 h-4" />
            {wmResponse.warning}
          </div>
        )}

        {/* Main Line */}
        <div className="bg-black/30 rounded-lg p-3 mb-3">
          <p className="text-white text-lg leading-relaxed">{wmResponse.suggestedLine}</p>
        </div>

        {/* Context */}
        <p className="text-xs text-zinc-500 mb-3 italic">💡 {wmResponse.context}</p>

        {/* Actions */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => handleUse(wmResponse.suggestedLine)}
            className="flex-1 flex items-center justify-center gap-2 py-2 px-4 bg-pink-500/20 hover:bg-pink-500/30 border border-pink-500/30 rounded-lg text-pink-300 transition-colors"
          >
            {copied ? <Check className="w-4 h-4" /> : <Zap className="w-4 h-4" />}
            {copied ? "Copied!" : "Send It!"}
          </button>
          <button
            onClick={() => setShowAlternatives(!showAlternatives)}
            className="p-2 bg-zinc-700/50 hover:bg-zinc-600/50 rounded-lg text-zinc-400 transition-colors"
          >
            {showAlternatives ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>

        {/* Alternatives */}
        <AnimatePresence>
          {showAlternatives && wmResponse.alternatives && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div className="mt-3 space-y-2">
                <p className="text-xs text-zinc-500 uppercase tracking-wide">More Options</p>
                {wmResponse.alternatives.map((alt, i) => (
                  <button
                    key={i}
                    onClick={() => handleUse(alt)}
                    className="w-full text-left p-2 bg-black/20 hover:bg-black/30 rounded-lg text-sm text-zinc-300 transition-colors"
                  >
                    {alt}
                  </button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    );
  }

  return null;
}

// Loading state component
export function SkillLoading({ skill }: { skill: "mental_health" | "wingman" }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`${
        skill === "mental_health"
          ? "bg-emerald-900/20 border-emerald-500/20"
          : "bg-pink-900/20 border-pink-500/20"
      } border rounded-xl p-4 mb-4`}
    >
      <div className="flex items-center gap-3">
        <div className="animate-spin">
          {skill === "mental_health" ? (
            <HeartHandshake className="w-5 h-5 text-emerald-400" />
          ) : (
            <Heart className="w-5 h-5 text-pink-400" />
          )}
        </div>
        <div>
          <p className={skill === "mental_health" ? "text-emerald-300" : "text-pink-300"}>
            Friday is thinking...
          </p>
          <p className="text-xs text-zinc-500">
            {skill === "mental_health"
              ? "Analyzing emotional context and crafting supportive response"
              : "Reading the vibe and generating the perfect line"}
          </p>
        </div>
      </div>
      <div className="mt-3 h-1 bg-black/30 rounded-full overflow-hidden">
        <motion.div
          className={`h-full ${
            skill === "mental_health" ? "bg-emerald-500/50" : "bg-pink-500/50"
          }`}
          initial={{ width: "0%" }}
          animate={{ width: "100%" }}
          transition={{ duration: 2, ease: "easeInOut", repeat: Infinity }}
        />
      </div>
    </motion.div>
  );
}