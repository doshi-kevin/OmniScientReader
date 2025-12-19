import { extractStructured, generateText } from "./llm";
import { 
  addMemory, 
  searchMemory, 
  getGroupConstraints,
  getUserContainer, 
  getGroupContainer,
  MemoryType,
  MemoryCategory 
} from "./supermemory";

// Types
export interface ExtractedFact {
  type: MemoryType;
  content: string;
  subject: string;
  object?: string;
  category?: MemoryCategory;
  sentiment: "positive" | "negative" | "neutral";
  confidence: number;
  reason?: string;
}

export interface DetectedIntent {
  intent: IntentType;
  params: Record<string, any>;
  confidence: number;
}

export type IntentType = 
  | "RESTAURANT_SEARCH" | "GIFT_SEARCH" | "EVENT_CREATE" 
  | "FLIGHT_SEARCH" | "RECOMMENDATION" | "REMINDER_SET" 
  | "FRIDAY_SEARCH"  // NEW: Direct Friday invocation
  | "NONE";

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
  systemMessage?: string;
}

// AGGRESSIVE FACT EXTRACTION - Catch EVERYTHING
const FACT_EXTRACTION_PROMPT = `You are an aggressive fact extraction AI for a social intelligence system. Extract EVERY piece of personal information, no matter how small.

EXTRACT ALL OF THESE:
1. PREFERENCES (likes): food, music, movies, colors, activities, places, brands, people they like
2. DISLIKES (hates): anything they don't like, hate, dislike, avoid, can't stand
3. ALLERGIES: food allergies, medical conditions, sensitivities
4. RELATIONSHIPS: mentions of other people (friends, family, colleagues, enemies, crushes)
5. MILESTONES: birthdays, anniversaries, graduation, events, dates
6. FACTS: job, location, age, education, pets, hobbies, skills
7. INTERESTS: hobbies, topics they're interested in
8. CONSTRAINTS: schedule, availability, limitations
9. EMOTIONS: feelings towards people or things
10. OPINIONS: views on topics, people, things

For EACH piece of information, create a separate fact:
{
  "type": "preference|dislike|allergy|milestone|relationship|fact|interest|constraint",
  "content": "Clear statement: [Subject] [verb] [object]",
  "subject": "Person's name this is about",
  "object": "The thing/person they relate to",
  "category": "food|travel|schedule|work|hobby|health|social|finance|entertainment",
  "sentiment": "positive|negative|neutral",
  "confidence": 0.0-1.0,
  "reason": "Why (if mentioned)"
}

CRITICAL RULES:
- Extract MULTIPLE facts from a single message if present
- "I hate Kevin" = relationship fact (negative sentiment towards a person)
- "I like pizza" = preference fact (food)
- "My birthday is March 5" = milestone fact
- "I work at Google" = fact (work)
- "Bob is my friend" = relationship fact
- "I'm allergic to nuts" = allergy fact
- Even jokes or casual mentions should be extracted
- When someone mentions another person BY NAME, ALWAYS create a relationship fact
- Sentiment towards people is CRUCIAL for social graph

EXAMPLES:
"I hate spicy food but love Italian" → 2 facts (dislike + preference)
"Kevin is annoying but Alice is cool" → 2 relationship facts
"My birthday is next week, can't wait!" → 1 milestone fact
"I work at Meta with Sarah" → 2 facts (work fact + relationship with Sarah)

Return a JSON array. Extract as many facts as possible.`;

export async function extractFacts(
  message: string,
  senderName: string,
  senderId: string
): Promise<ExtractedFact[]> {
  const content = `Message from ${senderName}: "${message}"

Remember: Extract EVERY fact. Mentions of people = relationship facts. Likes/dislikes = preference/dislike facts.`;
  
  try {
    const facts = await extractStructured<ExtractedFact[]>(
      FACT_EXTRACTION_PROMPT,
      content
    );
    
    if (Array.isArray(facts) && facts.length > 0) {
      return facts
        .filter(f => f && f.content && f.type)
        .map(f => ({
          ...f,
          subject: f.subject || senderName,
          confidence: f.confidence || 0.8,
          sentiment: f.sentiment || "neutral",
        }));
    }
    
    if (facts && typeof facts === "object" && "facts" in facts) {
      const wrapped = (facts as any).facts;
      if (Array.isArray(wrapped)) return wrapped;
    }
    
    return [];
  } catch (error) {
    console.error("[Intel] Fact extraction error:", error);
    return [];
  }
}

