const BROWSER_USE_API = "https://api.browser-use.com";

export const SKILLS = {
  // Future browser-based skills can be added here
  // Restaurant skill removed - using AI-powered skills instead
};

// Generic skill execution for browser-use skills (kept for future use)
export async function executeSkill(
  skillId: string,
  parameters: Record<string, any>
): Promise<any> {
  const apiKey = process.env.BROWSER_USE_API_KEY;

  if (!apiKey) throw new Error("BROWSER_USE_API_KEY not set");
  if (!skillId) throw new Error("Skill ID not set");

  console.log(`[BrowserUse] Executing skill: ${skillId}`);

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

  if (!response.ok) {
    throw new Error(`Skill failed: ${response.status} - ${text}`);
  }

  const data = JSON.parse(text);
  if (data.result?.data) return data.result.data;
  if (data.data) return data.data;
  return data;
}

// Run browser task (generic)
export async function runBrowserTask(task: string, maxSteps = 10): Promise<any> {
  const apiKey = process.env.BROWSER_USE_API_KEY;

  if (!apiKey) throw new Error("BROWSER_USE_API_KEY not set");

  const response = await fetch(`${BROWSER_USE_API}/api/v1/run-task`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ task, max_steps: maxSteps }),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Task failed: ${response.status} - ${text}`);
  }

  return response.json();
}

// Get task status
export async function getTaskStatus(taskId: string): Promise<any> {
  const apiKey = process.env.BROWSER_USE_API_KEY;

  const response = await fetch(`${BROWSER_USE_API}/api/v1/task/${taskId}`, {
    headers: { Authorization: `Bearer ${apiKey}` },
  });

  if (!response.ok) {
    throw new Error(`Status check failed: ${response.status}`);
  }

  return response.json();
}