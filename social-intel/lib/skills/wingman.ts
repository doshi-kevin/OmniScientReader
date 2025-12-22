import Groq from "groq-sdk";
import { addMemory, searchMemories } from "@/lib/supermemory";

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY! });

// Container prefixes for romantic/wingman data
export const getWingmanContainer = (userId: string) => `wingman_${userId}`;
export const getCrushContainer = (userId: string, crushId: string) =>
  `crush_${[userId, crushId].sort().join("_")}`;

export interface FlirtAnalysis {
  flirtLevel: number;
  vibe: string;
  interests: string[];
  sharedTopics: string[];
  openings: string[];
  crushName: string;
}

export interface WingmanResponse {
  suggestedLine: string;
  style: "cheesy" | "smooth" | "witty" | "genuine" | "playful";
  confidence: number;
  alternatives: string[];
  context: string;
  warning?: string;
}

// Analyze conversation for flirting opportunities
async function analyzeFlirtContext(
  messages: { sender: string; content: string }[],
  userName: string,
  crushName: string
): Promise<FlirtAnalysis> {
  const conversationText = messages
    .slice(-15)
    .map((m) => `${m.sender}: ${m.content}`)
    .join("\n");

  if (!conversationText) {
    return {
      flirtLevel: 3,
      vibe: "starting",
      interests: [],
      sharedTopics: [],
      openings: [],
      crushName,
    };
  }

  const prompt = `Analyze this conversation between ${userName} and ${crushName} for wingman advice.

CONVERSATION:
${conversationText}

Return ONLY valid JSON:
{
  "flirtLevel": 1-10 (current flirtiness),
  "vibe": "friendly/flirty/playful/serious/awkward/romantic/supportive",
  "interests": ["${crushName}'s mentioned interests"],
  "sharedTopics": ["topics both discussed"],
  "openings": ["natural ways to continue"],
  "crushName": "${crushName}"
}`;

  try {
    const completion = await groq.chat.completions.create({
      model: "llama-3.1-70b-versatile",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.5,
      max_tokens: 500,
    });

    const response = completion.choices[0]?.message?.content?.trim() || "";
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
  } catch (error) {
    console.error("[Wingman] Analysis error:", error);
  }

  return {
    flirtLevel: 5,
    vibe: "friendly",
    interests: [],
    sharedTopics: [],
    openings: [],
    crushName,
  };
}

// Generate wingman lines - MAIN FUNCTION
export async function generateWingmanLine(
  messages: { sender: string; content: string }[],
  userName: string,
  crushName: string,
  style: "cheesy" | "smooth" | "witty" | "genuine" | "playful" = "smooth"
): Promise<WingmanResponse> {
  console.log(`[Wingman] ========== GENERATING LINE ==========`);
  console.log(`[Wingman] User: ${userName}, Crush: ${crushName}, Style: ${style}`);
  console.log(`[Wingman] Messages received: ${messages.length}`);

  // Build conversation text
  const conversationText = messages
    .slice(-15)
    .map((m) => `${m.sender}: ${m.content}`)
    .join("\n");

  console.log(`[Wingman] Conversation text:\n${conversationText || "(empty)"}`);

  // If no conversation, return a starter
  if (!conversationText || messages.length === 0) {
    console.log(`[Wingman] No conversation - returning starter`);
    return {
      suggestedLine: "Hey! What's the most interesting thing that happened to you today?",
      style,
      confidence: 5,
      alternatives: ["How's your day going?", "I was just thinking about you"],
      context: "Starting fresh - no conversation history yet",
    };
  }

  // Find what crush last said
  const crushMessages = messages.filter((m) => m.sender === crushName);
  const lastCrushMessage = crushMessages[crushMessages.length - 1]?.content || "";
  
  console.log(`[Wingman] Last crush message: "${lastCrushMessage}"`);

  // Get past context about this crush from Supermemory
  let pastContext = "";
  try {
    const memories = await searchMemories(
      `${crushName} likes interests`,
      getCrushContainer(userName, crushName),
      5
    );
    if (memories.length > 0) {
      pastContext = `\nWHAT YOU KNOW ABOUT ${crushName} FROM BEFORE:\n${memories
        .map((m: { content: string }) => `- ${m.content}`)
        .join("\n")}`;
      console.log(`[Wingman] Found ${memories.length} past memories`);
    }
  } catch (e) {
    console.warn("[Wingman] Memory search failed:", e);
  }

  // Analyze conversation
  const analysis = await analyzeFlirtContext(messages, userName, crushName);
  console.log(`[Wingman] Analysis: vibe=${analysis.vibe}, flirtLevel=${analysis.flirtLevel}`);

  const styleGuides: Record<string, string> = {
    cheesy: "Classic cheesy pickup lines, puns, dad-joke style flirting. Fun and silly.",
    smooth: "Cool, confident, James Bond style. Subtle compliments that land naturally.",
    witty: "Clever wordplay, humor that shows intelligence without being pretentious.",
    genuine: "Heartfelt, sincere, showing real interest. Authentic connection.",
    playful: "Teasing, lighthearted banter, fun energy. Keep it light.",
  };

  // Check if they seem upset/distressed
  const distressWords = ["bad day", "upset", "sad", "angry", "frustrated", "hurt", "fell", "accident", "terrible", "awful"];
  const isDistressed = distressWords.some(w => lastCrushMessage.toLowerCase().includes(w));

  const prompt = `You are the ultimate wingman helping ${userName} respond to ${crushName}.

THEIR CONVERSATION:
${conversationText}
${pastContext}

WHAT ${crushName.toUpperCase()} JUST SAID:
"${lastCrushMessage}"

CONVERSATION VIBE: ${analysis.vibe}
FLIRT LEVEL: ${analysis.flirtLevel}/10
${crushName}'s INTERESTS: ${analysis.interests.join(", ") || "discovering..."}
${isDistressed ? "⚠️ IMPORTANT: They seem to be having a difficult time. Be SUPPORTIVE first, not flirty!" : ""}

STYLE: ${style.toUpperCase()}
${styleGuides[style]}

CRITICAL INSTRUCTIONS:
1. Your response MUST directly reference what ${crushName} just said: "${lastCrushMessage}"
2. ${isDistressed ? "They mentioned something difficult - show genuine care and concern FIRST" : "Make it feel natural as a reply to their message"}
3. Don't be generic - make it specific to THIS conversation
4. Keep it 1-2 sentences max

Return ONLY valid JSON:
{
  "suggestedLine": "Your response that DIRECTLY relates to '${lastCrushMessage}'",
  "style": "${style}",
  "confidence": 1-10,
  "alternatives": ["2 more options that also reference their message"],
  "context": "Why this line works for what they said"${isDistressed ? ',\n  "warning": "They seem upset - being supportive is more important than being flirty"' : ''}
}`;

  console.log(`[Wingman] Sending prompt to Groq...`);

  try {
    const completion = await groq.chat.completions.create({
      model: "llama-3.1-70b-versatile",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.8,
      max_tokens: 600,
    });

    const response = completion.choices[0]?.message?.content?.trim() || "";
    console.log(`[Wingman] Groq response: ${response.slice(0, 200)}...`);
    
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      console.log(`[Wingman] ✓ Generated line: "${parsed.suggestedLine}"`);
      return parsed;
    }
  } catch (error) {
    console.error("[Wingman] Groq error:", error);
  }

  // Smart fallback based on last message
  console.log(`[Wingman] Using context-aware fallback`);
  
  if (isDistressed) {
    return {
      suggestedLine: `Oh no, that sounds really rough. Are you okay? I'm here if you want to talk about it.`,
      style: "genuine",
      confidence: 7,
      alternatives: [
        "That sounds difficult. How are you holding up?",
        "I'm sorry you're going through that. Want to tell me more?"
      ],
      context: "They seem to be having a hard time - showing support",
      warning: "They mentioned something difficult - prioritize being supportive"
    };
  }

  return {
    suggestedLine: `That's interesting! Tell me more about that.`,
    style,
    confidence: 6,
    alternatives: [
      "I'd love to hear more about that",
      "Wait, really? What happened?"
    ],
    context: "Encouraging them to share more",
  };
}

