import Supermemory from "supermemory";

const API_KEY = process.env.SUPERMEMORY_API_KEY;
const BASE_URL = "https://api.supermemory.ai/v3";

// SDK client for some operations
const client = new Supermemory({
  apiKey: API_KEY!,
});

// Container tag helpers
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
  extractedAt?: string;
}

export interface MemoryResult {
  content: string;
  metadata: MemoryMetadata;
  score: number;
}

// Add memory with direct API call
export async function addMemory(
  content: string,
  containerTag: string,
  metadata: MemoryMetadata = {}
): Promise<any> {
  try {
    const response = await fetch(`${BASE_URL}/documents`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        content,
        containerTag,
        metadata: {
          ...metadata,
          extractedAt: new Date().toISOString(),
        },
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      console.error(`[SM] Add failed (${response.status}): ${err}`);
      throw new Error(`Add memory failed: ${response.status}`);
    }

    const result = await response.json();
    console.log(`[SM] ✓ Added to ${containerTag}: "${content.slice(0, 50)}..."`);
    return result;
  } catch (error) {
    console.error("[SM] ✗ Add error:", error);
    throw error;
  }
}

// Search memory with direct API call - returns parsed results
export async function searchMemory(
  query: string,
  containerTag: string,
  limit = 10
): Promise<MemoryResult[]> {
  try {
    console.log(`[SM] Searching "${query}" in ${containerTag}...`);

    const response = await fetch(`${BASE_URL}/search`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        q: query,
        containerTags: [containerTag],
        limit,
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      console.error(`[SM] Search failed (${response.status}): ${err}`);
      return [];
    }

    const data = await response.json();
    
    // Parse results from various response shapes
    const rawResults = data.results || data.documents || data.memories || [];
    
    const results: MemoryResult[] = rawResults.map((r: any) => {
      // Extract content from different possible structures
      const content = 
        r.content || 
        r.memory || 
        r.text || 
        r.document?.content ||
        r.chunk?.content ||
        "";
        
      return {
        content,
        metadata: r.metadata || r.document?.metadata || {},
        score: r.score || r.similarity || r._score || 0.5,
      };
    }).filter((r: MemoryResult) => r.content && r.content.length > 0);

    console.log(`[SM] ✓ Found ${results.length} results for "${query.slice(0, 30)}..."`);
    
    if (results.length > 0) {
      console.log(`[SM]   Top result: "${results[0].content.slice(0, 60)}..."`);
    }

    return results;
  } catch (error) {
    console.error("[SM] ✗ Search error:", error);
    return [];
  }
}

// Get all memories for a user (comprehensive fetch)
export async function getAllMemories(
  containerTag: string,
  limit = 50
): Promise<MemoryResult[]> {
  try {
    console.log(`[SM] Fetching all memories from ${containerTag}...`);

    const response = await fetch(`${BASE_URL}/documents/list`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        containerTags: [containerTag],
        limit,
      }),
    });

    if (!response.ok) {
      console.error(`[SM] List failed: ${response.status}`);
      return [];
    }

    const data = await response.json();
    const memories = data.memories || data.documents || data.results || [];

    const results: MemoryResult[] = memories.map((m: any) => ({
      content: m.content || m.memory || "",
      metadata: m.metadata || {},
      score: 1,
    })).filter((r: MemoryResult) => r.content);

    console.log(`[SM] ✓ Listed ${results.length} memories from ${containerTag}`);
    return results;
  } catch (error) {
    console.error("[SM] ✗ List error:", error);
    return [];
  }
}

// Get group constraints by aggregating member memories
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
    // Search group container
    const groupResults = await searchMemory(
      "dislike hate allergy allergic avoid like prefer",
      getGroupContainer(groupId),
      15
    );

    for (const r of groupResults) {
      categorizeConstraint(r.content, constraints);
    }

    // Search each member (limit to avoid too many requests)
    for (const memberId of memberIds.slice(0, 5)) {
      const memberResults = await searchMemory(
        "dislike hate allergy allergic",
        getUserContainer(memberId),
        5
      );

      for (const r of memberResults) {
        categorizeConstraint(r.content, constraints);
      }
    }

    console.log(`[SM] Group constraints:`, {
      dislikes: constraints.dislikes.length,
      allergies: constraints.allergies.length,
      preferences: constraints.preferences.length,
    });

    return constraints;
  } catch (error) {
    console.error("[SM] ✗ Group constraints error:", error);
    return constraints;
  }
}

function categorizeConstraint(
  content: string,
  constraints: { dislikes: string[]; allergies: string[]; preferences: string[] }
) {
  const lower = content.toLowerCase();
  
  if (lower.includes("allerg") || lower.includes("intoleran")) {
    if (!constraints.allergies.includes(content)) {
      constraints.allergies.push(content);
    }
  } else if (lower.includes("hate") || lower.includes("dislike") || lower.includes("avoid") || lower.includes("can't stand")) {
    if (!constraints.dislikes.includes(content)) {
      constraints.dislikes.push(content);
    }
  } else if (lower.includes("like") || lower.includes("love") || lower.includes("prefer") || lower.includes("enjoy")) {
    if (!constraints.preferences.includes(content)) {
      constraints.preferences.push(content);
    }
  }
}

// Export SDK client for advanced operations
export { client };