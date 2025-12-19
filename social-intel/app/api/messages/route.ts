import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const chatId = searchParams.get('chatId')

  if (!chatId) return NextResponse.json({ error: 'chatId required' }, { status: 400 })

  const messages = await prisma.message.findMany({
    where: { chatId },
    include: { sender: true },
    orderBy: { timestamp: 'asc' },
  })

  return NextResponse.json(messages)
}

export async function POST(req: Request) {
  const { chatId, senderId, content, mediaType, mediaUrl, fileName, fileSize } = await req.json()

  const message = await prisma.message.create({
    data: {
      chatId,
      senderId,
      content: content || '',
      mediaType,
      mediaUrl,
      fileName,
      fileSize,
    },
    include: { sender: true },
  })

  return NextResponse.json(message)
}