// Intent Detection
const INTENT_DETECTION_PROMPT = `You are an intent classifier.

INTENTS:
- FRIDAY_SEARCH: User directly asks Friday for help ("Hey Friday", "Friday find", "Friday search")
- RESTAURANT_SEARCH: Finding a place to eat ("find restaurant", "where to eat", "hungry", "dinner")
- GIFT_SEARCH: Gift recommendations ("gift for", "what to get", "present")
- EVENT_CREATE: Schedule something ("schedule", "plan", "set up meeting")
- FLIGHT_SEARCH: Find flights ("flights to", "travel to")
- RECOMMENDATION: General recommendations ("suggest", "recommend")
- REMINDER_SET: Set a reminder ("remind me", "don't forget")
- NONE: Just conversation, no action needed

IMPORTANT: If message starts with "Hey Friday" or "Friday," - it's FRIDAY_SEARCH

Extract parameters: cuisine, location, query, recipient, etc.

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

    return { intent: "NONE", params: {}, confidence: 1 };
  } catch (error) {
    console.error("[Intel] Intent detection error:", error);
    return { intent: "NONE", params: {}, confidence: 1 };
  }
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
  };

  console.log(`[Intel] Processing: "${message.slice(0, 60)}..." from ${senderName}`);

  try {
    // 1. Extract Facts
    const facts = await extractFacts(message, senderName, senderId);
    result.facts = facts;
    console.log(`[Intel] Extracted ${facts.length} facts:`, facts.map(f => f.content));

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

      // If it's a relationship fact, also store in the OTHER person's container if they exist
      if (fact.type === "relationship" && fact.object && participantIds) {
        // Try to find if the mentioned person is a participant
        console.log(`[Intel] Relationship detected: ${fact.subject} → ${fact.object}`);
      }
    }

    // Fire and forget storage
    Promise.all(storePromises)
      .then(() => console.log(`[Intel] Stored ${storePromises.length} memories`))
      .catch(err => console.error("[Intel] Storage error:", err));

    // 3. Detect Intent
    const intent = await detectIntent(message);
    result.intent = intent;
    console.log(`[Intel] Intent: ${intent.intent} (${intent.confidence})`);

    // 4. If actionable, gather context
    if (intent.intent !== "NONE" && intent.confidence >= 0.5) {
      result.shouldRespond = true;

      const searchQuery = getSearchQueryForIntent(intent);

      if (chatType === "group" && groupId && participantIds?.length) {
        result.constraints = await getGroupConstraints(groupId, participantIds);
        
        const groupMems = await searchMemory(searchQuery, getGroupContainer(groupId), 15);
        result.memories.push(...groupMems);
        
        for (const pid of participantIds.slice(0, 5)) {
          const userMems = await searchMemory(searchQuery, getUserContainer(pid), 5);
          result.memories.push(...userMems);
        }
      } else {
        const userMems = await searchMemory(searchQuery, getUserContainer(senderId), 10);
        result.memories.push(...userMems);
      }

      console.log(`[Intel] Found ${result.memories.length} relevant memories`);

      result.systemMessage = await generateSystemResponse(
        intent,
        result.memories,
        result.constraints
      );
    }

  } catch (error) {
    console.error("[Intel] Pipeline error:", error);
  }

  return result;
}

function getSearchQueryForIntent(intent: DetectedIntent): string {
  const base: Record<IntentType, string> = {
    RESTAURANT_SEARCH: "food restaurant eat cuisine allergy diet preference dislike hate",
    GIFT_SEARCH: "interest hobby like love prefer birthday gift",
    EVENT_CREATE: "schedule available busy calendar free",
    FLIGHT_SEARCH: "travel fly airline preference",
    RECOMMENDATION: "like prefer enjoy favorite",
    REMINDER_SET: "schedule important date",
    NONE: "",
  };

  let query = base[intent.intent] || "";
  if (intent.params.cuisine) query += ` ${intent.params.cuisine}`;
  if (intent.params.recipient) query += ` ${intent.params.recipient}`;
  
  return query;
}

async function generateSystemResponse(
  intent: DetectedIntent,
  memories: any[],
  constraints: { allergies: string[]; dislikes: string[]; preferences: string[] }
): Promise<string> {
  const memoryTexts = memories
    .map(m => m.content || m.memory || "")
    .filter(Boolean)
    .slice(0, 10);

  const prompt = `You are Friday, a helpful AI assistant. Generate a brief response.

INTENT: ${intent.intent}
PARAMS: ${JSON.stringify(intent.params)}

KNOWN INFO:
${memoryTexts.length ? memoryTexts.map(m => `• ${m}`).join("\n") : "Nothing specific yet."}

CONSTRAINTS:
${constraints.allergies.length ? `🚫 Allergies: ${constraints.allergies.join(", ")}` : ""}
${constraints.dislikes.length ? `👎 Dislikes: ${constraints.dislikes.join(", ")}` : ""}
${constraints.preferences.length ? `👍 Likes: ${constraints.preferences.join(", ")}` : ""}

Respond in 2-3 sentences. Be helpful and mention what you know.`;

  try {
    return await generateText(prompt) || getDefaultResponse(intent.intent);
  } catch {
    return getDefaultResponse(intent.intent);
  }
}

function getDefaultResponse(intent: IntentType): string {
  const defaults: Record<IntentType, string> = {
    RESTAURANT_SEARCH: "I'll help find a restaurant!",
    GIFT_SEARCH: "Let me find some gift ideas!",
    EVENT_CREATE: "I can help schedule that!",
    FLIGHT_SEARCH: "I'll search for flights!",
    RECOMMENDATION: "Here are some recommendations!",
    REMINDER_SET: "I'll remind you!",
    NONE: "",
  };
  return defaults[intent] || "";
}