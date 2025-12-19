import Supermemory from "supermemory";

const client = new Supermemory({
  apiKey: process.env.SUPERMEMORY_API_KEY!,
});

// Container Strategy
export const getUserContainer = (userId: string) => `user_${userId}`;
export const getGroupContainer = (groupId: string) => `group_${groupId}`;
export const getSocialContainer = (userId: string) => `social_${userId}`;
export const getDMContainer = (u1: string, u2: string) => 
  `dm_${[u1, u2].sort().join("_")}`;

// Types
export type MemoryType = 
  | "preference" | "dislike" | "allergy" | "milestone" 
  | "relationship" | "fact" | "interest" | "constraint";

export type MemoryCategory =
  | "food" | "travel" | "schedule" | "work" 
  | "hobby" | "health" | "social" | "finance" | "entertainment";

export interface MemoryMetadata {
  type: MemoryType;
  category?: MemoryCategory;
  subject: string;
  object?: string;
  sentiment?: "positive" | "negative" | "neutral";
  confidence?: number;
  reason?: string;
  source?: string;
  extractedAt?: string;
}

// Add memory - using memories.add
export async function addMemory(
  content: string,
  containerTag: string,
  metadata: Partial<MemoryMetadata> = {}
) {
  try {
    const result = await client.memories.add({
      content,
      containerTag,  // singular, not array
      metadata: {
        ...metadata,
        extractedAt: new Date().toISOString(),
      },
    });
    console.log(`[SM] ✓ Added to ${containerTag}:`, content.slice(0, 60));
    return result;
  } catch (error) {
    console.error("[SM] ✗ Add error:", error);
    throw error;
  }
}

// Search memories
export async function searchMemory(
  query: string, 
  containerTag: string, 
  limit = 10
) {
  try {
    const result = await client.memories.search({
      q: query,
      containerTag,
      limit,
    });
    const memories = result.results || result.memories || [];
    console.log(`[SM] ✓ Search "${query.slice(0,30)}" → ${memories.length} results`);
    return memories;
  } catch (error) {
    console.error("[SM] ✗ Search error:", error);
    return [];
  }
}

// Multi-container search
export async function searchContext(
  query: string,
  userId: string,
  groupId?: string,
  limit = 10
): Promise<{ user: any[]; group: any[] }> {
  const [userMemories, groupMemories] = await Promise.all([
    searchMemory(query, getUserContainer(userId), limit),
    groupId ? searchMemory(query, getGroupContainer(groupId), limit) : [],
  ]);
  return { user: userMemories, group: groupMemories };
}

// Get group constraints
export async function getGroupConstraints(
  groupId: string,
  memberIds: string[]
): Promise<{
  allergies: string[];
  dislikes: string[];
  preferences: string[];
  constraints: string[];
}> {
  const constraints = {
    allergies: [] as string[],
    dislikes: [] as string[],
    preferences: [] as string[],
    constraints: [] as string[],
  };

  const groupResults = await searchMemory(
    "allergy allergic dislike hate avoid restriction",
    getGroupContainer(groupId),
    20
  );

  const memberSearches = memberIds.map(id =>
    searchMemory("allergy dislike hate prefer like love", getUserContainer(id), 10)
  );
  const memberResults = await Promise.all(memberSearches);

  const allResults = [...groupResults, ...memberResults.flat()];
  
  for (const mem of allResults) {
    const content = (mem.content || mem.memory || "").toLowerCase();
    const text = mem.content || mem.memory || "";
    
    if (content.includes("allerg")) {
      constraints.allergies.push(text);
    } else if (content.includes("dislike") || content.includes("hate")) {
      constraints.dislikes.push(text);
    } else if (content.includes("prefer") || content.includes("like") || content.includes("love")) {
      constraints.preferences.push(text);
    } else {
      constraints.constraints.push(text);
    }
  }

  // Dedupe
  constraints.allergies = [...new Set(constraints.allergies)];
  constraints.dislikes = [...new Set(constraints.dislikes)];
  constraints.preferences = [...new Set(constraints.preferences)];
  constraints.constraints = [...new Set(constraints.constraints)];

  return constraints;
}

export { client };