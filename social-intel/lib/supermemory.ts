// Supermemory Integration - Using Profile API for automatic fact extraction
// Docs: https://docs.supermemory.ai

const API_KEY = process.env.SUPERMEMORY_API_KEY;
const BASE_URL = 'https://api.supermemory.ai';

if (!API_KEY) {
  console.warn('[Supermemory] No API key found. Set SUPERMEMORY_API_KEY env var.');
}

// ============ CONTAINER HELPERS ============

export function getUserContainer(userName: string): string {
  // Normalize: "Kevin Doshi" -> "user-kevin-doshi"
  return `user-${userName.toLowerCase().replace(/\s+/g, '-')}`;
}

export function getGroupContainer(groupName: string): string {
  return `group-${groupName.toLowerCase().replace(/\s+/g, '-')}`;
}

// ============ ADD MEMORY ============

export async function addMemory(
  content: string,
  containerTag: string,
  metadata?: Record<string, any>
): Promise<{ id: string; status: string } | null> {
  try {
    const body: any = { 
      content, 
      containerTag // Single tag, not array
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

// ============ STORE CONVERSATION ============

// Store a full conversation for automatic extraction
export async function storeConversation(
  messages: { role: string; sender?: string; content: string }[],
  containerTag: string
): Promise<{ id: string; status: string } | null> {
  // Format conversation for Supermemory
  const content = messages
    .map(m => `${m.sender || m.role}: ${m.content}`)
    .join('\n');

  return addMemory(content, containerTag);
}

// Store a single message with sender context
export async function storeMessage(
  senderName: string,
  message: string,
  containerTag: string
): Promise<{ id: string; status: string } | null> {
  // Format: "Kevin Doshi: I just had a baby boy"
  const content = `${senderName}: ${message}`;
  return addMemory(content, containerTag);
}

// ============ GET USER PROFILE ============

export interface UserProfile {
  static: string[];  // Long-term facts
  dynamic: string[]; // Recent context
}

export interface ProfileResponse {
  profile: UserProfile;
  searchResults?: {
    results: { id: string; content: string; score: number }[];
    total: number;
  };
}

// Get automatically generated user profile
export async function getUserProfile(
  containerTag: string,
  query?: string
): Promise<ProfileResponse | null> {
  try {
    const body: any = { containerTag };
    if (query) {
      body.q = query;
    }

    console.log(`[SM] Getting profile for ${containerTag}${query ? ` (query: "${query}")` : ''}`);

    const response = await fetch(`${BASE_URL}/v4/profile`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const error = await response.text();
      console.error(`[SM] Profile failed (${response.status}):`, error);
      return null;
    }

    const data = await response.json();
    console.log(`[SM] ✓ Profile: ${data.profile?.static?.length || 0} static, ${data.profile?.dynamic?.length || 0} dynamic facts`);
    return data;
  } catch (error) {
    console.error('[SM] Profile error:', error);
    return null;
  }
}

// ============ SEARCH ============

export interface SearchResult {
  id: string;
  content: string;
  memory?: string;
  score?: number;
  similarity?: number;
  metadata?: Record<string, any>;
}

// Search memories
export async function searchMemory(
  query: string,
  containerTag: string,
  limit: number = 10
): Promise<SearchResult[]> {
  try {
    console.log(`[SM] Searching "${query.slice(0, 40)}..." in ${containerTag}`);

    const response = await fetch(`${BASE_URL}/v3/search`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        q: query,
        containerTag,
        limit,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      console.error(`[SM] Search failed (${response.status}):`, error);
      return [];
    }

    const data = await response.json();
    const results = data.results || [];
    
    console.log(`[SM] ✓ Found ${results.length} results`);
    
    return results.map((r: any) => ({
      id: r.id,
      content: r.memory || r.content || '',
      score: r.similarity || r.score || 0,
      metadata: r.metadata,
    }));
  } catch (error) {
    console.error('[SM] Search error:', error);
    return [];
  }
}

// ============ LIST MEMORIES ============

export async function listMemories(
  containerTag: string,
  limit: number = 50
): Promise<SearchResult[]> {
  try {
    console.log(`[SM] Listing memories in ${containerTag}`);

    const response = await fetch(`${BASE_URL}/v3/documents/list`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        containerTag,
        limit,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      console.error(`[SM] List failed (${response.status}):`, error);
      return [];
    }

    const data = await response.json();
    const docs = data.documents || data.memories || data.results || [];
    
    console.log(`[SM] ✓ Listed ${docs.length} memories`);
    
    return docs.map((d: any) => ({
      id: d.id,
      content: d.content || d.memory || '',
      metadata: d.metadata,
    }));
  } catch (error) {
    console.error('[SM] List error:', error);
    return [];
  }
}

// ============ DELETE ============

export async function deleteMemory(id: string): Promise<boolean> {
  try {
    const response = await fetch(`${BASE_URL}/v3/documents/${id}`, {
      method: 'DELETE',
      headers: {
        'Authorization': `Bearer ${API_KEY}`,
      },
    });

    return response.ok;
  } catch (error) {
    console.error('[SM] Delete error:', error);
    return false;
  }
}

// Bulk delete by container tag
export async function deleteByContainer(containerTag: string): Promise<number> {
  try {
    // First list all memories in container
    const memories = await listMemories(containerTag, 100);
    
    let deleted = 0;
    for (const mem of memories) {
      if (await deleteMemory(mem.id)) {
        deleted++;
      }
    }
    
    console.log(`[SM] Deleted ${deleted} memories from ${containerTag}`);
    return deleted;
  } catch (error) {
    console.error('[SM] Bulk delete error:', error);
    return 0;
  }
}

// ============ HELPER: GET FULL USER CONTEXT ============

// Get everything we know about a person - profile + search
export async function getPersonContext(
  personName: string,
  query?: string
): Promise<{
  profile: UserProfile;
  memories: SearchResult[];
  raw: string[];
}> {
  const containerTag = getUserContainer(personName);
  
  // Get profile (auto-extracted facts)
  const profileData = await getUserProfile(containerTag, query);
  
  // Also search for raw memories
  const searchQuery = query || personName;
  const memories = await searchMemory(searchQuery, containerTag, 20);
  
  return {
    profile: profileData?.profile || { static: [], dynamic: [] },
    memories,
    raw: memories.map(m => m.content),
  };
}

// ============ HELPER: GET GROUP CONTEXT ============

export async function getGroupContext(
  groupName: string,
  memberNames: string[]
): Promise<{
  groupMemories: SearchResult[];
  memberProfiles: Record<string, UserProfile>;
  constraints: {
    allergies: string[];
    dietary: string[];
    preferences: string[];
  };
}> {
  const groupTag = getGroupContainer(groupName);
  
  // Get group memories
  const groupMemories = await searchMemory(groupName, groupTag, 20);
  
  // Get each member's profile
  const memberProfiles: Record<string, UserProfile> = {};
  const constraints = {
    allergies: [] as string[],
    dietary: [] as string[],
    preferences: [] as string[],
  };
  
  for (const name of memberNames) {
    const profile = await getUserProfile(getUserContainer(name));
    if (profile?.profile) {
      memberProfiles[name] = profile.profile;
      
      // Extract constraints from static facts
      for (const fact of profile.profile.static) {
        const lower = fact.toLowerCase();
        if (lower.includes('allergic') || lower.includes('allergy')) {
          constraints.allergies.push(fact);
        } else if (lower.includes('vegetarian') || lower.includes('vegan') || lower.includes('diet')) {
          constraints.dietary.push(fact);
        } else if (lower.includes('prefer') || lower.includes('love') || lower.includes('favorite')) {
          constraints.preferences.push(fact);
        }
      }
    }
  }
  
  return { groupMemories, memberProfiles, constraints };
}