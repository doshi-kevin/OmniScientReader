import Groq from "groq-sdk";

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY!,
});

export async function generateJSON<T>(prompt: string): Promise<T | null> {
  try {
    const completion = await groq.chat.completions.create({
      model: "llama-3.1-8b-instant", // Fast & free
      messages: [{ role: "user", content: prompt }],
      temperature: 0.1,
      max_tokens: 1024,
    });

    const response = completion.choices[0]?.message?.content?.trim() || "";
    console.log("[LLM] Raw response:", response.slice(0, 200));

    // Parse JSON
    try { return JSON.parse(response) as T; } catch {}
    
    const codeBlock = response.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (codeBlock) try { return JSON.parse(codeBlock[1].trim()) as T; } catch {}
    
    const arr = response.match(/\[[\s\S]*\]/);
    if (arr) try { return JSON.parse(arr[0]) as T; } catch {}
    
    const obj = response.match(/\{[\s\S]*\}/);
    if (obj) try { return JSON.parse(obj[0]) as T; } catch {}

    return null;
  } catch (error) {
    console.error("[LLM] Groq error:", error);
    return null;
  }
}

export async function generateText(prompt: string): Promise<string> {
  try {
    const completion = await groq.chat.completions.create({
      model: "llama-3.1-8b-instant",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.7,
      max_tokens: 512,
    });
    return completion.choices[0]?.message?.content?.trim() || "";
  } catch (error) {
    console.error("[LLM] Groq error:", error);
    return "";
  }
}

export async function extractStructured<T>(
  systemPrompt: string,
  userContent: string
): Promise<T | null> {
  const fullPrompt = `${systemPrompt}

IMPORTANT: Respond with ONLY valid JSON. No explanation, no markdown. Just raw JSON.

Content to analyze:
${userContent}`;

  return generateJSON<T>(fullPrompt);
}
