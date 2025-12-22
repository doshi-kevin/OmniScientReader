// app/api/friday/suggest/route.ts
import { NextResponse } from "next/server";
import { getUserContainer } from "@/lib/supermemory";
import Groq from "groq-sdk";

const SUPERMEMORY_KEY = process.env.SUPERMEMORY_API_KEY;
const GROQ_KEY = process.env.GROQ_API_KEY;

console.log("[Friday Init] Supermemory Key:", SUPERMEMORY_KEY ? "✓ Present" : "✗ MISSING");
console.log("[Friday Init] Groq Key:", GROQ_KEY ? "✓ Present" : "✗ MISSING");

const groq = new Groq({ apiKey: GROQ_KEY });

export async function POST(req: Request) {
  try {
    console.log("[Friday] ========== NEW REQUEST ==========");

    const body = await req.json();
    console.log("[Friday] Request body:", body);

    const { message, senderName, currentUserName, chatType, groupId, groupName } = body;

    if (!message || !senderName) {
      console.log("[Friday] ✗ Missing message or senderName");
      return NextResponse.json({
        success: false,
        error: "Missing required fields"
      }, { status: 400 });
    }

    const isGroupChat = chatType === "group";
    console.log(`[Friday] Message: "${message}" from ${senderName}${isGroupChat ? ` in group "${groupName || groupId}"` : ''}`);

    // Step 1: Extract keywords
    console.log("[Friday] Step 1: Extracting keywords...");
    const keywords = await extractKeywords(message);
    console.log("[Friday] Keywords:", keywords);
    
    if (keywords.length === 0) {
      console.log("[Friday] ✗ No keywords - skipping");
      return NextResponse.json({ 
        success: true, 
        shouldSuggest: false, 
        reason: "No keywords" 
      });
    }

    // Step 2: Get context (user + group if applicable)
    console.log("[Friday] Step 2: Getting context...");
    const context = await getContext(senderName, message, isGroupChat ? groupId : undefined);
    console.log("[Friday] Context:", context);

    if (!context.hasContext) {
      console.log("[Friday] ✗ No context available");
      return NextResponse.json({
        success: true,
        shouldSuggest: false,
        reason: "No context"
      });
    }

    // Step 3: Generate suggestion
    console.log("[Friday] Step 3: Generating suggestion...");
    const suggestion = await generateSuggestion(message, senderName, currentUserName || "User", context);
    console.log("[Friday] Suggestion:", suggestion);

    const response = {
      success: true,
      shouldSuggest: true,
      suggestion: suggestion.text,
      confidence: suggestion.confidence,
      context: {
        keywords,
        factsUsed: context.totalFacts,
        staticFacts: context.static.slice(0, 3),
        dynamicFacts: context.dynamic.slice(0, 2),
        relevantMemories: context.memories.slice(0, 3)
      }
    };

    console.log("[Friday] ✓ SUCCESS - Response:", response);
    return NextResponse.json(response);

  } catch (error) {
    console.error("[Friday] ✗✗✗ ERROR:", error);
    return NextResponse.json({ 
      success: false, 
      error: String(error) 
    }, { status: 500 });
  }
}

