import { useState, useCallback } from "react";
import { SupportResponse, WingmanResponse } from "@/lib/skills";

type SkillType = "mental_health" | "wingman" | "none";

interface SkillState {
  isLoading: boolean;
  skill: SkillType | null;
  response: SupportResponse | WingmanResponse | null;
  error: string | null;
  privateToUser: boolean;
}

interface Message {
  sender: string;
  senderId: string;
  content: string;
}

export function useFridaySkill() {
  const [state, setState] = useState<SkillState>({
    isLoading: false,
    skill: null,
    response: null,
    error: null,
    privateToUser: false,
  });

  // Check if a message triggers any skill
  const checkForSkillTrigger = useCallback((message: string): SkillType => {
    // Wingman triggers
    const wingmanPatterns = [
      /friday\s+(suggest|give)\s+(me\s+)?a?\s*reply/i,
      /friday\s+wingman/i,
      /friday\s+(cheesy|smooth|witty|genuine|playful)\s+(line|reply|response)/i,
      /friday\s+be\s+(my\s+)?wingman/i,
      /friday\s+help\s+me\s+flirt/i,
    ];

    for (const pattern of wingmanPatterns) {
      if (pattern.test(message)) return "wingman";
    }

    // Mental health triggers
    const mhPatterns = [
      /friday\s+(help\s+me\s+respond|what\s+should\s+i\s+say|how\s+do\s+i\s+respond)/i,
      /friday\s+(support|comfort|console)/i,
      /friday\s+they('re|\s+are)\s+(sad|upset|crying|depressed|anxious)/i,
    ];

    for (const pattern of mhPatterns) {
      if (pattern.test(message)) return "mental_health";
    }

    return "none";
  }, []);

  // Execute skill
  const executeSkill = useCallback(
    async (
      message: string,
      messages: Message[],
      userId: string,
      userName: string,
      chatId: string
    ) => {
      setState((s) => ({ ...s, isLoading: true, error: null }));

      try {
        const response = await fetch("/api/friday/skill", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message,
            messages,
            userId,
            userName,
            chatId,
          }),
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Skill execution failed");
        }

        if (data.skill === "none" || !data.shouldDisplay) {
          setState({
            isLoading: false,
            skill: null,
            response: null,
            error: null,
            privateToUser: false,
          });
          return null;
        }

        setState({
          isLoading: false,
          skill: data.skill,
          response: data.response,
          error: null,
          privateToUser: data.privateToUser || false,
        });

        return data;
      } catch (error) {
        setState((s) => ({
          ...s,
          isLoading: false,
          error: error instanceof Error ? error.message : "Unknown error",
        }));
        return null;
      }
    },
    []
  );

  // Clear skill response
  const clearSkill = useCallback(() => {
    setState({
      isLoading: false,
      skill: null,
      response: null,
      error: null,
      privateToUser: false,
    });
  }, []);

  return {
    ...state,
    checkForSkillTrigger,
    executeSkill,
    clearSkill,
  };
}

// Helper to get skill-specific styles
export function getSkillStyles(skill: SkillType | null) {
  switch (skill) {
    case "mental_health":
      return {
        primary: "emerald",
        gradient: "from-emerald-900/40 to-teal-900/30",
        border: "border-emerald-500/30",
        text: "text-emerald-300",
        icon: "HeartHandshake",
      };
    case "wingman":
      return {
        primary: "pink",
        gradient: "from-pink-900/40 to-rose-900/30",
        border: "border-pink-500/30",
        text: "text-pink-300",
        icon: "Heart",
      };
    default:
      return null;
  }
}