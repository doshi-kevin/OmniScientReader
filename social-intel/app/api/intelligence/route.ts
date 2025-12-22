// app/api/intelligence/route.ts
// Enhanced intelligence endpoint with deep memory context

import { NextResponse } from "next/server";
import { processMessage, getConversationContext, formatContextForPrompt } from "@/lib/intelligence";

/**
 * Intelligence API Endpoint
 * 
 * Called for EVERY WhatsApp message to:
 * 1. Store meaningful messages
 * 2. Filter out noise ("hi", "ok", single emojis)
 * 3. Build up long-term user profiles
 * 
 * POST /api/intelligence
 * 
 * Body:
 * {
 *   message: string,
 *   senderId: string,
 *   senderName: string,
 *   chatId: string,
 *   chatType: "dm" | "group",
 *   groupId?: string,
 *   participantIds?: string[]
 * }
 */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { message, senderId, senderName, chatId, chatType, groupId, participantIds } = body;

    // Validate required fields
    if (!message || !senderId || !senderName || !chatId) {
      return NextResponse.json(
        { error: "Missing required fields: message, senderId, senderName, chatId" },
        { status: 400 }
      );
    }

    // Process and store the message
    const result = await processMessage(
      message,
      senderId,
      senderName,
      chatId,
      chatType || "dm",
      groupId,
      participantIds
    );

    // Return result
    return NextResponse.json({ 
      success: true, 
      ...result 
    });

  } catch (error) {
    console.error("[API] Intelligence error:", error);
    return NextResponse.json(
      { 
        success: false, 
        error: error instanceof Error ? error.message : "Processing failed",
        stored: false,
        shouldRespond: false 
      },
      { status: 500 }
    );
  }
}

/**
 * Get conversation context for a user
 * 
 * GET /api/intelligence/context?userName=Kevin Doshi&message=Want to grab lunch?
 * 
 * Returns the full context about a user including:
 * - Static profile (long-term facts)
 * - Dynamic profile (recent context)
 * - Relevant memories based on the current message
 */
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const userName = searchParams.get('userName');
    const message = searchParams.get('message') || '';

    if (!userName) {
      return NextResponse.json(
        { error: "Missing required parameter: userName" },
        { status: 400 }
      );
    }

    // Get full context
    const context = await getConversationContext(userName, message);
    
    // Also format it for easy use in prompts
    const formattedContext = formatContextForPrompt(context, userName);

    return NextResponse.json({
      success: true,
      userName,
      context,
      formattedContext,
      totalMemories: context.totalMemories
    });

  } catch (error) {
    console.error("[API] Context retrieval error:", error);
    return NextResponse.json(
      { 
        success: false, 
        error: error instanceof Error ? error.message : "Context retrieval failed"
      },
      { status: 500 }
    );
  }
}