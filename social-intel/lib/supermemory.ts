// Enhanced Supermemory Integration for Friday
// Focused on profile-based memory retrieval for long-term context

const API_KEY = process.env.SUPERMEMORY_API_KEY;
const BASE_URL = 'https://api.supermemory.ai';

if (!API_KEY) {
  console.warn('[Supermemory] No API key found. Set SUPERMEMORY_API_KEY env var.');
}

// ============ CONTAINER HELPERS ============

/**
 * Get user-specific container tag
 * 
 * Format: "user-kevin-doshi"
 * This isolates each user's memories
 */
export function getUserContainer(userName: string): string {
  return `user-${userName.toLowerCase().replace(/\s+/g, '-')}`;
}

/**
 * Get group-specific container tag
 * 
 * Format: "group-inner-circle"
 * This stores shared group knowledge
 */
export function getGroupContainer(groupId: string): string {
  return `group-${groupId.toLowerCase().replace(/\s+/g, '-')}`;
}

// ============ CORE MEMORY OPERATIONS ============

/**
 * Add a memory to Supermemory
 * 
 * Supermemory will:
 * 1. Store the content
 * 2. Extract facts automatically
 * 3. Update the user's profile
 * 4. Make it searchable
 */
export async function addMemory(
  content: string,
  containerTag: string,
  metadata?: Record<string, any>
): Promise<{ id: string; status: string } | null> {
  try {
    const body: any = { 
      content, 
      containerTag // Note: This is a STRING, not an array
    };
    
    if (metadata) {
      body.metadata = metadata;
    }

    console.log(`[SM] Adding memory to ${containerTag}: "${content.slice(0, 50)}..."`);

    const response = await fetch(`${BASE_URL}/v3/documents`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    const data = await response.json();
    
    if (!response.ok) {
      console.error(`[SM] Add failed (${response.status}):`, JSON.stringify(data));
      return null;
    }

    console.log(`[SM] ✓ Added memory: ${data.id}`);
    return data;
  } catch (error) {
    console.error('[SM] Add error:', error);
    return null;
  }
}

/**
 * Store a single message with sender context
 * 
 * Format: "Kevin Doshi: I just had a baby boy"
 * This gives Supermemory the WHO and WHAT
 */
export async function storeMessage(
  senderName: string,
  message: string,
  containerTag: string
): Promise<{ id: string; status: string } | null> {
  const content = `${senderName}: ${message}`;
  return addMemory(content, containerTag, {
    sender: senderName,
    timestamp: new Date().toISOString(),
    type: 'message'
  });
}

/**
 * Store a full conversation batch
 * 
 * Useful for importing chat history
 */
export async function storeConversation(
  messages: { role: string; sender?: string; content: string }[],
  containerTag: string
): Promise<{ id: string; status: string } | null> {
  const content = messages
    .map(m => `${m.sender || m.role}: ${m.content}`)
    .join('\n');

  return addMemory(content, containerTag, {
    type: 'conversation',
    messageCount: messages.length,
    timestamp: new Date().toISOString()
  });
}

// ============ PROFILE & RETRIEVAL ============

export interface UserProfile {
  static: string[];  // Long-term facts: "Kevin loves biryani", "Sam is CEO of OpenAI"
  dynamic: string[]; // Recent context: "Last talked about hackathons", "Recently mentioned new project"
}

export interface ProfileResponse {
  profile: UserProfile;
  searchResults?: {
    results: { id: string; content: string; score: number }[];
    total: number;
  };
}

/**
 * Get user profile with automatic fact extraction
 * 
 * This is THE KEY FUNCTION for Friday!
 * 
 * Returns:
 * - Static: Long-term facts about the user
 * - Dynamic: Recent conversational context
 * - Search Results: Memories relevant to current query
 * 
 * Example:
 * ```
 * const profile = await getUserProfile("user-sam-altman", "What should we eat?");
 * 
 * Returns:
 * {
 *   profile: {
 *     static: ["Sam is vegetarian", "Sam loves Italian food"],
 *     dynamic: ["Recently discussed dinner plans", "Last mentioned The French Laundry"]
 *   },
 *   searchResults: {
 *     results: [
 *       { content: "Sam Altman: I'm a strict vegetarian", score: 0.95 },
 *       { content: "Sam Altman: I love Italian and Mediterranean cuisine", score: 0.89 }
 *     ]
 *   }
 * }
 * ```
 */
export async function getUserProfile(
  containerTag: string,
  query?: string
): Promise<ProfileResponse | null> {
  try {
    const body: any = { containerTag };
    
    // If we have a query, Supermemory will also search for relevant memories
    if (query) {
      body.q = query;
    }

    console.log(`[SM] Fetching profile for ${containerTag}${query ? ` with query: "${query.slice(0, 50)}..."` : ''}`);

    const response = await fetch(`${BASE_URL}/v4/profile`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    const data = await response.json();
    
    if (!response.ok) {
      console.error(`[SM] Profile fetch failed (${response.status}):`, JSON.stringify(data));
      return null;
    }

    console.log(`[SM] ✓ Got profile: ${data.profile?.static?.length || 0} static, ${data.profile?.dynamic?.length || 0} dynamic`);
    
    return data;
  } catch (error) {
    console.error('[SM] Profile error:', error);
    return null;
  }
}

/**
 * Search memories (alternative to profile API)
 * 
 * Use this when you want pure search without profile context
 */
export async function searchMemories(
  query: string,
  containerTag: string,
  limit: number = 10
): Promise<{ id: string; content: string; score: number }[]> {
  try {
    console.log(`[SM] Searching "${query}" in ${containerTag}`);

    const response = await fetch(`${BASE_URL}/v4/search`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query,
        containerTag,
        limit
      }),
    });

    const data = await response.json();
    
    if (!response.ok) {
      console.error(`[SM] Search failed (${response.status}):`, JSON.stringify(data));
      return [];
    }

    console.log(`[SM] ✓ Found ${data.results?.length || 0} results`);
    
    return data.results || [];
  } catch (error) {
    console.error('[SM] Search error:', error);
    return [];
  }
}

