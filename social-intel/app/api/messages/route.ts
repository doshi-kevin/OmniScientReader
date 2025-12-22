import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const chatId = searchParams.get('chatId')

  console.log(`[API/Messages GET] Request for chatId: ${chatId}`)

  if (!chatId) {
    console.log('[API/Messages GET] ✗ No chatId provided')
    return NextResponse.json({ error: 'chatId required' }, { status: 400 })
  }

  const messages = await prisma.message.findMany({
    where: { chatId },
    include: { sender: true },
    orderBy: { timestamp: 'asc' },
  })

  console.log(`[API/Messages GET] ✓ Found ${messages.length} messages for chat ${chatId}`)
  console.log(`[API/Messages GET] Message IDs: ${messages.map(m => m.id).join(', ')}`)

  return NextResponse.json(messages)
}

export async function POST(req: Request) {
  const { chatId, senderId, content, mediaType, mediaUrl, fileName, fileSize } = await req.json()

  console.log(`[API/Messages POST] Creating message for chatId: ${chatId}, senderId: ${senderId}`)
  console.log(`[API/Messages POST] Content: "${content?.slice(0, 50)}${content?.length > 50 ? '...' : ''}"`)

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

  console.log(`[API/Messages POST] ✓ Message saved with ID: ${message.id}`)

  return NextResponse.json(message)
}