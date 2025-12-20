import Supermemory from "supermemory";

const client = new Supermemory({
  apiKey: process.env.SUPERMEMORY_API_KEY!,
});

export const getUserContainer = (userId: string) => `user_${userId}`;
export const getGroupContainer = (groupId: string) => `group_${groupId}`;
export const getDMContainer = (u1: string, u2: string) =>
  `dm_${[u1, u2].sort().join("_")}`;

export interface MemoryMetadata {
  type?: string;
  category?: string;
  subject?: string;
  sentiment?: string;
  confidence?: number;
  source?: string;
}

// Add memory
export async function addMemory(
  content: string,
  containerTag: string,
  metadata: MemoryMetadata = {}
) {
  try {
    const result = await client.memories.add({
      content,
      containerTag,
      metadata: { ...metadata, extractedAt: new Date().toISOString() },
    });
    console.log(`[SM] ✓ Added to ${containerTag}:`, content.slice(0, 50));
    return result;
  } catch (error) {
    console.error("[SM] ✗ Add error:", error);
    throw error;
  }
}

// Search memory with proper result parsing
export async function searchMemory(
  query: string,
  containerTag: string,
  limit = 10
): Promise<any[]> {
  try {
    const response = await fetch("https://api.supermemory.ai/v3/search", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${process.env.SUPERMEMORY_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        q: query,
        containerTags: [containerTag],
        limit,
      }),
    });

    if (!response.ok) {
      console.error(`[SM] Search failed: ${response.status}`);
      return [];
    }

    const data = await response.json();
    const results = data.results || [];
    
    console.log(`[SM] ✓ Search "${query.slice(0, 20)}" → ${results.length} results`);
    
    // Extract content from various possible structures
    return results.map((r: any) => ({
      content: r.content || r.memory || r.text || r.document?.content || null,
      metadata: r.metadata || {},
      score: r.score || r.similarity || 0,
    })).filter((r: any) => r.content !== null);
  } catch (error) {
    console.error("[SM] ✗ Search error:", error);
    return [];
  }
}

// Get group constraints with proper null filtering
export async function getGroupConstraints(
  groupId: string,
  memberIds: string[]
): Promise<{ dislikes: string[]; allergies: string[]; preferences: string[] }> {
  const constraints = {
    dislikes: [] as string[],
    allergies: [] as string[],
    preferences: [] as string[],
  };

  try {
    const allResults: any[] = [];

    // Search group
    const groupResults = await searchMemory(
      "dislike hate allergy allergic avoid",
      getGroupContainer(groupId),
      15
    );
    allResults.push(...groupResults);

    // Search each member
    for (const id of memberIds.slice(0, 5)) {
      const userResults = await searchMemory(
        "dislike hate allergy like love prefer",
        getUserContainer(id),
        10
      );
      allResults.push(...userResults);
    }

    // Parse results - filter out nulls
    for (const mem of allResults) {
      const content = mem.content;
      if (!content || typeof content !== "string") continue;

      const textLC = content.toLowerCase();

      if (textLC.includes("allerg")) {
        constraints.allergies.push(content);
      } else if (textLC.includes("dislike") || textLC.includes("hate") || textLC.includes("avoid")) {
        constraints.dislikes.push(content);
      } else if (textLC.includes("like") || textLC.includes("love") || textLC.includes("prefer")) {
        constraints.preferences.push(content);
      }
    }

    // Dedupe
    constraints.allergies = [...new Set(constraints.allergies)];
    constraints.dislikes = [...new Set(constraints.dislikes)];
    constraints.preferences = [...new Set(constraints.preferences)];

  } catch (e) {
    console.error("[SM] Constraints error:", e);
  }

  return constraints;
}

export { client };