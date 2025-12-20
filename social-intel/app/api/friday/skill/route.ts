import { NextResponse } from "next/server";
import { searchMemory, getUserContainer } from "@/lib/supermemory";
import { generateText } from "@/lib/llm";

interface SkillRequest {
  message: string;
  messages: { sender: string; senderId: string; content: string }[];
  userId: string;
  userName: string;
  chatId: string;
}

type SkillType = "wingman" | "mental_health" | "profile" | "none";

// Detect which skill to use
function detectSkill(message: string): { skill: SkillType; style?: string; targetName?: string } {
  const lower = message.toLowerCase();

  if (!lower.startsWith("friday")) {
    return { skill: "none" };
  }

  // Profile/dossier triggers - "Friday tell me about Alice" or "Friday what do you know about Bob"
  const profileMatch = message.match(/friday\s+(?:tell\s+me\s+(?:everything\s+)?about|what\s+do\s+you\s+know\s+about|dossier\s+on|profile\s+(?:of|on)?|who\s+is)\s+(.+?)(?:\?|$)/i);
  if (profileMatch) {
    return { skill: "profile", targetName: profileMatch[1].trim() };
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
  if (/friday\s+help\s+me\s+flirt/i.test(message)) {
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
}

// Get the other person in the conversation (not the current user)
function getTargetUser(
  messages: { sender: string; senderId: string; content: string }[],
  currentUserId: string
): { id: string; name: string } | null {
  for (const msg of messages) {
    if (msg.senderId && msg.senderId !== currentUserId && msg.senderId !== "friday") {
      return { id: msg.senderId, name: msg.sender };
    }
  }
  return null;
}

// Fetch ALL memories about a user from Supermemory - comprehensive
async function fetchAllUserMemories(userId: string): Promise<{
  likes: string[];
  dislikes: string[];
  facts: string[];
  relationships: string[];
  health: string[];
  work: string[];
  milestones: string[];
  all: { content: string; type: string; metadata: any }[];
}> {
  const containerTag = getUserContainer(userId);
  console.log(`[Skill] Fetching ALL memories from container: ${containerTag}`);

  const memories = {
    likes: [] as string[],
    dislikes: [] as string[],
    facts: [] as string[],
    relationships: [] as string[],
    health: [] as string[],
    work: [] as string[],
    milestones: [] as string[],
    all: [] as { content: string; type: string; metadata: any }[],
  };

  // Comprehensive searches
  const searches = [
    { query: "like love enjoy prefer favorite", type: "likes" as const },
    { query: "hate dislike avoid annoying frustrating", type: "dislikes" as const },
    { query: "birthday born age anniversary milestone", type: "milestones" as const },
    { query: "work job career company profession study school university", type: "work" as const },
    { query: "friend family partner relationship married dating brother sister mother father", type: "relationships" as const },
    { query: "allergy health diet restriction medical condition", type: "health" as const },
    { query: "live city country home address location", type: "facts" as const },
    { query: "hobby interest passion goal dream plan", type: "facts" as const },
  ];

  for (const search of searches) {
    try {
      const results = await searchMemory(search.query, containerTag, 15);
      for (const r of results) {
        if (r.content && !memories.all.some(m => m.content === r.content)) {
          memories.all.push({ content: r.content, type: search.type, metadata: r.metadata });
          memories[search.type].push(r.content);
        }
      }
    } catch (e) {
      console.warn(`[Skill] Search failed for "${search.query}":`, e);
    }
  }

  // Also try to list all documents in the container
  try {
    const allDocs = await listAllMemories(containerTag);
    for (const doc of allDocs) {
      if (doc.content && !memories.all.some(m => m.content === doc.content)) {
        const type = categorizeMemoryType(doc.content);
        memories.all.push({ content: doc.content, type, metadata: doc.metadata });
        if (type in memories && Array.isArray((memories as any)[type])) {
          (memories as any)[type].push(doc.content);
        }
      }
    }
  } catch (e) {
    console.warn("[Skill] List all failed:", e);
  }

  console.log(`[Skill] Total memories found: ${memories.all.length}`);
  return memories;
}

// List all memories (not search, just list)
async function listAllMemories(containerTag: string): Promise<{ content: string; metadata: any }[]> {
  const API_KEY = process.env.SUPERMEMORY_API_KEY;
  try {
    const response = await fetch("https://api.supermemory.ai/v3/documents/list", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        containerTags: [containerTag],
        limit: 100,
      }),
    });

    if (!response.ok) return [];

    const data = await response.json();
    const docs = data.memories || data.documents || data.results || [];
    
    return docs.map((d: any) => ({
      content: d.content || d.memory || d.text || "",
      metadata: d.metadata || {},
    })).filter((d: any) => d.content);
  } catch {
    return [];
  }
}

