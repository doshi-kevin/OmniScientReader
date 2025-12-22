import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const { message } = await req.json();

    // Intent detection feature not yet implemented
    return NextResponse.json({
      success: true,
      input: message,
      output: { message: "Intent detection not implemented yet" },
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}