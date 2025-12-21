import { NextRequest, NextResponse } from 'next/server';

const BROWSER_USE_API_KEY = process.env.BROWSER_USE_API_KEY;
const MCP_ENDPOINT = 'https://api.browser-use.com/mcp';

export async function POST(req: NextRequest) {
  try {
    const { taskId } = await req.json();

    if (!taskId) {
      return NextResponse.json({ error: 'taskId required' }, { status: 400 });
    }

    if (!BROWSER_USE_API_KEY) {
      return NextResponse.json({ error: 'API key not configured' }, { status: 500 });
    }

    const mcpRequest = {
      jsonrpc: '2.0',
      id: Date.now(),
      method: 'tools/call',
      params: {
        name: 'monitor_task',
        arguments: { task_id: taskId },
      },
    };

    console.log('[Friday Status] Checking task:', taskId);

    const response = await fetch(MCP_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Browser-Use-API-Key': BROWSER_USE_API_KEY,
      },
      body: JSON.stringify(mcpRequest),
    });

    if (!response.ok) {
      const error = await response.text();
      console.error('[Friday Status] Error:', error);
      return NextResponse.json({ status: 'error', error }, { status: response.status });
    }

    const data = await response.json();
    const content = data.result?.content?.[0]?.text || '';
    
    console.log('[Friday Status] Raw:', content.slice(0, 300));

    // Parse the JSON response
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

    // FIXED: Check for completion - task_output exists OR is_success is not null
    const hasOutput = parsed.task_output && parsed.task_output.length > 0;
    const isFinished = parsed.is_success !== null && parsed.is_success !== undefined;
    const totalSteps = parsed.total_steps || 0;
    const maxSteps = parsed.max_steps || 8;
    
    // Determine status
    let status = 'running';
    if (hasOutput || isFinished || totalSteps >= maxSteps) {
      status = 'completed';
    }

    // Extract steps with better formatting
    const steps: string[] = [];
    if (parsed.steps && Array.isArray(parsed.steps)) {
      for (const step of parsed.steps.slice(-5)) { // Last 5 steps
        const memory = step.memory || step.description || '';
        if (memory) {
          // Clean up and truncate
          const cleaned = memory.replace(/\\n/g, ' ').slice(0, 150);
          steps.push(`Step ${step.step_number}: ${cleaned}`);
        }
      }
    }

    // Build result from task_output
    let result = null;
    if (hasOutput) {
      result = parsed.task_output;
    }

    console.log('[Friday Status] Status:', status, 'HasOutput:', hasOutput, 'Steps:', totalSteps);

    return NextResponse.json({
      status,
      result,
      steps,
      totalSteps,
      isSuccess: parsed.is_success,
      liveUrl: parsed.live_url,
      raw: parsed,
    });

  } catch (error) {
    console.error('[Friday Status] Error:', error);
    return NextResponse.json({
      status: 'error',
      error: error instanceof Error ? error.message : String(error),
    }, { status: 500 });
  }
}