function categorizeMemoryType(content: string): string {
  const lower = content.toLowerCase();
  if (lower.includes("birthday") || lower.includes("born") || lower.includes("anniversary")) return "milestones";
  if (lower.includes("like") || lower.includes("love") || lower.includes("enjoy") || lower.includes("favorite")) return "likes";
  if (lower.includes("hate") || lower.includes("dislike") || lower.includes("avoid")) return "dislikes";
  if (lower.includes("work") || lower.includes("job") || lower.includes("company") || lower.includes("study")) return "work";
  if (lower.includes("allerg") || lower.includes("health") || lower.includes("diet")) return "health";
  if (lower.includes("friend") || lower.includes("family") || lower.includes("partner") || lower.includes("married")) return "relationships";
  return "facts";
}

// Generate full profile response
async function generateProfileResponse(
  targetName: string,
  memories: {
    likes: string[];
    dislikes: string[];
    facts: string[];
    relationships: string[];
    health: string[];
    work: string[];
    milestones: string[];
    all: { content: string; type: string; metadata: any }[];
  }
): Promise<any> {
  const sections: { title: string; emoji: string; items: string[] }[] = [];

  if (memories.milestones.length) sections.push({ title: "Important Dates", emoji: "🎂", items: memories.milestones });
  if (memories.likes.length) sections.push({ title: "Likes & Interests", emoji: "💜", items: memories.likes });
  if (memories.dislikes.length) sections.push({ title: "Dislikes & Avoids", emoji: "🚫", items: memories.dislikes });
  if (memories.work.length) sections.push({ title: "Work & Education", emoji: "💼", items: memories.work });
  if (memories.relationships.length) sections.push({ title: "Relationships", emoji: "👥", items: memories.relationships });
  if (memories.health.length) sections.push({ title: "Health & Dietary", emoji: "🏥", items: memories.health });
  if (memories.facts.length) sections.push({ title: "Other Facts", emoji: "📌", items: memories.facts });

  return {
    targetName,
    totalMemories: memories.all.length,
    sections,
    rawMemories: memories.all.slice(0, 50), // Limit for response size
    summary: memories.all.length > 0
      ? `I have ${memories.all.length} memories about ${targetName}.`
      : `I don't have any stored memories about ${targetName} yet. Chat more and I'll learn!`,
  };
}

// Fetch memories about a user from Supermemory (simpler version for wingman)
async function fetchUserMemories(userId: string): Promise<{
  likes: string[];
  dislikes: string[];
  facts: string[];
  all: string[];
}> {
  const containerTag = getUserContainer(userId);
  console.log(`[Skill] Fetching memories from container: ${containerTag}`);

  const memories = {
    likes: [] as string[],
    dislikes: [] as string[],
    facts: [] as string[],
    all: [] as string[],
  };

  // Multiple searches to get comprehensive info
  const searches = [
    { query: "like love enjoy prefer favorite", type: "likes" as const },
    { query: "hate dislike avoid annoying", type: "dislikes" as const },
    { query: "work job study interest hobby", type: "facts" as const },
    { query: "allergy health diet restriction", type: "facts" as const },
  ];

  for (const search of searches) {
    try {
      const results = await searchMemory(search.query, containerTag, 8);
      for (const r of results) {
        if (r.content && !memories.all.includes(r.content)) {
          memories.all.push(r.content);
          memories[search.type].push(r.content);
        }
      }
    } catch (e) {
      console.warn(`[Skill] Search failed for "${search.query}":`, e);
    }
  }

  console.log(`[Skill] Found ${memories.all.length} memories for user ${userId}`);
  return memories;
}

