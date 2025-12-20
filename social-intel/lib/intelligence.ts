// Intelligence Pipeline - Stores ALL messages for Supermemory's automatic extraction
import { storeMessage, getUserContainer, getGroupContainer } from "./supermemory";

export interface IntelligenceResult {
  stored: boolean;
  containerTag: string;
  shouldRespond: boolean;
}

// Main processing function - stores EVERY message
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

  // Skip Friday commands - don't store these
  if (message.toLowerCase().startsWith("friday")) {
    console.log("[Intel] Skipping Friday command");
    return { stored: false, containerTag: "", shouldRespond: true };
  }

  // Skip very short messages
  if (message.trim().length < 3) {
    return { stored: false, containerTag: "", shouldRespond: false };
  }

  // Store message in user's container
  // Supermemory will automatically extract facts via its Profile system
  const containerTag = getUserContainer(senderName);
  
  try {
    const result = await storeMessage(senderName, message, containerTag);
    
    if (result) {
      console.log(`[Intel] ✓ Stored message for ${senderName} (${result.id})`);
      
      // Also store in group container if in group chat
      if (chatType === "group" && groupId) {
        const groupTag = getGroupContainer(groupId);
        await storeMessage(senderName, message, groupTag);
        console.log(`[Intel] ✓ Also stored in group ${groupTag}`);
      }
      
      return { stored: true, containerTag, shouldRespond: false };
    } else {
      console.log("[Intel] ✗ Failed to store message");
      return { stored: false, containerTag, shouldRespond: false };
    }
  } catch (error) {
    console.error("[Intel] Storage error:", error);
    return { stored: false, containerTag, shouldRespond: false };
  }
}