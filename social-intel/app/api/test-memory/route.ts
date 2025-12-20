import { NextResponse } from 'next/server'
import { searchMemory, searchPersonMemories } from '@/lib/supermemory'

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const name = searchParams.get('name') || 'Jennifer Aniston'
  
  console.log(`[TEST] Searching for: ${name}`)
  
  const results = {
    input: { name },
    // This is the function your ProfilePanel should use
    personMemories: await searchPersonMemories(name),
    // Direct search with all-users tag
    allUsersSearch: await searchMemory(`${name} said`, 'all-users'),
  }
  
  return NextResponse.json(results, { status: 200 })
}