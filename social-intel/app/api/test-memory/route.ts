import { NextResponse } from 'next/server'
import { searchMemories, getUserContainer } from '@/lib/supermemory'

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const name = searchParams.get('name') || 'Jennifer Aniston'

  console.log(`[TEST] Searching for: ${name}`)

  const containerTag = getUserContainer(name);
  const memories = await searchMemories(name, containerTag, 20);

  const results = {
    input: { name },
    containerTag,
    memories,
    count: memories.length
  }

  return NextResponse.json(results, { status: 200 })
}