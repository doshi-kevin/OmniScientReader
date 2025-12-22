// Enhanced Intelligence Pipeline for Friday - Omniscient Reader
// Stores messages with deep context and retrieves from long-term memory

import { storeMessage, getUserContainer, getGroupContainer, getUserProfile } from "./supermemory";

export interface IntelligenceResult {
  stored: boolean;
  containerTag: string;
  shouldRespond: boolean;
  memoryId?: string;
  profileUpdated?: boolean;
}

/**
 * Main message processing function
 * 
 * This is called for EVERY message in WhatsApp to:
 * 1. Filter out meaningless messages
 * 2. Store meaningful messages in Supermemory
 * 3. Build up user profiles over time
 * 
 * Supermemory automatically extracts facts and builds profiles,
 * so we don't need to manually parse - just store everything meaningful!
 */
export async function processMessage(
  message: string,
  senderId: string,
  senderName: string,
  chatId: string,
  chatType: "dm" | "group",
  groupId?: string,
  participantIds?: string[]
): Promise<IntelligenceResult> {
  console.log(`[Intel] Processing: "${message.slice(0, 60)}..." from ${senderName}`);

  // Skip Friday commands - these are for Friday, not about the user
  if (message.toLowerCase().startsWith("friday")) {
    console.log("[Intel] Skipping Friday command");
    return { stored: false, containerTag: "", shouldRespond: true };
  }

  // Filter very short messages (but not too aggressively!)
  // Even "I'm busy" or "love it" can be meaningful
  if (message.trim().length < 2) {
    console.log("[Intel] Skipping very short message");
    return { stored: false, containerTag: "", shouldRespond: false };
  }

  // Skip pure emoji responses (single emoji)
  const emojiRegex = /^[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F900}-\u{1F9FF}\u{1F1E0}-\u{1F1FF}]$/u;
  if (emojiRegex.test(message.trim())) {
    console.log("[Intel] Skipping single emoji");
    return { stored: false, containerTag: "", shouldRespond: false };
  }

  // Skip common acknowledgments (but store if they have context!)
  const acknowledgments = ["ok", "okay", "k", "kk", "thanks", "thx", "ty", "np", "lol", "haha", "lmao"];
  const lowerMsg = message.toLowerCase().trim();
  if (acknowledgments.includes(lowerMsg) && message.split(/\s+/).length === 1) {
    console.log("[Intel] Skipping simple acknowledgment");
    return { stored: false, containerTag: "", shouldRespond: false };
  }

  // Store in user's personal container
  // Supermemory will automatically extract facts via its Profile API
  const containerTag = getUserContainer(senderName);

  try {
    // ENHANCED FORMAT: Include rich metadata for better fact extraction
    // Instead of just "Kevin: message", include:
    // - Timestamp
    // - Chat context (DM vs group)
    // - Explicit formatting to help Supermemory extract facts

    const timestamp = new Date().toISOString().split('T')[0]; // YYYY-MM-DD

    // Format message with rich context for better fact extraction
    let enrichedMessage = `${senderName} said: "${message}". `;

    // Add temporal context
    enrichedMessage += `On ${timestamp}. `;

    // Add conversation context
    if (chatType === "dm") {
      enrichedMessage += `In a direct message conversation. `;
    } else {
      enrichedMessage += `In a group conversation. `;
    }

    // Add explicit fact hints to help Supermemory extract better
    // This helps Supermemory identify key information
    const lowerMsg = message.toLowerCase();

    if (lowerMsg.includes('baby') || lowerMsg.includes('child') || lowerMsg.includes('son') || lowerMsg.includes('daughter')) {
      enrichedMessage += `[FAMILY UPDATE] `;
    }
    if (lowerMsg.includes('trip') || lowerMsg.includes('travel') || lowerMsg.includes('vacation')) {
      enrichedMessage += `[TRAVEL PLAN] `;
    }
    if (lowerMsg.includes('project') || lowerMsg.includes('work') || lowerMsg.includes('meeting')) {
      enrichedMessage += `[WORK/PROJECT] `;
    }
    if (lowerMsg.includes('lunch') || lowerMsg.includes('dinner') || lowerMsg.includes('food') || lowerMsg.includes('eat')) {
      enrichedMessage += `[FOOD/DINING] `;
    }
    if (lowerMsg.includes('like') || lowerMsg.includes('love') || lowerMsg.includes('hate') || lowerMsg.includes('don\'t')) {
      enrichedMessage += `[PREFERENCE] `;
    }

    console.log(`[Intel] Storing enriched message: "${enrichedMessage.slice(0, 100)}..."`);

    const result = await storeMessage(senderName, enrichedMessage, containerTag);

    if (result) {
      console.log(`[Intel] ✓ Stored message for ${senderName} (${result.id})`);

      // ALSO store in group container if this is a group chat
      // This allows Friday to remember group-wide context
      // E.g., "The team decided to use React" - everyone should know this
      if (chatType === "group" && groupId) {
        const groupTag = getGroupContainer(groupId);
        await storeMessage(senderName, enrichedMessage, groupTag);
        console.log(`[Intel] ✓ Also stored in group ${groupTag}`);
      }

      return {
        stored: true,
        containerTag,
        shouldRespond: false,
        memoryId: result.id,
        profileUpdated: true
      };
    } else {
      console.log("[Intel] ✗ Failed to store message");
      return { stored: false, containerTag, shouldRespond: false };
    }
  } catch (error) {
    console.error("[Intel] Storage error:", error);
    return { stored: false, containerTag, shouldRespond: false };
  }
}

