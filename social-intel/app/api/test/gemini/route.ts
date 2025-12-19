import { NextResponse } from "next/server";
import { generateJSON } from "@/lib/llm";

export async function POST(req: Request) {
  try {
    const { message } = await req.json();

    const prompt = `Extract facts from this message: "${message}"
    Return JSON: { "facts": [{ "type": "preference|dislike|fact", "content": "..." }] }`;

    const result = await generateJSON<{ facts: any[] }>(prompt);

    return NextResponse.json({
      success: true,
      input: message,
      output: result,
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}