/**
 * List recent memories for a container
 * 
 * Useful for showing chat history or debugging
 */
export async function listMemories(
  containerTag: string,
  limit: number = 50
): Promise<any[]> {
  try {
    console.log(`[SM] Listing memories for ${containerTag}`);

    const response = await fetch(`${BASE_URL}/v3/documents/list`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        containerTags: [containerTag],
        limit,
        sort: 'createdAt',
        order: 'desc'
      }),
    });

    const data = await response.json();
    
    if (!response.ok) {
      console.error(`[SM] List failed (${response.status}):`, JSON.stringify(data));
      return [];
    }

    console.log(`[SM] ✓ Listed ${data.memories?.length || 0} memories`);
    
    return data.memories || [];
  } catch (error) {
    console.error('[SM] List error:', error);
    return [];
  }
}

// ============ UTILITY FUNCTIONS ============

/**
 * Get memory statistics for a container
 */
export async function getMemoryStats(containerTag: string): Promise<{
  totalMemories: number;
  oldestMemory?: string;
  newestMemory?: string;
}> {
  try {
    const memories = await listMemories(containerTag, 100);
    
    if (memories.length === 0) {
      return { totalMemories: 0 };
    }

    return {
      totalMemories: memories.length,
      oldestMemory: memories[memories.length - 1]?.createdAt,
      newestMemory: memories[0]?.createdAt
    };
  } catch (error) {
    console.error('[SM] Stats error:', error);
    return { totalMemories: 0 };
  }
}

/**
 * Delete a memory by ID
 */
export async function deleteMemory(memoryId: string): Promise<boolean> {
  try {
    console.log(`[SM] Deleting memory ${memoryId}`);

    const response = await fetch(`${BASE_URL}/v3/documents/${memoryId}`, {
      method: 'DELETE',
      headers: {
        'Authorization': `Bearer ${API_KEY}`,
      },
    });

    if (!response.ok) {
      console.error(`[SM] Delete failed (${response.status})`);
      return false;
    }

    console.log(`[SM] ✓ Deleted memory ${memoryId}`);
    return true;
  } catch (error) {
    console.error('[SM] Delete error:', error);
    return false;
  }
}

/**
 * Delete all memories for a specific container
 *
 * This is useful for:
 * - Clearing all data for a specific user
 * - Resetting Friday's knowledge about someone
 * - Starting fresh when there's confusion in the data
 */
export async function deleteAllMemoriesInContainer(containerTag: string): Promise<{
  success: boolean;
  deletedCount: number;
  errors: number;
}> {
  try {
    console.log(`[SM] 🗑️ Deleting ALL memories in container: ${containerTag}`);

    // First, list all memories in the container
    const memories = await listMemories(containerTag, 1000); // Get up to 1000 memories

    if (memories.length === 0) {
      console.log(`[SM] No memories found in ${containerTag}`);
      return { success: true, deletedCount: 0, errors: 0 };
    }

    console.log(`[SM] Found ${memories.length} memories to delete`);

    let deletedCount = 0;
    let errors = 0;

    // Delete each memory
    for (const memory of memories) {
      const deleted = await deleteMemory(memory.id);
      if (deleted) {
        deletedCount++;
      } else {
        errors++;
      }
    }

    console.log(`[SM] ✓ Deleted ${deletedCount} memories, ${errors} errors`);

    return {
      success: errors === 0,
      deletedCount,
      errors
    };
  } catch (error) {
    console.error('[SM] Bulk delete error:', error);
    return { success: false, deletedCount: 0, errors: 1 };
  }
}

/**
 * Clear ALL memories across all containers
 *
 * WARNING: This is destructive! Only use when you want to completely reset Friday
 */
export async function clearAllMemories(): Promise<{
  success: boolean;
  message: string;
  deletedCount: number;
}> {
  try {
    console.log(`[SM] ⚠️ CLEARING ALL MEMORIES - THIS IS DESTRUCTIVE!`);

    // List all memories without container filter
    const response = await fetch(`${BASE_URL}/v3/documents/list`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        limit: 1000,
        sort: 'createdAt',
        order: 'desc'
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`[SM] List failed (${response.status}):`, errorText);
      return { success: false, message: 'Failed to list memories', deletedCount: 0 };
    }

    const data = await response.json();
    const memories = data.memories || [];

    if (memories.length === 0) {
      console.log(`[SM] No memories to delete`);
      return { success: true, message: 'No memories found', deletedCount: 0 };
    }

    console.log(`[SM] Found ${memories.length} total memories to delete`);

    let deletedCount = 0;
    let errors = 0;

    for (const memory of memories) {
      const deleted = await deleteMemory(memory.id);
      if (deleted) {
        deletedCount++;
      } else {
        errors++;
      }
    }

    console.log(`[SM] ✓ Deleted ${deletedCount} memories, ${errors} errors`);

    return {
      success: errors === 0,
      message: `Deleted ${deletedCount} memories${errors > 0 ? ` (${errors} errors)` : ''}`,
      deletedCount
    };
  } catch (error) {
    console.error('[SM] Clear all error:', error);
    return { success: false, message: String(error), deletedCount: 0 };
  }
}