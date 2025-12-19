import { NextResponse } from "next/server";
import { processMessage } from "@/lib/intelligence";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { message, senderId, senderName, chatId, chatType, groupId, participantIds } = body;

    if (!message || !senderId || !senderName || !chatId) {
      return NextResponse.json(
        { error: "Missing required fields: message, senderId, senderName, chatId" },
        { status: 400 }
      );
    }

    const result = await processMessage(
      message,
      senderId,
      senderName,
      chatId,
      chatType || "dm",
      groupId,
      participantIds
    );

    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error("[API] Intelligence error:", error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "Processing failed", facts: [], intent: null, memories: [], shouldRespond: false },
      { status: 500 }
    );
  }
}