async function extractKeywords(msg: string): Promise<string[]> {
  try {
    console.log("[Friday/Keywords] Calling Groq...");

    const r = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [
        {
          role: "system",
          content: `You are a keyword extraction assistant. Extract meaningful keywords from messages.

Focus on:
- Nouns (lunch, project, baby, restaurant, trip, meeting)
- Activities (dinner, work, travel, shopping, cooking)
- Topics (AI, startup, health, food, sports)
- Specific entities (names, places, brands)

Ignore:
- Greetings (hi, hello, hey, what's up)
- Filler words (ok, yeah, lol, haha, hmm)
- Pronouns (I, you, we, they)
- Generic words (thing, stuff, something)

Return ONLY a JSON object with a "keywords" array. If no meaningful keywords, return empty array.

Examples:
"Want to grab lunch tomorrow?" → {"keywords": ["lunch", "food", "restaurant"]}
"How's the AI project going?" → {"keywords": ["AI", "project"]}
"ok" → {"keywords": []}
"lol yeah" → {"keywords": []}
"I just had a baby boy!" → {"keywords": ["baby", "boy", "child"]}`
        },
        { role: "user", content: msg }
      ],
      temperature: 0.3,
      max_tokens: 100,
      response_format: { type: "json_object" }
    });

    const text = r.choices[0]?.message?.content?.trim() || "{}";
    console.log("[Friday/Keywords] Groq returned:", text);

    const parsed = JSON.parse(text);
    const keywords = parsed.keywords || [];

    console.log("[Friday/Keywords] Extracted keywords:", keywords);
    return keywords;

  } catch (error) {
    console.error("[Friday/Keywords] ERROR:", error);
    return [];
  }
}

async function getContext(name: string, msg: string, groupId?: string) {
  try {
    // Get user-specific context
    const userTag = getUserContainer(name);
    console.log("[Friday/Context] User container tag:", userTag);

    // Also get group context if in group chat
    let groupTag = null;
    if (groupId) {
      groupTag = `group-${groupId.toLowerCase().replace(/\s+/g, '-')}`;
      console.log("[Friday/Context] Group container tag:", groupTag);
    }

    console.log("[Friday/Context] Calling Supermemory Profile API...");

    // Fetch user context
    const userResponse = await fetch('https://api.supermemory.ai/v4/profile', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${SUPERMEMORY_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ containerTag: userTag, q: msg }),
    });

    if (!userResponse.ok) {
      const errorText = await userResponse.text();
      console.error("[Friday/Context] User context error:", errorText);
      return { hasContext: false, static: [], dynamic: [], memories: [], groupMemories: [], totalFacts: 0 };
    }

    const userData = await userResponse.json();
    console.log("[Friday/Context] User context response:", userData);

    // Fetch group context if available
    let groupData = null;
    if (groupTag) {
      const groupResponse = await fetch('https://api.supermemory.ai/v4/profile', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${SUPERMEMORY_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ containerTag: groupTag, q: msg }),
      });

      if (groupResponse.ok) {
        groupData = await groupResponse.json();
        console.log("[Friday/Context] Group context response:", groupData);
      }
    }

    // Process user context
    const allStatic = userData.profile?.static || [];
    const allDynamic = userData.profile?.dynamic || [];
    const allMemories = (userData.searchResults?.results || []).map((x: any) => ({
      content: x.content || '',
      score: x.score || 0
    }));

    // Process group context (group memories are typically more recent/dynamic)
    const allGroupMemories = groupData ? (groupData.searchResults?.results || []).map((x: any) => ({
      content: x.content || '',
      score: x.score || 0
    })) : [];

    // Filter and limit:
    // - Top 3 static facts (user-specific long-term knowledge)
    // - Top 2 dynamic facts (user-specific recent context)
    // - Top 3 user memories (recent 1-on-1 conversations)
    // - Top 3 group memories (shared group context)
    const s = allStatic.slice(0, 3);
    const dy = allDynamic.slice(0, 2);
    const m = allMemories
      .filter((mem: any) => mem.score > 0.5)
      .slice(0, 3) // Reduced from 5 to make room for group memories
      .map((mem: any) => mem.content);
    const gm = allGroupMemories
      .filter((mem: any) => mem.score > 0.5)
      .slice(0, 3) // Top 3 group memories
      .map((mem: any) => mem.content);

    const totalFacts = s.length + dy.length + m.length + gm.length;
    console.log(`[Friday/Context] BEFORE filtering: ${allStatic.length} static, ${allDynamic.length} dynamic, ${allMemories.length} user memories, ${allGroupMemories.length} group memories`);
    console.log(`[Friday/Context] AFTER filtering: ${s.length} static, ${dy.length} dynamic, ${m.length} user memories, ${gm.length} group memories`);

    return {
      hasContext: totalFacts > 0,
      static: s,
      dynamic: dy,
      memories: m,
      groupMemories: gm,
      totalFacts
    };

  } catch (error) {
    console.error("[Friday/Context] ERROR:", error);
    return { hasContext: false, static: [], dynamic: [], memories: [], groupMemories: [], totalFacts: 0 };
  }
}