// Store crush context for future reference
export async function storeCrushContext(
  userId: string,
  crushId: string,
  crushName: string,
  content: string,
  type: "interest" | "trait" | "moment" | "preference"
): Promise<void> {
  try {
    await addMemory(
      `${crushName}: ${content}`,
      getCrushContainer(userId, crushId),
      {
        type: `crush_${type}`,
        category: "romantic",
        subject: crushName,
        source: "wingman_skill",
      }
    );
    console.log(`[Wingman] Stored: ${crushName} - ${content.slice(0, 50)}`);
  } catch (error) {
    console.error("[Wingman] Storage error:", error);
  }
}

// Extract crush info from conversation
export async function extractCrushInfo(
  messages: { sender: string; content: string }[],
  crushName: string
): Promise<{ interests: string[]; traits: string[]; preferences: string[] }> {
  const crushMessages = messages
    .filter((m) => m.sender === crushName)
    .map((m) => m.content)
    .join("\n");

  if (!crushMessages) {
    return { interests: [], traits: [], preferences: [] };
  }

  const prompt = `Extract info about ${crushName} from their messages:

${crushMessages}

Return ONLY JSON:
{
  "interests": ["hobbies, activities they like"],
  "traits": ["personality traits"],
  "preferences": ["preferences mentioned"]
}`;

  try {
    const completion = await groq.chat.completions.create({
      model: "llama-3.1-8b-instant",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.3,
      max_tokens: 400,
    });

    const response = completion.choices[0]?.message?.content?.trim() || "";
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
  } catch (error) {
    console.error("[Wingman] Extraction error:", error);
  }

  return { interests: [], traits: [], preferences: [] };
}

// Detect if wingman mode is requested
export function detectWingmanTrigger(message: string): {
  triggered: boolean;
  style?: "cheesy" | "smooth" | "witty" | "genuine" | "playful";
} {
  const lowerMsg = message.toLowerCase();
  
  // Must contain "friday"
  if (!lowerMsg.includes("friday")) {
    return { triggered: false };
  }

  const triggers = [
    { pattern: /friday\s+(suggest|give)\s+(me\s+)?a?\s*reply/i, style: "smooth" as const },
    { pattern: /friday\s+wingman/i, style: "smooth" as const },
    { pattern: /friday\s+cheesy/i, style: "cheesy" as const },
    { pattern: /friday\s+smooth/i, style: "smooth" as const },
    { pattern: /friday\s+be\s+(my\s+)?wingman/i, style: "smooth" as const },
    { pattern: /friday\s+help\s+me\s+flirt/i, style: "playful" as const },
    { pattern: /friday\s+witty/i, style: "witty" as const },
    { pattern: /friday\s+genuine/i, style: "genuine" as const },
    { pattern: /friday\s+playful/i, style: "playful" as const },
  ];

  for (const { pattern, style } of triggers) {
    if (pattern.test(message)) {
      return { triggered: true, style };
    }
  }

  return { triggered: false };
}