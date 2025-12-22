// API endpoint to clear Supermemory memories
// Useful for debugging and resetting Friday's knowledge

import { NextResponse } from 'next/server';
import { clearAllMemories, deleteAllMemoriesInContainer, getUserContainer } from '@/lib/supermemory';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { action, userName } = body;

    console.log(`[API/Clear] Action: ${action}, User: ${userName || 'all'}`);

    // Clear all memories across all containers
    if (action === 'clear_all') {
      console.log('[API/Clear] ⚠️ CLEARING ALL MEMORIES');
      const result = await clearAllMemories();

      return NextResponse.json({
        success: result.success,
        message: result.message,
        deletedCount: result.deletedCount
      });
    }

    // Clear memories for a specific user
    if (action === 'clear_user' && userName) {
      console.log(`[API/Clear] Clearing memories for: ${userName}`);
      const containerTag = getUserContainer(userName);
      const result = await deleteAllMemoriesInContainer(containerTag);

      return NextResponse.json({
        success: result.success,
        message: `Deleted ${result.deletedCount} memories for ${userName}`,
        deletedCount: result.deletedCount,
        errors: result.errors,
        containerTag
      });
    }

    return NextResponse.json(
      { success: false, error: 'Invalid action or missing userName' },
      { status: 400 }
    );

  } catch (error) {
    console.error('[API/Clear] Error:', error);
    return NextResponse.json(
      { success: false, error: String(error) },
      { status: 500 }
    );
  }
}

// GET endpoint to check memory stats before clearing
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const userName = searchParams.get('userName');

    if (!userName) {
      return NextResponse.json(
        { success: false, error: 'userName required' },
        { status: 400 }
      );
    }

    const containerTag = getUserContainer(userName);

    // TODO: Add memory stats retrieval
    return NextResponse.json({
      success: true,
      containerTag,
      message: 'Use POST to clear memories'
    });

  } catch (error) {
    console.error('[API/Clear] Error:', error);
    return NextResponse.json(
      { success: false, error: String(error) },
      { status: 500 }
    );
  }
}
