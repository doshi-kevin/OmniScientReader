import { NextResponse } from "next/server";
import { searchMemories, getUserContainer } from "@/lib/supermemory";

export async function POST(req: Request) {
  try {
    // Changed default limit from 10 to 100 to get ALL relevant memories
    // If limit is explicitly set to 0 or -1, we'll fetch ALL memories without limit
    const { query, containerTag, userId, limit = 100 } = await req.json();

    if (!query) {
      return NextResponse.json({ error: "query is required" }, { status: 400 });
    }

    // Determine actual limit: 0 or -1 means no limit (use 1000 as max)
    const actualLimit = limit === 0 || limit === -1 ? 1000 : limit;

    console.log(`[Memory Search] Query: "${query.slice(0, 50)}..." | Limit: ${actualLimit}`);

    // If containerTag provided directly, use it
    if (containerTag) {
      const results = await searchMemories(query, containerTag, actualLimit);
      console.log(`[Memory Search] ✓ Found ${results.length} memories for container: ${containerTag}`);
      return NextResponse.json({ success: true, results, count: results.length });
    }

    // If userId provided, get their container
    if (userId) {
      const tag = getUserContainer(userId);
      const results = await searchMemories(query, tag, actualLimit);
      console.log(`[Memory Search] ✓ Found ${results.length} memories for user: ${userId}`);
      return NextResponse.json({ success: true, results, count: results.length });
    }

    return NextResponse.json({ error: "Provide containerTag or userId" }, { status: 400 });
  } catch (error) {
    console.error("[API] Memory search error:", error);
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "Search failed", results: [] }, { status: 500 });
  }
}