import { NextResponse } from "next/server";
import { addMemory } from "@/lib/supermemory";

export async function POST(req: Request) {
  try {
    const { content, containerTag, metadata } = await req.json();

    if (!content || !containerTag) {
      return NextResponse.json({ error: "content and containerTag required" }, { status: 400 });
    }

    const result = await addMemory(content, containerTag, metadata || {});
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error("[API] Memory add error:", error);
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "Add failed" }, { status: 500 });
  }
}