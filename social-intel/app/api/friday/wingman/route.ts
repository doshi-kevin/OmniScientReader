// app/api/friday/wingman/route.ts
// Friday's intelligent reply suggestion using Supermemory Profile API

import { NextResponse } from "next/server";
import { getUserContainer } from "@/lib/supermemory";

const API_KEY = process.env.SUPERMEMORY_API_KEY;
const OPENAI_KEY = process.env.OPENAI_API_KEY;

export async function POST(req: Request) {
  try {
    const { 
      targetUserName,    // Who sent the message (e.g., "Kevin Doshi")
      message,           // What they said
      chatHistory = []   // Recent chat context
    } = await req.json();

    if (!targetUserName || !message) {
      return NextResponse.json(
        { error: "targetUserName and message are required" },
        { status: 400 }
      );
    }

    console.log(`[Wingman] Generating suggestion for ${targetUserName}: "${message.slice(0, 50)}..."`);

    // Get the user's profile + relevant memories
    const containerTag = getUserContainer(targetUserName);
    
    const profileResponse = await fetch('https://api.supermemory.ai/v4/profile', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        containerTag,
        q: message  // Include current message for relevant memory search
      }),
    });

    if (!profileResponse.ok) {
      console.error('[Wingman] Profile fetch failed:', await profileResponse.text());
      return NextResponse.json({
        success: true,
        suggestion: "Hey! What's up?",
        confidence: 3,
        tip: "I don't have enough context yet. Chat more to build up memories!",
        memoriesUsed: 0
      });
    }

    const profileData = await profileResponse.json();
    const profile = profileData.profile || { static: [], dynamic: [] };
    const searchResults = profileData.searchResults?.results || [];

    console.log(`[Wingman] Profile: ${profile.static.length} static, ${profile.dynamic.length} dynamic`);
    console.log(`[Wingman] Relevant memories: ${searchResults.length}`);

    // Build context for LLM
    const contextParts = [];
    
    if (profile.static.length > 0) {
      contextParts.push(`Long-term facts about ${targetUserName}:`);
      profile.static.forEach((fact: string) => contextParts.push(`- ${fact}`));
    }

    if (profile.dynamic.length > 0) {
      contextParts.push(`\nRecent context:`);
      profile.dynamic.forEach((fact: string) => contextParts.push(`- ${fact}`));
    }
    
    if (searchResults.length > 0) {
      contextParts.push(`\nRelevant past conversations:`);
      searchResults.slice(0, 5).forEach((r: any) => {
        contextParts.push(`- ${r.content || r.memory}`);
      });
    }

    const context = contextParts.join('\n');
    
    // Generate suggestion using OpenAI
    const systemPrompt = `You are Friday, an intelligent assistant that helps suggest natural, personalized replies in WhatsApp chats.

CONTEXT ABOUT THE PERSON:
${context || 'No prior context available yet.'}

YOUR TASK:
Generate a SHORT, NATURAL reply suggestion (1-2 sentences max) that:
1. References past events/facts when relevant (e.g., "How's the new baby?" if they mentioned having a baby)
2. Avoids things they dislike (e.g., if they hate bananas, don't suggest banana bread)
3. Sounds conversational and genuine, not robotic
4. Shows you remember details from weeks/months ago

CRITICAL RULES:
- Keep it under 2 sentences
- Be natural and friendly
- Reference long-term facts when relevant
- Don't mention you're an AI
- Output ONLY the suggested reply, nothing else`;

    const userPrompt = `${targetUserName} just said: "${message}"

Generate a natural reply suggestion:`;

    const openaiResponse = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${OPENAI_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.7,
        max_tokens: 100
      })
    });

    if (!openaiResponse.ok) {
      console.error('[Wingman] OpenAI failed:', await openaiResponse.text());
      return NextResponse.json({
        success: true,
        suggestion: "Hey! What's up?",
        confidence: 3,
        tip: "AI generation failed, using fallback",
        memoriesUsed: searchResults.length
      });
    }

    const openaiData = await openaiResponse.json();
    const suggestion = openaiData.choices[0]?.message?.content?.trim() || "Hey! What's up?";

    // Calculate confidence based on available context
    const totalFacts = profile.static.length + profile.dynamic.length + searchResults.length;
    const confidence = Math.min(10, Math.max(3, Math.floor(totalFacts * 0.7)));

    // Generate a tip based on what we know
    let tip = "";
    if (totalFacts === 0) {
      tip = "No memories yet! Chat more to build up context.";
    } else if (profile.static.length > 0) {
      tip = `I remember: ${profile.static[0]}`;
    } else if (searchResults.length > 0) {
      tip = `Recent chat: "${searchResults[0].content?.slice(0, 60)}..."`;
    }

    return NextResponse.json({
      success: true,
      suggestion,
      confidence,
      tip,
      memoriesUsed: totalFacts,
      profile: {
        static: profile.static.slice(0, 3),  // Top 3 facts
        dynamic: profile.dynamic.slice(0, 2), // Top 2 recent
        relevantMemories: searchResults.slice(0, 3).map((r: any) => r.content || r.memory)
      }
    });

  } catch (error) {
    console.error("[Wingman] Error:", error);
    return NextResponse.json(
      { 
        success: false, 
        error: error instanceof Error ? error.message : "Failed to generate suggestion",
        suggestion: "Hey! What's up?",
        confidence: 3,
        tip: "Something went wrong, using fallback reply"
      },
      { status: 500 }
    );
  }
}