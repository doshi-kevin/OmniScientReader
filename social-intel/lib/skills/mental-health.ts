import Groq from "groq-sdk";
import { addMemory, searchMemories } from "@/lib/supermemory";

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY! });

// Container prefixes for mental health data
export const getMentalHealthContainer = (userId: string) => `mh_user_${userId}`;
export const getMHConversationContainer = (chatId: string) => `mh_chat_${chatId}`;

export interface EmotionalAnalysis {
  primaryEmotion: string;
  intensity: number; // 1-10
  topics: string[];
  isDistressed: boolean;
  needsSupport: boolean;
  context: string;
}

export interface SupportResponse {
  suggestedReply: string;
  tone: string;
  approach: string;
  alternatives: string[];
  doNot: string[];
  emotionalContext: EmotionalAnalysis;
}

// Analyze emotional content of messages
export async function analyzeEmotionalContent(
  messages: { sender: string; content: string; timestamp?: string }[],
  targetPerson: string
): Promise<EmotionalAnalysis> {
  const conversationText = messages
    .map((m) => `${m.sender}: ${m.content}`)
    .join("\n");

  const prompt = `You are an empathetic emotional intelligence analyzer. Analyze this conversation focusing on ${targetPerson}'s emotional state.

CONVERSATION:
${conversationText}

Analyze ${targetPerson}'s emotional state and return ONLY valid JSON:
{
  "primaryEmotion": "emotion name (e.g., sadness, anxiety, grief, frustration, hope, confusion)",
  "intensity": 1-10 scale,
  "topics": ["list of sensitive topics discussed"],
  "isDistressed": true/false,
  "needsSupport": true/false,
  "context": "brief description of what they're going through"
}`;

  try {
    const completion = await groq.chat.completions.create({
      model: "llama-3.1-70b-versatile",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.3,
      max_tokens: 500,
    });

    const response = completion.choices[0]?.message?.content?.trim() || "";
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
  } catch (error) {
    console.error("[MentalHealth] Analysis error:", error);
  }

  return {
    primaryEmotion: "unknown",
    intensity: 5,
    topics: [],
    isDistressed: false,
    needsSupport: false,
    context: "Unable to analyze",
  };
}

