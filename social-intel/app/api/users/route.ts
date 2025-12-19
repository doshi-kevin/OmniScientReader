import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function GET() {
  try {
    const users = await prisma.user.findMany({ orderBy: { createdAt: 'asc' } })
    return NextResponse.json(users)
  } catch (error) {
    console.error('Users error:', error)
    return NextResponse.json({ error: String(error) }, { status: 500 })
  }
}

export async function POST(req: Request) {
  try {
    const { name, avatar } = await req.json()
    const user = await prisma.user.create({ data: { name, avatar } })
    return NextResponse.json(user)
  } catch (error) {
    console.error('Create user error:', error)
    return NextResponse.json({ error: String(error) }, { status: 500 })
  }
}