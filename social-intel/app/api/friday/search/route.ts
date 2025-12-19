import { NextResponse } from "next/server";
import { searchRestaurants } from "@/lib/browser-use";
import { searchMemory, getUserContainer, getGroupConstraints } from "@/lib/supermemory";

export async function POST(req: Request) {
  try {
    const { query, userId, cuisine, chatType, groupId, memberIds } = await req.json();

    if (!query && !cuisine) {
      return NextResponse.json({ error: "query or cuisine required" }, { status: 400 });
    }

    // Gather constraints from memory
    let constraints = { dislikes: [] as string[], allergies: [] as string[] };

    if (chatType === "group" && groupId && memberIds?.length) {
      const groupConstraints = await getGroupConstraints(groupId, memberIds);
      constraints.dislikes = groupConstraints.dislikes;
      constraints.allergies = groupConstraints.allergies;
    } else if (userId) {
      // Search user's personal constraints
      const userMemories = await searchMemory(
        "dislike hate allergy allergic avoid",
        getUserContainer(userId),
        10
      );
      
      for (const mem of userMemories) {
        const text = (mem.content || mem.memory || "").toLowerCase();
        if (text.includes("allerg")) {
          constraints.allergies.push(mem.content || mem.memory);
        } else {
          constraints.dislikes.push(mem.content || mem.memory);
        }
      }
    }

    console.log("[Friday] Searching restaurants with constraints:", constraints);

    // Search restaurants
    const restaurants = await searchRestaurants(cuisine || "best rated", constraints);

    return NextResponse.json({
      success: true,
      restaurants,
      constraints,
      query: cuisine || query,
    });
  } catch (error) {
    console.error("[Friday] Search error:", error);
    return NextResponse.json(
      { 
        success: false, 
        error: error instanceof Error ? error.message : "Search failed",
        restaurants: [],
      },
      { status: 500 }
    );
  }
}