async function generateSuggestion(
  msg: string,
  senderName: string,
  currentUserName: string,
  ctx: { static: string[]; dynamic: string[]; memories: string[]; groupMemories?: string[]; totalFacts: number }
) {
  try {
    console.log("[Friday/Suggest] Building context...");

    // Build COMPACT context - only the essentials
    const contextParts = [];

    // Only include facts if they exist (already filtered to top 3)
    if (ctx.static.length > 0) {
      contextParts.push(`Key facts: ${ctx.static.join('; ')}`);
    }

    // Only include dynamic if it exists (already filtered to top 2)
    if (ctx.dynamic.length > 0) {
      contextParts.push(`Recent: ${ctx.dynamic.join('; ')}`);
    }

    // Only include 1-on-1 memories if they exist
    if (ctx.memories.length > 0) {
      contextParts.push(`Past 1-on-1: ${ctx.memories.join(' | ')}`);
    }

    // Include group memories if they exist (NEW!)
    if (ctx.groupMemories && ctx.groupMemories.length > 0) {
      contextParts.push(`Group context: ${ctx.groupMemories.join(' | ')}`);
    }

    const contextString = contextParts.join('\n');

    console.log("[Friday/Suggest] Context for LLM:");
    console.log(contextString);
    console.log("[Friday/Suggest] Calling Groq...");

    const r = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [
        {
          role: "system",
          content: `You are Friday, helping ${currentUserName} respond to ${senderName}.

CRITICAL RULES:
1. Keep responses SHORT and NATURAL (1-3 sentences max for casual messages)
2. ONLY use context if it's DIRECTLY relevant to the current message
3. Match ${senderName}'s energy and tone exactly
4. Be conversational, not verbose
5. NEVER say "I remember" - just naturally reference facts when needed
6. For casual messages like "hey" or "what's up", respond casually without context dumps
7. For important topics (family, work, events), reference relevant facts briefly
8. Generate VARIED responses - don't repeat the same pattern every time

CONTEXT ABOUT ${senderName}:
${contextString || 'No context available'}

RESPONSE STRATEGY:
- Casual message → Casual response (brief, friendly)
- Question → Direct answer + optional relevant detail
- News/update → Emotional response + brief context reference
- NO CONTEXT DUMPS - only use what's relevant
- VARY your tone and word choice each time

Generate a natural, UNIQUE reply that ${currentUserName} would actually send.`
        },
        {
          role: "user",
          content: `${senderName}: "${msg}"

Reply as ${currentUserName}. Keep it SHORT and NATURAL. Make it sound different from other suggestions.`
        }
      ],
      temperature: 0.8, // INCREASED from 0.7 to add more variation
      max_tokens: 200,
      top_p: 0.9 // Add nucleus sampling for more variety
    });

    let text = r.choices[0]?.message?.content?.trim() || "Hey!";

    // Remove quotes if wrapped
    if (text.startsWith('"') && text.endsWith('"')) {
      text = text.slice(1, -1);
    }

    // Calculate confidence based on available context
    let confidence = 5;
    if (ctx.totalFacts >= 5) {
      confidence = 9;
    } else if (ctx.totalFacts >= 3) {
      confidence = 7;
    } else if (ctx.totalFacts >= 1) {
      confidence = 6;
    }

    console.log("[Friday/Suggest] Generated:", text, `(Confidence: ${confidence}/10)`);

    return { text, confidence };

  } catch (error) {
    console.error("[Friday/Suggest] ERROR:", error);
    return { text: "Hey! What's up?", confidence: 3 };
  }
}