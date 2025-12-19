import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const userId = searchParams.get('userId')

  if (!userId) return NextResponse.json({ error: 'userId required' }, { status: 400 })

  const chats = await prisma.chat.findMany({
    where: { members: { some: { userId } } },
    include: {
      members: { include: { user: true } },
      messages: { orderBy: { timestamp: 'desc' }, take: 1 },
      group: true,
    },
    orderBy: { createdAt: 'desc' }, // Changed from updatedAt
  })

  return NextResponse.json(chats)
}

export async function POST(req: Request) {
  const { type, name, memberIds } = await req.json()

  if (type === 'dm' && memberIds.length === 2) {
    const existing = await prisma.chat.findFirst({
      where: {
        type: 'dm',
        AND: memberIds.map((userId: string) => ({
          members: { some: { userId } },
        })),
      },
      include: { members: { include: { user: true } } },
    })
    if (existing) return NextResponse.json(existing)
  }

  const chat = await prisma.chat.create({
    data: {
      type,
      name,
      members: { create: memberIds.map((userId: string) => ({ userId })) },
    },
    include: { members: { include: { user: true } } },
  })

  return NextResponse.json(chat)
}