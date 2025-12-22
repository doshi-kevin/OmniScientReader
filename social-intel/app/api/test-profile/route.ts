import { NextResponse } from "next/server";
import { getUserContainer, getUserProfile } from "@/lib/supermemory";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const name = searchParams.get('name') || 'Sam Altman';

    const containerTag = getUserContainer(name);
    const profile = await getUserProfile(containerTag, "");

    return NextResponse.json({
      success: true,
      name,
      containerTag,
      profile: profile?.profile || { static: [], dynamic: [] },
      searchResults: profile?.searchResults || { results: [], total: 0 },
      summary: {
        staticFacts: profile?.profile?.static?.length || 0,
        dynamicFacts: profile?.profile?.dynamic?.length || 0,
        totalMemories: profile?.searchResults?.total || 0
      }
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: String(error) },
      { status: 500 }
    );
  }
}
