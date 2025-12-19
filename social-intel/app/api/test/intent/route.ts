import { NextResponse } from "next/server";
import { detectIntent } from "@/lib/intelligence";

export async function POST(req: Request) {
  try {
    const { message } = await req.json();
    const intent = await detectIntent(message);

    return NextResponse.json({
      success: true,
      input: message,
      output: intent,
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}