// Generate supportive response suggestions
export async function generateSupportiveResponse(
  messages: { sender: string; content: string }[],
  responderName: string,
  targetPerson: string,
  emotionalContext?: EmotionalAnalysis
): Promise<SupportResponse> {
  const conversationText = messages
    .slice(-15) // Last 15 messages for context
    .map((m) => `${m.sender}: ${m.content}`)
    .join("\n");

  console.log(`[MentalHealth] Generating supportive response for ${responderName} to help ${targetPerson}`);
  console.log(`[MentalHealth] Conversation (${messages.length} messages):`);
  console.log(conversationText.slice(0, 500));

  // If no conversation
  if (!conversationText || messages.length === 0) {
    console.log(`[MentalHealth] No conversation context`);
    return {
      suggestedReply: "I'm here for you. What's going on?",
      tone: "supportive",
      approach: "Open invitation to share",
      alternatives: ["Tell me what's happening", "I'm listening"],
      doNot: ["Don't minimize their feelings"],
      emotionalContext: emotionalContext || {
        primaryEmotion: "unknown",
        intensity: 5,
        topics: [],
        isDistressed: false,
        needsSupport: true,
        context: "No context available",
      },
    };
  }

  // Search for past context about this person's mental health
  let pastContext = "";
  try {
    const memories = await searchMemories(
      `${targetPerson} emotional mental feelings`,
      getMentalHealthContainer(targetPerson),
      5
    );
    if (memories.length > 0) {
      pastContext = `\nPAST CONTEXT ABOUT ${targetPerson}:\n${memories
        .map((m: { content: string }) => `- ${m.content}`)
        .join("\n")}`;
    }
  } catch (e) {
    console.warn("[MentalHealth] Memory search failed:", e);
  }

  const analysis = emotionalContext || (await analyzeEmotionalContent(messages, targetPerson));

  // Find what they specifically said
  const targetMessages = messages.filter(m => m.sender === targetPerson);
  const lastTargetMessage = targetMessages[targetMessages.length - 1]?.content || "";

  const prompt = `You are a compassionate communication coach helping ${responderName} respond to ${targetPerson} who is going through a difficult time.

RECENT CONVERSATION:
${conversationText}
${pastContext}

WHAT ${targetPerson.toUpperCase()} JUST SAID:
"${lastTargetMessage}"

EMOTIONAL ANALYSIS:
- Primary Emotion: ${analysis.primaryEmotion}
- Intensity: ${analysis.intensity}/10
- Topics: ${analysis.topics.join(", ") || "general distress"}
- Distress Level: ${analysis.isDistressed ? "HIGH - needs support" : "Moderate"}
- Context: ${analysis.context}

Generate a thoughtful, empathetic response that ${responderName} can send to support ${targetPerson}.

CRITICAL RULES:
- Directly acknowledge what ${targetPerson} shared (e.g., if they fell off a train, acknowledge THAT specifically)
- Be genuine, not clinical or robotic
- Match the emotional register (don't be cheerful if they're in pain)
- Validate their feelings FIRST before anything else
- Don't try to immediately "fix" or minimize ("at least..." is BAD)
- Keep it conversational, like a caring friend
- If they mentioned something serious (accident, trauma), show genuine concern

Return ONLY valid JSON:
{
  "suggestedReply": "The main response (2-4 sentences, directly references what they shared)",
  "tone": "empathetic/supportive/validating/gentle/caring/concerned",
  "approach": "brief explanation of why this approach fits their situation",
  "alternatives": ["1-2 alternative responses that also acknowledge their specific situation"],
  "doNot": ["specific things to avoid saying in THIS situation"]
}`;

  try {
    const completion = await groq.chat.completions.create({
      model: "llama-3.1-70b-versatile",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.7,
      max_tokens: 800,
    });

    const response = completion.choices[0]?.message?.content?.trim() || "";
    console.log(`[MentalHealth] Raw LLM response:`, response.slice(0, 200));
    
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      return { ...parsed, emotionalContext: analysis };
    }
  } catch (error) {
    console.error("[MentalHealth] Response generation error:", error);
  }

  // Better fallback that acknowledges something happened
  return {
    suggestedReply: `I'm so sorry to hear that. That sounds really difficult. Are you okay? I'm here if you want to talk about it.`,
    tone: "supportive",
    approach: "Generic supportive fallback",
    alternatives: ["That sounds really tough. How are you feeling?", "I'm here for you. Want to tell me more?"],
    doNot: ["Don't minimize their experience"],
    emotionalContext: analysis,
  };
}

// Store emotional context for long-term memory
export async function storeEmotionalContext(
  userId: string,
  personName: string,
  chatId: string,
  analysis: EmotionalAnalysis
): Promise<void> {
  const content = `${personName} expressed ${analysis.primaryEmotion} (intensity: ${analysis.intensity}/10) about: ${analysis.context}. Topics: ${analysis.topics.join(", ")}`;

  try {
    // Store in person's mental health container
    await addMemory(content, getMentalHealthContainer(userId), {
      type: "emotional_state",
      category: "mental_health",
      subject: personName,
      sentiment: analysis.primaryEmotion,
      confidence: analysis.intensity / 10,
      source: chatId,
    });

    // Store in conversation container
    await addMemory(content, getMHConversationContainer(chatId), {
      type: "conversation_emotional_context",
      subject: personName,
    });

    console.log(`[MentalHealth] Stored emotional context for ${personName}`);
  } catch (error) {
    console.error("[MentalHealth] Storage error:", error);
  }
}

// Get historical emotional patterns
export async function getEmotionalHistory(
  userId: string,
  personName: string
): Promise<{ patterns: string[]; recentContext: string[] }> {
  try {
    const memories = await searchMemories(
      `${personName} emotional feelings mental`,
      getMentalHealthContainer(userId),
      10
    );

    return {
      patterns: memories.map((m: { content: string }) => m.content).filter(Boolean),
      recentContext: memories.slice(0, 3).map((m: { content: string }) => m.content).filter(Boolean),
    };
  } catch (error) {
    console.error("[MentalHealth] History fetch error:", error);
    return { patterns: [], recentContext: [] };
  }
}

// Detect if mental health support is needed
export function detectMentalHealthTrigger(message: string): boolean {
  const triggers = [
    /friday\s+(help\s+me\s+respond|what\s+should\s+i\s+say|how\s+do\s+i\s+respond)/i,
    /friday\s+(support|comfort|console)/i,
    /friday\s+they('re|\s+are)\s+(sad|upset|crying|depressed|anxious)/i,
  ];
  return triggers.some((t) => t.test(message));
}