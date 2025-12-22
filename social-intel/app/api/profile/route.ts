import { NextResponse } from 'next/server'
import { getUserProfile } from '@/lib/supermemory'

export async function POST(req: Request) {
  try {
    const { containerTag, query } = await req.json()

    if (!containerTag) {
      return NextResponse.json({ error: 'containerTag required' }, { status: 400 })
    }

    const profile = await getUserProfile(containerTag, query)
    return NextResponse.json(profile)
  } catch (error) {
    console.error('Memory profile error:', error)
    return NextResponse.json({ error: 'Profile failed' }, { status: 500 })
  }
}