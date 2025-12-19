import { NextResponse } from "next/server";
import { runBrowserTask, getTaskStatus } from "@/lib/browser-use";

// Start a task
export async function POST(req: Request) {
  try {
    const { task, maxSteps = 8 } = await req.json();

    if (!task) {
      return NextResponse.json({ error: "task required" }, { status: 400 });
    }

    const result = await runBrowserTask(task, maxSteps);

    return NextResponse.json({
      success: true,
      taskId: result.id,
      status: result.status,
      liveUrl: result.live_url,
    });
  } catch (error) {
    console.error("[Friday] Task error:", error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "Task failed" },
      { status: 500 }
    );
  }
}

// Get task status
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const taskId = searchParams.get("taskId");

    if (!taskId) {
      return NextResponse.json({ error: "taskId required" }, { status: 400 });
    }

    const status = await getTaskStatus(taskId);

    return NextResponse.json({
      success: true,
      ...status,
    });
  } catch (error) {
    console.error("[Friday] Status error:", error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "Status check failed" },
      { status: 500 }
    );
  }
}