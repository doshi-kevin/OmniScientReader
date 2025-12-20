import { NextResponse } from "next/server";
import { 
  getUserProfile, 
  getUserContainer, 
  searchMemory,
  getPersonContext 
} from "@/lib/supermemory";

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

  // Profile triggers - "Friday tell me about Jennifer Aniston"
  const profileMatch = message.match(
    /friday\s+(?:tell\s+me\s+(?:everything\s+)?about|what\s+do\s+you\s+know\s+about|dossier\s+on|profile\s+(?:of|on)?|who\s+is)\s+(.+?)(?:\?|$)/i
  );
  if (profileMatch) {
    return { skill: "profile", targetName: profileMatch[1].trim() };
  }

  // Wingman triggers
  if (/friday\s+(suggest|give)\s+(me\s+)?a?\s*reply/i.test(message)) return { skill: "wingman", style: "smooth" };
  if (/friday\s+(be\s+)?(my\s+)?wingman/i.test(message)) return { skill: "wingman", style: "smooth" };
  if (/friday\s+cheesy/i.test(message)) return { skill: "wingman", style: "cheesy" };
  if (/friday\s+smooth/i.test(message)) return { skill: "wingman", style: "smooth" };
  if (/friday\s+witty/i.test(message)) return { skill: "wingman", style: "witty" };
  if (/friday\s+genuine/i.test(message)) return { skill: "wingman", style: "genuine" };
  if (/friday\s+playful/i.test(message)) return { skill: "wingman", style: "playful" };

  // Mental health triggers
  if (/friday\s+(help\s+me\s+respond|what\s+should\s+i\s+say|how\s+(do|should)\s+i\s+respond)/i.test(message)) {
    return { skill: "mental_health" };
  }
  if (/friday\s+(support|comfort|console)/i.test(message)) {
    return { skill: "mental_health" };
  }

  return { skill: "none" };
}

// Get target user from messages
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

// Build profile response for UI
function buildProfileResponse(
  targetName: string,
  profile: { static: string[]; dynamic: string[] },
  memories: { content: string }[]
): any {
  const sections: { title: string; emoji: string; items: string[] }[] = [];

  // Categorize static facts
  const categories = {
    dates: { title: "Important Dates", emoji: "🎂", items: [] as string[] },
    likes: { title: "Likes & Interests", emoji: "💜", items: [] as string[] },
    dislikes: { title: "Dislikes & Avoids", emoji: "🚫", items: [] as string[] },
    work: { title: "Work & Career", emoji: "💼", items: [] as string[] },
    relationships: { title: "Relationships", emoji: "👥", items: [] as string[] },
    health: { title: "Health & Dietary", emoji: "🏥", items: [] as string[] },
    location: { title: "Location", emoji: "📍", items: [] as string[] },
    facts: { title: "Other Facts", emoji: "📌", items: [] as string[] },
  };

  // Categorize static profile facts
  for (const fact of profile.static) {
    const lower = fact.toLowerCase();
    if (lower.includes("birthday") || lower.includes("born") || lower.includes("anniversary")) {
      categories.dates.items.push(fact);
    } else if (lower.includes("love") || lower.includes("like") || lower.includes("enjoy") || lower.includes("favorite")) {
      categories.likes.items.push(fact);
    } else if (lower.includes("hate") || lower.includes("dislike") || lower.includes("avoid") || lower.includes("allergic")) {
      categories.dislikes.items.push(fact);
    } else if (lower.includes("work") || lower.includes("job") || lower.includes("engineer") || lower.includes("ceo") || lower.includes("career")) {
      categories.work.items.push(fact);
    } else if (lower.includes("married") || lower.includes("partner") || lower.includes("friend") || lower.includes("family")) {
      categories.relationships.items.push(fact);
    } else if (lower.includes("health") || lower.includes("diet") || lower.includes("vegetarian") || lower.includes("vegan")) {
      categories.health.items.push(fact);
    } else if (lower.includes("live") || lower.includes("based") || lower.includes("from") || lower.includes("city")) {
      categories.location.items.push(fact);
    } else {
      categories.facts.items.push(fact);
    }
  }

  // Add dynamic profile as "Recent Activity"
  if (profile.dynamic.length > 0) {
    sections.push({
      title: "Recent Activity",
      emoji: "🕐",
      items: profile.dynamic,
    });
  }

  // Add categorized sections
  for (const [key, cat] of Object.entries(categories)) {
    if (cat.items.length > 0) {
      sections.push(cat);
    }
  }

  // Add raw memories if we have them and sections are empty
  if (sections.length === 0 && memories.length > 0) {
    sections.push({
      title: "What I Remember",
      emoji: "🧠",
      items: memories.slice(0, 15).map(m => m.content),
    });
  }

  const totalFacts = profile.static.length + profile.dynamic.length;

  return {
    targetName,
    totalMemories: totalFacts || memories.length,
    sections,
    summary: totalFacts > 0
      ? `I have ${totalFacts} facts about ${targetName} (${profile.static.length} permanent, ${profile.dynamic.length} recent).`
      : memories.length > 0
      ? `I found ${memories.length} memories about ${targetName}.`
      : `I don't have any stored information about ${targetName} yet. Chat more and I'll learn!`,
  };
}

