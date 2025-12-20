import { NextResponse } from "next/server";
import { searchRestaurants } from "@/lib/browser-use";
import { searchMemory, getUserContainer, getGroupConstraints } from "@/lib/supermemory";

export async function POST(req: Request) {
  try {
    const { cuisine = "Italian", limit = 5, userId, chatType, groupId, memberIds } = await req.json();

    // Get constraints from memory
    let constraints = { dislikes: [] as string[], allergies: [] as string[], preferences: [] as string[] };

    try {
      if (chatType === "group" && groupId && memberIds?.length) {
        constraints = await getGroupConstraints(groupId, memberIds);
      } else if (userId) {
        const memories = await searchMemory("dislike hate allergy", getUserContainer(userId), 10);
        for (const m of memories) {
          const text = (m.content || m.memory || "").toLowerCase();
          if (text.includes("allerg")) constraints.allergies.push(m.content || m.memory);
          else constraints.dislikes.push(m.content || m.memory);
        }
      }
    } catch (e) {
      console.warn("[Friday] Memory error:", e);
    }

    console.log(`[Friday] Searching: ${cuisine}`);
    console.log(`[Friday] Constraints:`, constraints);

    // Search using Browser Use
    const restaurants = await searchRestaurants(cuisine, limit);

    return NextResponse.json({
      success: true,
      restaurants,
      constraints,
      cuisine,
    });
  } catch (error) {
    console.error("[Friday] Error:", error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : "Search failed",
      restaurants: [],
    }, { status: 500 });
  }
}