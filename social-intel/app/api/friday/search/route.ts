import { NextResponse } from "next/server";

// Restaurant search is deprecated - use /api/friday/skill instead
export async function POST(req: Request) {
  return NextResponse.json({
    success: false,
    error: "Restaurant search deprecated. Use /api/friday/skill for AI-powered skills.",
    redirect: "/api/friday/skill",
    availableSkills: [
      {
        id: "mental_health",
        name: "Mental Health Support",
        description: "Helps you respond supportively",
      },
      {
        id: "wingman", 
        name: "Wingman",
        description: "Generates flirty conversation lines",
      },
    ],
  }, { status: 410 }); // 410 Gone
}

export async function GET() {
  return NextResponse.json({
    message: "Restaurant search deprecated",
    useInstead: "/api/friday/skill",
  });
}