/**
 * Get conversation context for a user
 * 
 * This retrieves:
 * 1. Static profile (long-term facts about the user)
 * 2. Dynamic profile (recent conversation context)
 * 3. Relevant memories based on current query
 * 
 * Use this before responding to ANY message to get full context
 */
export async function getConversationContext(
  userName: string,
  currentMessage: string
): Promise<{
  static: string[];
  dynamic: string[];
  relevantMemories: { content: string; score: number }[];
  totalMemories: number;
}> {
  try {
    const containerTag = getUserContainer(userName);
    
    // Use Supermemory's profile API
    const profile = await getUserProfile(containerTag, currentMessage);
    
    if (!profile) {
      console.log(`[Context] No profile found for ${userName}`);
      return {
        static: [],
        dynamic: [],
        relevantMemories: [],
        totalMemories: 0
      };
    }

    // Extract relevant memories from search results
    const relevantMemories = profile.searchResults?.results?.map(r => ({
      content: r.content,
      score: r.score || 0
    })) || [];

    console.log(`[Context] Retrieved ${profile.profile.static.length} static + ${profile.profile.dynamic.length} dynamic facts`);
    console.log(`[Context] Found ${relevantMemories.length} relevant memories`);

    return {
      static: profile.profile.static || [],
      dynamic: profile.profile.dynamic || [],
      relevantMemories,
      totalMemories: profile.searchResults?.total || 0
    };
  } catch (error) {
    console.error(`[Context] Error getting context for ${userName}:`, error);
    return {
      static: [],
      dynamic: [],
      relevantMemories: [],
      totalMemories: 0
    };
  }
}

/**
 * Get context for multiple participants (group chat)
 * 
 * Returns profiles for all participants
 */
export async function getGroupContext(
  participantNames: string[],
  currentMessage: string
): Promise<Record<string, {
  static: string[];
  dynamic: string[];
  relevantMemories: { content: string; score: number }[];
}>> {
  const contexts: Record<string, any> = {};

  for (const name of participantNames) {
    const context = await getConversationContext(name, currentMessage);
    contexts[name] = context;
  }

  return contexts;
}

/**
 * Format context for LLM prompt
 * 
 * Takes the context from getConversationContext and formats it
 * into a clean string that can be injected into an LLM prompt
 */
export function formatContextForPrompt(context: {
  static: string[];
  dynamic: string[];
  relevantMemories: { content: string; score: number }[];
}, userName: string): string {
  let formatted = `\n=== Context about ${userName} ===\n\n`;

  if (context.static.length > 0) {
    formatted += `Long-term facts:\n`;
    context.static.forEach(fact => {
      formatted += `- ${fact}\n`;
    });
    formatted += `\n`;
  }

  if (context.dynamic.length > 0) {
    formatted += `Recent context:\n`;
    context.dynamic.forEach(fact => {
      formatted += `- ${fact}\n`;
    });
    formatted += `\n`;
  }

  if (context.relevantMemories.length > 0) {
    formatted += `Relevant past conversations:\n`;
    context.relevantMemories.slice(0, 5).forEach((mem, idx) => {
      formatted += `${idx + 1}. ${mem.content}\n`;
    });
  }

  return formatted;
}