import { NextRequest, NextResponse } from 'next/server';

const BROWSER_USE_API_KEY = process.env.BROWSER_USE_API_KEY;
const MCP_ENDPOINT = 'https://api.browser-use.com/mcp';

interface FridayRequest {
  message: string;
  userId: string;
  userName: string;
}

// Call Browser Use MCP
async function callBrowserTask(task: string, maxSteps: number = 8): Promise<{
  success: boolean;
  taskId?: string;
  liveUrl?: string;
  status?: string;
  error?: string;
}> {
  if (!BROWSER_USE_API_KEY) {
    return { success: false, error: 'BROWSER_USE_API_KEY not configured' };
  }

  const mcpRequest = {
    jsonrpc: '2.0',
    id: Date.now(),
    method: 'tools/call',
    params: {
      name: 'browser_task',
      arguments: {
        task,
        max_steps: maxSteps,
      },
    },
  };

  console.log('[Friday] Starting task:', task.slice(0, 100));

  try {
    const response = await fetch(MCP_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Browser-Use-API-Key': BROWSER_USE_API_KEY,
      },
      body: JSON.stringify(mcpRequest),
    });

    const responseText = await response.text();
    console.log('[Friday] Response:', responseText.slice(0, 500));

    if (!response.ok) {
      return { success: false, error: `API error: ${response.status}` };
    }

    const data = JSON.parse(responseText);
    
    if (data.error) {
      return { success: false, error: data.error.message || JSON.stringify(data.error) };
    }

    // Parse the MCP response
    const content = data.result?.content?.[0]?.text || '';
    
    // Try to extract JSON
    let parsed: any = {};
    try {
      if (content.startsWith('{')) {
        parsed = JSON.parse(content);
      } else {
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          parsed = JSON.parse(jsonMatch[0]);
        }
      }
    } catch {
      parsed = { raw: content };
    }

    return {
      success: true,
      taskId: parsed.task_id,
      liveUrl: parsed.live_url,
      status: parsed.status || 'started',
    };

  } catch (error) {
    console.error('[Friday] Error:', error);
    return { success: false, error: error instanceof Error ? error.message : String(error) };
  }
}

export async function POST(req: NextRequest) {
  try {
    const body: FridayRequest = await req.json();
    const { message, userName } = body;

    console.log(`[Friday] Request from ${userName}: "${message}"`);

    if (!message || message.trim().length < 3) {
      return NextResponse.json({
        success: false,
        error: 'Please provide a task description',
      });
    }

    // Build a good task prompt
    let task = message;
    
    // Enhance common queries
    const lower = message.toLowerCase();
    
    if (lower.includes('restaurant') || lower.includes('food') || lower.includes('eat')) {
      // Extract cuisine and location
      const cuisines = ['italian', 'japanese', 'chinese', 'mexican', 'indian', 'thai', 'korean', 'french', 'greek', 'vietnamese'];
      let cuisine = cuisines.find(c => lower.includes(c)) || '';
      const locationMatch = message.match(/(?:in|near|around)\s+([A-Za-z\s]+?)(?:\.|,|$)/i);
      const location = locationMatch?.[1]?.trim() || 'San Francisco';
      
      task = `Search Google for "best ${cuisine} restaurants in ${location}". `;
      task += `Find the top 5 highly-rated restaurants. For each one, get: name, rating (stars), price range ($-$$$$), address, and a brief description. `;
      task += `Format as a numbered list with all details.`;
    } else if (lower.includes('trip') || lower.includes('travel') || lower.includes('visit')) {
      task = `${message}. Search for the best attractions, hotels, and travel tips. Provide a detailed itinerary with specific recommendations.`;
    } else if (lower.includes('compare') || lower.includes('vs') || lower.includes('versus')) {
      task = `${message}. Search for detailed comparisons including specs, prices, pros and cons. Summarize the key differences.`;
    } else if (lower.includes('news') || lower.includes('latest')) {
      task = `${message}. Search for the most recent and relevant news articles. Summarize the top 5 results with sources.`;
    }

    console.log('[Friday] Task:', task);

    // Call Browser Use
    const result = await callBrowserTask(task);

    if (!result.success) {
      return NextResponse.json({
        success: false,
        error: result.error,
      });
    }

    return NextResponse.json({
      success: true,
      data: {
        taskId: result.taskId,
        liveUrl: result.liveUrl,
        status: result.status,
        message: result.liveUrl 
          ? `Task started! Watch the browser work in real-time.` 
          : 'Task is processing...',
      },
    });

  } catch (error) {
    console.error('[Friday] Error:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}