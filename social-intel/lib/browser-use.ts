const BROWSER_USE_API = "https://api.browser-use.com";

export const SKILLS = {
  RESTAURANT_FINDER: process.env.BROWSER_USE_RESTAURANT_SKILL_ID || "",
};

// Execute skill using correct v2 endpoint
export async function executeSkill(
  skillId: string,
  parameters: Record<string, any>
): Promise<any> {
  const apiKey = process.env.BROWSER_USE_API_KEY;

  if (!apiKey) throw new Error("BROWSER_USE_API_KEY not set");
  if (!skillId) throw new Error("Skill ID not set");

  console.log(`[BrowserUse] Executing skill: ${skillId}`);
  console.log(`[BrowserUse] Parameters:`, parameters);

  const url = `${BROWSER_USE_API}/api/v2/skills/${skillId}/execute`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Browser-Use-API-Key": apiKey,
    },
    body: JSON.stringify({ parameters }),
  });

  const text = await response.text();
  console.log(`[BrowserUse] Response ${response.status}:`, text.slice(0, 200));

  if (!response.ok) {
    throw new Error(`Skill failed: ${response.status} - ${text}`);
  }

  const data = JSON.parse(text);

  // Handle nested structure: { success, result: { data: { restaurants } } }
  if (data.result?.data) return data.result.data;
  if (data.data) return data.data;
  return data;
}

// Search restaurants
export async function searchRestaurants(cuisine: string, limit = 5): Promise<any[]> {
  const skillId = SKILLS.RESTAURANT_FINDER;

  if (!skillId) {
    console.warn("[BrowserUse] No skill ID, using task fallback");
    return searchRestaurantsWithTask(cuisine, limit);
  }

  try {
    const result = await executeSkill(skillId, { cuisine, limit });

    if (result?.restaurants && Array.isArray(result.restaurants)) {
      console.log(`[BrowserUse] ✓ Got ${result.restaurants.length} restaurants`);
      return result.restaurants.map((r: any) => ({
        name: r.name || "Unknown",
        rating: r.rating === "N/A" ? 0 : parseFloat(r.rating) || 0,
        reviews: r.reviews === "N/A" ? 0 : parseInt(String(r.reviews).replace(/,/g, "")) || 0,
        priceLevel: r.priceLevel === "N/A" ? "$$" : r.priceLevel || "$$",
        address: r.address || "",
        category: r.category || cuisine,
      }));
    }

    console.warn("[BrowserUse] No restaurants in response:", result);
    return [];
  } catch (e) {
    console.error("[BrowserUse] Skill error:", e);
    return searchRestaurantsWithTask(cuisine, limit);
  }
}

// Fallback
async function searchRestaurantsWithTask(cuisine: string, limit: number): Promise<any[]> {
  const apiKey = process.env.BROWSER_USE_API_KEY;

  try {
    const res = await fetch(`${BROWSER_USE_API}/api/v1/run-task`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        task: `Search Google Maps for "${cuisine} restaurants in San Francisco". Return top ${limit} as JSON: [{"name":"","rating":0,"priceLevel":"$$","address":""}]`,
      }),
    });

    const data = await res.json();
    const result = await waitForTask(data.id);
    return parseResult(result.result);
  } catch (e) {
    console.error("[BrowserUse] Task fallback error:", e);
    return [];
  }
}

async function waitForTask(taskId: string): Promise<any> {
  const apiKey = process.env.BROWSER_USE_API_KEY;
  const timeout = Date.now() + 120000;

  while (Date.now() < timeout) {
    const res = await fetch(`${BROWSER_USE_API}/api/v1/task/${taskId}`, {
      headers: { "Authorization": `Bearer ${apiKey}` },
    });
    const status = await res.json();

    if (status.status === "finished" || status.status === "completed") return status;
    if (status.status === "failed") throw new Error(status.error);

    await new Promise(r => setTimeout(r, 3000));
  }
  throw new Error("Timeout");
}

function parseResult(data: any): any[] {
  try {
    if (typeof data === "string") {
      const match = data.match(/\[[\s\S]*\]/);
      if (match) return JSON.parse(match[0]);
    }
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}