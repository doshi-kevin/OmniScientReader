// app/api/suggest-reply/route.ts
// Uses deep memory context to generate intelligent reply suggestions

import { NextResponse } from "next/server";

/**
 * Suggest Reply Endpoint
 * 
 * Uses OpenAI/Anthropic/etc with FULL context to suggest a reply
 * This is where Friday's "omniscience" comes alive!
 * 
 * POST /api/suggest-reply
 * 
 * Body:
 * {
 *   senderName: string,
 *   message: string,
 *   context: string, // Formatted context string
 *   staticFacts: string[], // Long-term facts
 *   dynamicFacts: string[], // Recent context
 *   relevantMemories: { content: string, score: number }[]
 * }
 */
export async function POST(req: Request) {
  try {
    const { 
      senderName, 
      message, 
      context, 
      staticFacts, 
      dynamicFacts, 
      relevantMemories 
    } = await req.json();

    // You can use OpenAI, Anthropic, or any LLM here
    // For this example, I'll show the structure using OpenAI
    
    const systemPrompt = `You are Friday, an intelligent assistant that monitors WhatsApp conversations.

Your role is to suggest SHORT, NATURAL replies based on DEEP CONTEXT about the participants.

Key principles:
1. Use the long-term facts (static profile) to personalize responses
2. Reference past events naturally when relevant
3. Keep suggestions concise and conversational
4. Don't be overly formal
5. Show you remember things from MONTHS ago

For example:
- If someone mentions lunch and you know they're vegetarian: "I'd love to! Know any good vegetarian spots?"
- If someone got married 3 months ago: "How's married life treating you?"
- If someone hates a food: Avoid suggesting restaurants with that food

You have access to:
${context}

Important: Output ONLY the suggested reply, nothing else. No explanations, no meta-commentary.`;

    const userPrompt = `${senderName} just said: "${message}"

Suggest a natural, contextual reply (1-2 sentences max):`;

    // Call your LLM here
    // Example with OpenAI (you'll need to add the openai package)
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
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

    if (!response.ok) {
      console.error('LLM API error:', await response.text());
      return NextResponse.json(
        { 
          success: false, 
          error: 'Failed to generate suggestion',
          suggestion: "Hey! What's up?" // Fallback
        },
        { status: 500 }
      );
    }

    const data = await response.json();
    const suggestion = data.choices[0]?.message?.content?.trim() || "Hey! What's up?";

    return NextResponse.json({
      success: true,
      suggestion,
      usedStaticFacts: staticFacts.length,
      usedDynamicFacts: dynamicFacts.length,
      usedMemories: relevantMemories.length
    });

  } catch (error) {
    console.error("[API] Suggestion error:", error);
    return NextResponse.json(
      { 
        success: false, 
        error: error instanceof Error ? error.message : "Suggestion failed",
        suggestion: "Hey! What's up?" // Fallback
      },
      { status: 500 }
    );
  }
}