export async function POST(req: Request) {
  try {
    const body: SkillRequest = await req.json();
    const { message, messages, userId, userName, chatId } = body;

    const { skill, style, targetName: explicitTarget } = detectSkill(message);

    console.log(`[Skill] Detected: ${skill}${style ? ` (${style})` : ""}${explicitTarget ? ` target: ${explicitTarget}` : ""}`);

    if (skill === "none") {
      return NextResponse.json({
        success: true,
        skill: "none",
        shouldDisplay: false,
      });
    }

    // === PROFILE SKILL ===
    if (skill === "profile" && explicitTarget) {
      console.log(`[Skill] Fetching profile for: ${explicitTarget}`);
      
      const containerTag = getUserContainer(explicitTarget);
      
      // Use Profile API - this gives us auto-extracted facts
      const profileData = await getUserProfile(containerTag);
      
      // Also search for raw memories as backup
      const memories = await searchMemory(explicitTarget, containerTag, 20);
      
      const profile = profileData?.profile || { static: [], dynamic: [] };
      
      console.log(`[Skill] Profile: ${profile.static.length} static, ${profile.dynamic.length} dynamic, ${memories.length} raw memories`);

      const profileResponse = buildProfileResponse(explicitTarget, profile, memories);

      return NextResponse.json({
        success: true,
        skill: "profile",
        shouldDisplay: true,
        privateToUser: true,
        response: profileResponse,
        targetUser: explicitTarget,
        memoriesFound: profileResponse.totalMemories,
      });
    }

    // === WINGMAN SKILL ===
    if (skill === "wingman") {
      const target = getTargetUser(messages, userId);
      const targetName = target?.name || "them";
      
      // Get target's profile for context
      let context = "No stored information yet";
      if (target) {
        const containerTag = getUserContainer(target.name);
        const profileData = await getUserProfile(containerTag);
        if (profileData?.profile) {
          const facts = [...profileData.profile.static, ...profileData.profile.dynamic];
          context = facts.slice(0, 5).join("; ") || "No stored information yet";
        }
      }

      return NextResponse.json({
        success: true,
        skill: "wingman",
        shouldDisplay: true,
        privateToUser: true,
        response: {
          suggestedLine: `Hey ${targetName}! What's on your mind today?`,
          alternatives: [
            `I was just thinking about you!`,
            `How's your day going?`,
          ],
          style: style || "smooth",
          confidence: context !== "No stored information yet" ? 7 : 4,
          context,
          memoriesUsed: context !== "No stored information yet" ? 1 : 0,
        },
      });
    }

    // === MENTAL HEALTH SKILL ===
    if (skill === "mental_health") {
      return NextResponse.json({
        success: true,
        skill: "mental_health",
        shouldDisplay: true,
        privateToUser: true,
        response: {
          suggestedReply: "I hear you, and I want you to know that your feelings are valid. I'm here for you.",
          alternatives: [
            "That sounds really difficult. How can I support you?",
            "Thank you for sharing that with me. You're not alone.",
          ],
          tone: "supportive",
          approach: "empathetic listening",
          emotionalContext: {
            primaryEmotion: "support needed",
            intensity: 6,
          },
        },
      });
    }

    return NextResponse.json({
      success: true,
      skill: "none",
      shouldDisplay: false,
    });

  } catch (error) {
    console.error("[Skill] Error:", error);
    return NextResponse.json(
      { success: false, error: String(error) },
      { status: 500 }
    );
  }
}