// Generate wingman response
async function generateWingman(
  style: string,
  targetName: string,
  memories: { likes: string[]; dislikes: string[]; facts: string[]; all: string[] },
  recentChat: string
): Promise<any> {
  const stylePrompts: Record<string, string> = {
    smooth: "confident, charming, effortlessly cool - like James Bond at a cocktail party",
    cheesy: "playfully corny, pun-filled, endearingly dorky - make them groan and smile",
    witty: "clever, quick, intellectual humor - sharp but never mean",
    genuine: "sincere, warm, emotionally intelligent - show real interest",
    playful: "flirty, teasing, fun - keep it light and engaging",
  };

  const memoryContext = memories.all.length > 0
    ? `WHAT I KNOW ABOUT ${targetName.toUpperCase()}:
${memories.likes.length ? `✨ Likes: ${memories.likes.slice(0, 5).join("; ")}` : ""}
${memories.dislikes.length ? `🚫 Dislikes: ${memories.dislikes.slice(0, 3).join("; ")}` : ""}
${memories.facts.length ? `📌 Facts: ${memories.facts.slice(0, 4).join("; ")}` : ""}`
    : `I don't have stored memories about ${targetName} yet.`;

  const prompt = `You are Friday, a wingman AI helping craft the perfect reply.

TARGET: ${targetName}
STYLE: ${style} - ${stylePrompts[style] || stylePrompts.smooth}

${memoryContext}

RECENT CONVERSATION:
${recentChat || "(Just starting)"}

TASK: Generate a ${style} reply (1-2 sentences max).

RULES:
- USE the memories! If they hate bananas, DON'T mention bananas. If they love coffee, maybe reference it.
- Match the conversation energy
- Keep it natural, not AI-sounding
- Be ${style} but not over-the-top

Respond with JSON only:
{
  "suggestedLine": "your main suggestion",
  "alternatives": ["alt 1", "alt 2"],
  "context": "brief explanation of why this works",
  "warning": null or "warning if needed"
}`;

  try {
    const response = await generateText(prompt);
    const parsed = JSON.parse(response || "{}");
    return {
      ...parsed,
      style,
      confidence: Math.min(10, 4 + memories.all.length),
      memoriesUsed: memories.all.length,
    };
  } catch (e) {
    console.error("[Skill] Wingman generation failed:", e);
    return {
      suggestedLine: "That's interesting! Tell me more about that.",
      alternatives: ["What made you think of that?", "I'd love to hear more."],
      context: "A safe opener to keep the conversation going",
      style,
      confidence: 3,
      memoriesUsed: 0,
    };
  }
}

// Generate mental health support response
async function generateMentalHealthResponse(
  targetName: string,
  memories: { likes: string[]; dislikes: string[]; facts: string[]; all: string[] },
  recentChat: string
): Promise<any> {
  const memoryContext = memories.all.length > 0
    ? `WHAT I KNOW ABOUT ${targetName}:\n${memories.all.slice(0, 6).map(m => `• ${m}`).join("\n")}`
    : `No stored memories about ${targetName}.`;

  const prompt = `You are Friday, helping someone respond supportively to a friend who may be going through something difficult.

CONTEXT ABOUT ${targetName}:
${memoryContext}

RECENT CONVERSATION:
${recentChat}

TASK: Analyze the emotional situation and suggest a supportive response.

Respond with JSON only:
{
  "emotionalContext": {
    "primaryEmotion": "what they seem to be feeling",
    "intensity": 1-10,
    "isDistressed": true/false,
    "context": "brief analysis"
  },
  "suggestedReply": "your main supportive response",
  "alternatives": ["alt 1", "alt 2"],
  "tone": "empathetic/supportive/validating/etc",
  "approach": "brief description of the approach",
  "doNot": ["things to avoid saying"]
}`;

  try {
    const response = await generateText(prompt);
    return JSON.parse(response || "{}");
  } catch (e) {
    console.error("[Skill] Mental health generation failed:", e);
    return {
      emotionalContext: {
        primaryEmotion: "uncertain",
        intensity: 5,
        isDistressed: false,
        context: "Unable to analyze fully",
      },
      suggestedReply: "I'm here for you. Want to talk about it?",
      alternatives: ["That sounds tough. I'm listening.", "How are you feeling about all this?"],
      tone: "supportive",
      approach: "Open-ended support",
      doNot: ["Don't minimize their feelings", "Don't offer unsolicited advice"],
    };
  }
}

