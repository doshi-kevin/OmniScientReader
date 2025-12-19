import { NextResponse } from "next/server";
import { searchMemory, searchContext, getGroupConstraints } from "@/lib/supermemory";

export async function POST(req: Request) {
  try {
    const { query, containerTag, userId, groupId, memberIds, limit = 10 } = await req.json();

    if (!query) {
      return NextResponse.json({ error: "query is required" }, { status: 400 });
    }

    if (containerTag) {
      const results = await searchMemory(query, containerTag, limit);
      return NextResponse.json({ success: true, results, count: results.length });
    }

    if (userId) {
      const context = await searchContext(query, userId, groupId, limit);
      return NextResponse.json({ success: true, ...context, count: context.user.length + context.group.length });
    }

    if (groupId && memberIds) {
      const constraints = await getGroupConstraints(groupId, memberIds);
      return NextResponse.json({ success: true, constraints });
    }

    return NextResponse.json({ error: "Provide containerTag, userId, or (groupId + memberIds)" }, { status: 400 });
  } catch (error) {
    console.error("[API] Memory search error:", error);
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "Search failed", results: [] }, { status: 500 });
  }
}