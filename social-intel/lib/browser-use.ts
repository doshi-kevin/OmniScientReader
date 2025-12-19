// Browser Use Cloud API Client
const BROWSER_USE_API = "https://api.browser-use.com";

interface TaskResult {
  id: string;
  status: "pending" | "running" | "completed" | "failed";
  result?: any;
  error?: string;
  live_url?: string;
}

interface RestaurantResult {
  name: string;
  rating: number;
  reviews: number;
  priceLevel: string;
  address: string;
  cuisine: string;
  url?: string;
}

// Create and run a browser task
export async function runBrowserTask(
  task: string,
  maxSteps = 8
): Promise<TaskResult> {
  const apiKey = process.env.BROWSER_USE_API_KEY;
  
  if (!apiKey) {
    throw new Error("BROWSER_USE_API_KEY not set");
  }

  try {
    // Start the task
    const response = await fetch(`${BROWSER_USE_API}/v2/tasks`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        task,
        max_steps: maxSteps,
      }),
    });

    if (!response.ok) {
      throw new Error(`Browser Use API error: ${response.status}`);
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.error("[BrowserUse] Task error:", error);
    throw error;
  }
}

// Poll task status
export async function getTaskStatus(taskId: string): Promise<TaskResult> {
  const apiKey = process.env.BROWSER_USE_API_KEY;

  const response = await fetch(`${BROWSER_USE_API}/v2/tasks/${taskId}`, {
    headers: {
      "Authorization": `Bearer ${apiKey}`,
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to get task status: ${response.status}`);
  }

  return response.json();
}

// Wait for task completion with polling
export async function waitForTask(
  taskId: string,
  onUpdate?: (status: TaskResult) => void,
  timeoutMs = 120000,
  pollIntervalMs = 2000
): Promise<TaskResult> {
  const startTime = Date.now();

  while (Date.now() - startTime < timeoutMs) {
    const status = await getTaskStatus(taskId);
    
    if (onUpdate) onUpdate(status);

    if (status.status === "completed" || status.status === "failed") {
      return status;
    }

    await new Promise(resolve => setTimeout(resolve, pollIntervalMs));
  }

  throw new Error("Task timeout");
}

// Restaurant search - hardcoded for San Francisco
export async function searchRestaurants(
  cuisine: string,
  constraints?: { dislikes?: string[]; allergies?: string[] }
): Promise<RestaurantResult[]> {
  const constraintText = constraints 
    ? `Avoid restaurants with: ${[...constraints.dislikes || [], ...constraints.allergies || []].join(", ")}.`
    : "";

  const task = `
    Search for the best ${cuisine} restaurants in San Francisco on Google Maps or Yelp.
    ${constraintText}
    
    Find the top 5 restaurants sorted by rating.
    
    For each restaurant, extract:
    - Name
    - Rating (out of 5)
    - Number of reviews
    - Price level ($, $$, $$$, $$$$)
    - Address
    - Cuisine type
    
    Return the results as a JSON array.
  `;

  const result = await runBrowserTask(task, 10);
  
  // If we get an immediate result
  if (result.status === "completed" && result.result) {
    return parseRestaurantResults(result.result);
  }

  // Otherwise wait for completion
  const finalResult = await waitForTask(result.id);
  
  if (finalResult.status === "failed") {
    throw new Error(finalResult.error || "Task failed");
  }

  return parseRestaurantResults(finalResult.result);
}

function parseRestaurantResults(result: any): RestaurantResult[] {
  try {
    // Result might be string JSON or already parsed
    const data = typeof result === "string" ? JSON.parse(result) : result;
    
    if (Array.isArray(data)) {
      return data.map(r => ({
        name: r.name || "Unknown",
        rating: parseFloat(r.rating) || 0,
        reviews: parseInt(r.reviews) || 0,
        priceLevel: r.priceLevel || r.price_level || "$$",
        address: r.address || "",
        cuisine: r.cuisine || "",
        url: r.url,
      }));
    }
    
    return [];
  } catch {
    console.error("[BrowserUse] Failed to parse results:", result);
    return [];
  }
}