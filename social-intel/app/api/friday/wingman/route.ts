import { NextResponse } from "next/server";
import { searchMemory, getUserContainer } from "@/lib/supermemory";
import { generateText } from "@/lib/llm";

interface WingmanRequest {
  targetUserId: string;
  targetUserName: string;
  currentUserId: string;
  chatHistory: { sender: string; content: string }[];
  style: "smooth" | "friendly" | "direct" | "flirty";
}

const STYLE_PROMPTS: Record<string, string> = {
  smooth: "confident, charming, witty - like you know a secret they want to hear",
  friendly: "warm, genuine, conversational - like catching up with an old friend",
  direct: "honest, straightforward, no-nonsense - say what you mean",
  flirty: "playful, teasing, subtly romantic - keep them wanting more",
};

export async function POST(req: Request) {
  try {
    const body: WingmanRequest = await req.json();
    const { targetUserId, targetUserName, currentUserId, chatHistory, style = "smooth" } = body;

    if (!targetUserId || !targetUserName) {
      return NextResponse.json({ error: "targetUserId and targetUserName required" }, { status: 400 });
    }

    console.log(`[Wingman] Generating ${style} reply for conversation with ${targetUserName}`);

    // === FETCH MEMORIES FROM SUPERMEMORY ===
    const containerTag = getUserContainer(targetUserId);
    console.log(`[Wingman] Searching memories in container: ${containerTag}`);

    // Multi-query search to get comprehensive info about the target
    const searchQueries = [
      "like love enjoy prefer favorite interest hobby",
      "dislike hate avoid annoying frustrating",
      "work job career profession study school",
      "family friend relationship partner",
      "goal dream plan want wish aspire",
      "allergy dietary restriction health",
    ];

    const allMemories: { content: string; type: string; score: number }[] = [];

    for (const query of searchQueries) {
      try {
        const results = await searchMemory(query, containerTag, 5);
        for (const r of results) {
          if (r.content && !allMemories.some(m => m.content === r.content)) {
            allMemories.push({
              content: r.content,
              type: categorizeMemory(r.content),
              score: r.score || 0.5,
            });
          }
        }
      } catch (e) {
        console.warn(`[Wingman] Search failed for "${query}":`, e);
      }
    }

    console.log(`[Wingman] Found ${allMemories.length} memories about ${targetUserName}`);

    // Build the memory profile
    const memoryProfile = buildMemoryProfile(allMemories, targetUserName);

    // Format recent chat context
    const recentChat = chatHistory
      .slice(-10)
      .map(m => `${m.sender}: ${m.content}`)
      .join("\n");

    // Generate the suggestion
    const prompt = buildWingmanPrompt(targetUserName, memoryProfile, recentChat, style);
    const suggestion = await generateText(prompt);

    // Generate a tip based on what we know
    const tip = generateTip(allMemories, targetUserName);

    // Calculate confidence based on memory quality
    const confidence = Math.min(10, Math.floor(3 + allMemories.length * 0.7));

    return NextResponse.json({
      success: true,
      suggestion: suggestion || getFallbackSuggestion(style),
      style,
      confidence,
      tip,
      memoriesUsed: allMemories.length,
      profile: memoryProfile,
    });
  } catch (error) {
    console.error("[Wingman] Error:", error);
    return NextResponse.json(
      { 
        success: false, 
        error: error instanceof Error ? error.message : "Generation failed",
        suggestion: "Hey, what's on your mind?",
        confidence: 3,
      },
      { status: 500 }
    );
  }
}

function categorizeMemory(content: string): string {
  const lower = content.toLowerCase();
  if (lower.includes("like") || lower.includes("love") || lower.includes("enjoy") || lower.includes("favorite")) return "preference";
  if (lower.includes("hate") || lower.includes("dislike") || lower.includes("avoid")) return "dislike";
  if (lower.includes("work") || lower.includes("job") || lower.includes("study")) return "career";
  if (lower.includes("allerg") || lower.includes("diet") || lower.includes("health")) return "health";
  if (lower.includes("friend") || lower.includes("family") || lower.includes("partner")) return "relationship";
  return "fact";
}

function buildMemoryProfile(memories: { content: string; type: string }[], name: string): string {
  if (memories.length === 0) {
    return `I don't have much stored info about ${name} yet.`;
  }

  const grouped: Record<string, string[]> = {};
  for (const m of memories) {
    if (!grouped[m.type]) grouped[m.type] = [];
    grouped[m.type].push(m.content);
  }

  const lines: string[] = [`What I know about ${name}:`];

  if (grouped.preference?.length) {
    lines.push(`✨ Likes: ${grouped.preference.slice(0, 5).join("; ")}`);
  }
  if (grouped.dislike?.length) {
    lines.push(`🚫 Dislikes: ${grouped.dislike.slice(0, 3).join("; ")}`);
  }
  if (grouped.career?.length) {
    lines.push(`💼 Work/Study: ${grouped.career.slice(0, 2).join("; ")}`);
  }
  if (grouped.health?.length) {
    lines.push(`🏥 Health notes: ${grouped.health.slice(0, 2).join("; ")}`);
  }
  if (grouped.relationship?.length) {
    lines.push(`👥 Relationships: ${grouped.relationship.slice(0, 2).join("; ")}`);
  }
  if (grouped.fact?.length) {
    lines.push(`📌 Other facts: ${grouped.fact.slice(0, 3).join("; ")}`);
  }

  return lines.join("\n");
}

function buildWingmanPrompt(name: string, profile: string, chat: string, style: string): string {
  return `You are a wingman assistant helping craft the perfect reply.

TARGET PERSON: ${name}

${profile}

RECENT CONVERSATION:
${chat || "(Starting fresh conversation)"}

YOUR TASK: Generate ONE short, natural reply (1-2 sentences max).

STYLE: ${STYLE_PROMPTS[style] || STYLE_PROMPTS.smooth}

RULES:
- Use what you know about ${name} to personalize the message
- Reference their interests/dislikes naturally if relevant
- Keep it casual and human - no AI-speak
- Match the conversation's energy
- If you know they hate something, AVOID suggesting it
- If you know they love something, you can subtly reference it

Reply only with the message text, nothing else.`;
}

function generateTip(memories: { content: string; type: string }[], name: string): string {
  const dislikes = memories.filter(m => m.type === "dislike");
  const likes = memories.filter(m => m.type === "preference");

  if (dislikes.length > 0) {
    return `⚠️ Avoid: ${dislikes[0].content}`;
  }
  if (likes.length > 0) {
    return `💡 They like: ${likes[0].content}`;
  }
  return `💡 Ask about their interests to learn more`;
}

function getFallbackSuggestion(style: string): string {
  const fallbacks: Record<string, string> = {
    smooth: "That's interesting! Tell me more about that.",
    friendly: "Hey, that's cool! What else is going on?",
    direct: "Interesting. What's the story there?",
    flirty: "Oh really? Now you've got my attention 😏",
  };
  return fallbacks[style] || fallbacks.smooth;
}