export async function POST(req: Request) {
  try {
    const body: SkillRequest = await req.json();
    const { message, messages, userId, userName, chatId } = body;

    console.log(`[Skill] Processing: "${message.slice(0, 50)}..." from ${userName}`);
    console.log(`[Skill] Chat has ${messages.length} messages`);

    // Detect skill type
    const { skill, style, targetName: explicitTarget } = detectSkill(message);
    console.log(`[Skill] Detected: ${skill}${style ? ` (${style})` : ""}${explicitTarget ? ` target: ${explicitTarget}` : ""}`);

    if (skill === "none") {
      return NextResponse.json({
        success: true,
        skill: "none",
        shouldDisplay: false,
      });
    }

    // === PROFILE SKILL - "Friday tell me about Alice" ===
    if (skill === "profile" && explicitTarget) {
      // Try to find this person in messages to get their ID
      const targetFromMessages = messages.find(
        (m) => m.sender.toLowerCase().includes(explicitTarget.toLowerCase()) && m.senderId !== userId
      );

      let targetId = targetFromMessages?.senderId;
      let targetNameResolved = explicitTarget;

      // If not found in messages, create container from name
      if (!targetId) {
        targetId = explicitTarget.toLowerCase().replace(/\s+/g, "_");
        console.log(`[Skill] Target not in messages, using derived ID: ${targetId}`);
      } else {
        targetNameResolved = targetFromMessages?.sender || explicitTarget;
      }

      const allMemories = await fetchAllUserMemories(targetId);
      const profileResponse = await generateProfileResponse(targetNameResolved, allMemories);

      return NextResponse.json({
        success: true,
        skill: "profile",
        shouldDisplay: true,
        privateToUser: true,
        response: profileResponse,
        targetUser: targetNameResolved,
        memoriesFound: allMemories.all.length,
      });
    }

    // Find the target user (the other person in the chat)
    const target = getTargetUser(messages, userId);
    
    if (!target) {
      console.log("[Skill] No target user found in messages");
      return NextResponse.json({
        success: true,
        skill,
        shouldDisplay: true,
        privateToUser: true,
        response: skill === "wingman"
          ? {
              suggestedLine: "Hey! What's on your mind?",
              alternatives: ["How's your day going?"],
              style: style || "smooth",
              confidence: 3,
              context: "Starting fresh - no conversation history yet",
              memoriesUsed: 0,
            }
          : {
              suggestedReply: "I'm here if you want to talk.",
              alternatives: ["What's going on?"],
              tone: "supportive",
              approach: "Open invitation",
            },
      });
    }

    console.log(`[Skill] Target user: ${target.name} (${target.id})`);

    // === FETCH MEMORIES FROM SUPERMEMORY ===
    const memories = await fetchUserMemories(target.id);

    // Format recent chat for context
    const recentChat = messages
      .slice(-15)
      .map((m) => `${m.sender}: ${m.content}`)
      .join("\n");

    // Generate appropriate response
    let response: any;

    if (skill === "wingman") {
      response = await generateWingman(style || "smooth", target.name, memories, recentChat);
    } else if (skill === "mental_health") {
      response = await generateMentalHealthResponse(target.name, memories, recentChat);
    }

    return NextResponse.json({
      success: true,
      skill,
      shouldDisplay: true,
      privateToUser: true,
      response,
      targetUser: target.name,
      memoriesFound: memories.all.length,
    });
  } catch (error) {
    console.error("[Skill] Error:", error);
    return NextResponse.json(
      {
        success: false,
        skill: "none",
        shouldDisplay: false,
        error: error instanceof Error ? error.message : "Skill failed",
      },
      { status: 500 }
    );
  }
}