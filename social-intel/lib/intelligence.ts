import { extractStructured } from "./llm";
import { addMemory, searchMemory, getUserContainer, getGroupContainer } from "./supermemory";
import { detectSkill, type SkillType } from "./skills";

// Types
export interface ExtractedFact {
  type: "preference" | "relationship" | "experience" | "opinion" | "constraint" | "emotional";
  content: string;
  subject: string;
  object?: string;
  category: string;
  sentiment?: string;
  confidence: number;
  reason?: string;
}

export interface DetectedIntent {
  intent: string;
  params: Record<string, any>;
  confidence: number;
}

export interface IntelligenceResult {
  facts: ExtractedFact[];
  intent: DetectedIntent | null;
  memories: any[];
  constraints: {
    allergies: string[];
    dislikes: string[];
    preferences: string[];
  };
  shouldRespond: boolean;
  detectedSkill?: SkillType;
}

// Fact Extraction Prompt
const FACT_EXTRACTION_PROMPT = `You are extracting facts from chat messages. Extract personal facts, preferences, relationships, experiences, opinions, and emotional states.

IMPORTANT: Focus on meaningful, memorable facts. Include emotional states if someone expresses feelings.

For each fact, provide:
- type: "preference" | "relationship" | "experience" | "opinion" | "constraint" | "emotional"
- content: The fact in third person (e.g., "Alice loves Italian food", "Bob is feeling anxious about work")
- subject: Who this fact is about
- object: Related entity if any
- category: food/work/hobby/health/relationship/family/emotion/mental_health
- sentiment: positive/negative/neutral
- confidence: 0.0-1.0

Return JSON array: [{ type, content, subject, object, category, sentiment, confidence, reason }]

If no facts found, return: []`;

// Extract facts from message
export async function extractFacts(
  message: string,
  senderName: string,
  senderId: string
): Promise<ExtractedFact[]> {
  if (message.length < 10 || message.startsWith("friday")) {
    return [];
  }

  try {
    const facts = await extractStructured<ExtractedFact[]>(
      FACT_EXTRACTION_PROMPT,
      `${senderName} says: "${message}"`
    );

    if (Array.isArray(facts)) {
      return facts.map((f) => ({
        ...f,
        subject: f.subject || senderName,
        confidence: f.confidence || 0.7,
      }));
    }
  } catch (error) {
    console.error("[Intel] Fact extraction error:", error);
  }

  return [];
}

// Intent Detection Prompt
const INTENT_DETECTION_PROMPT = `Detect the intent of this message. Focus on actionable requests.

Intent types:
- SEARCH_FOOD: Looking for restaurants/food
- SEARCH_ACTIVITY: Looking for activities/events
- SEARCH_INFO: Looking for information
- ASK_FRIDAY: Explicitly asking Friday for help
- SKILL_TRIGGER: Asking Friday to help respond, wingman mode, etc.
- NONE: General conversation

Return JSON:
{
  "intent": "INTENT_TYPE",
  "params": { extracted parameters },
  "confidence": 0.0-1.0
}`;

export async function detectIntent(
  message: string,
  chatContext?: string
): Promise<DetectedIntent> {
  const content = chatContext
    ? `Message: "${message}"\nContext: ${chatContext}`
    : `Message: "${message}"`;

  try {
    const result = await extractStructured<DetectedIntent>(
      INTENT_DETECTION_PROMPT,
      content
    );

    if (result && result.intent) {
      return {
        intent: result.intent,
        params: result.params || {},
        confidence: result.confidence || 0.5,
      };
    }
  } catch (error) {
    console.error("[Intel] Intent detection error:", error);
  }

  return { intent: "NONE", params: {}, confidence: 1 };
}

// Main Pipeline
export async function processMessage(
  message: string,
  senderId: string,
  senderName: string,
  chatId: string,
  chatType: "dm" | "group",
  groupId?: string,
  participantIds?: string[]
): Promise<IntelligenceResult> {
  const result: IntelligenceResult = {
    facts: [],
    intent: null,
    memories: [],
    constraints: { allergies: [], dislikes: [], preferences: [] },
    shouldRespond: false,
    detectedSkill: "none",
  };

  console.log(`[Intel] Processing: "${message.slice(0, 60)}..." from ${senderName}`);

  // Check for skill triggers first
  const { skill } = detectSkill(message);
  result.detectedSkill = skill;
  
  if (skill !== "none") {
    console.log(`[Intel] Skill detected: ${skill}`);
    result.shouldRespond = false; // Let the skill handler respond
    return result;
  }

  try {
    // 1. Extract Facts
    const facts = await extractFacts(message, senderName, senderId);
    result.facts = facts;
    console.log(`[Intel] Extracted ${facts.length} facts`);

    // 2. Store ALL facts
    const storePromises: Promise<any>[] = [];

    for (const fact of facts) {
      // Store in user's personal container
      storePromises.push(
        addMemory(fact.content, getUserContainer(senderId), {
          type: fact.type,
          subject: fact.subject,
          object: fact.object,
          category: fact.category,
          sentiment: fact.sentiment,
          confidence: fact.confidence,
          reason: fact.reason,
          source: chatId,
        })
      );

      // Store in group container if group chat
      if (chatType === "group" && groupId) {
        storePromises.push(
          addMemory(fact.content, getGroupContainer(groupId), {
            type: fact.type,
            subject: senderId,
            subjectName: senderName,
            category: fact.category,
            sentiment: fact.sentiment,
          } as any)
        );
      }

      // Store emotional facts in mental health container for future reference
      if (fact.type === "emotional" || fact.category === "mental_health") {
        storePromises.push(
          addMemory(fact.content, `mh_user_${senderId}`, {
            type: "emotional_state",
            category: "mental_health",
            subject: senderName,
            sentiment: fact.sentiment,
          })
        );
      }
    }

    // Fire and forget storage
    Promise.all(storePromises)
      .then(() => console.log(`[Intel] Stored ${storePromises.length} memories`))
      .catch((err) => console.error("[Intel] Storage error:", err));

    // 3. Detect Intent
    const intent = await detectIntent(message);
    result.intent = intent;
    console.log(`[Intel] Intent: ${intent.intent} (${intent.confidence})`);

    // 4. Check if Friday should respond
    const fridayPatterns = [
      /friday/i,
      /\?.*restaurant/i,
      /find.*food/i,
      /suggest.*place/i,
    ];

    result.shouldRespond = fridayPatterns.some((p) => p.test(message));

    return result;
  } catch (error) {
    console.error("[Intel] Processing error:", error);
    return result;
  }
}

// Search for relevant memories
export async function searchRelevantMemories(
  query: string,
  userId: string,
  chatType: "dm" | "group",
  groupId?: string
): Promise<any[]> {
  const results: any[] = [];

  try {
    // Search user's memories
    const userMemories = await searchMemory(query, getUserContainer(userId), 5);
    results.push(...userMemories);

    // Search group memories if applicable
    if (chatType === "group" && groupId) {
      const groupMemories = await searchMemory(query, getGroupContainer(groupId), 5);
      results.push(...groupMemories);
    }
  } catch (error) {
    console.error("[Intel] Memory search error:", error);
  }

  return results;
}