import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function POST() {
  try {
    // Check if already seeded
    const existing = await prisma.user.findFirst()
    if (existing) return NextResponse.json({ message: 'Already seeded' })

    // Create users
    const alice = await prisma.user.create({ data: { name: 'Alice Chen' } })
    const bob = await prisma.user.create({ data: { name: 'Bob Smith' } })
    const kevin = await prisma.user.create({ data: { name: 'Kevin Park' } })

    // Create group
    const group = await prisma.group.create({
      data: {
        name: 'Friends',
        members: { create: [{ userId: alice.id }, { userId: bob.id }, { userId: kevin.id }] },
      },
    })

    // Create group chat
    await prisma.chat.create({
      data: {
        type: 'group',
        name: 'Friends',
        groupId: group.id,
        members: { create: [{ userId: alice.id }, { userId: bob.id }, { userId: kevin.id }] },
      },
    })

    return NextResponse.json({ message: 'Seeded', users: [alice, bob, kevin] })
  } catch (error) {
    console.error('Seed error:', error)
    return NextResponse.json({ error: String(error) }, { status: 500 })
  }
}