import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function POST() {
  try {
    console.log('[Seed] Starting database reset...')

    // Clear ALL existing data in correct order (foreign key constraints)
    await prisma.message.deleteMany()
    console.log('[Seed] Deleted messages')

    await prisma.chatMember.deleteMany()
    console.log('[Seed] Deleted chat members')

    await prisma.groupMember.deleteMany()
    console.log('[Seed] Deleted group members')

    await prisma.chat.deleteMany()
    console.log('[Seed] Deleted chats')

    await prisma.group.deleteMany()
    console.log('[Seed] Deleted groups')

    await prisma.user.deleteMany()
    console.log('[Seed] Deleted users')

    // Check for existing users with these names and delete them
    const existingUsers = await prisma.user.findMany({
      where: {
        name: {
          in: ['Kevin Doshi', 'Sam Altman', 'Jennifer Aniston']
        }
      }
    })

    if (existingUsers.length > 0) {
      console.log(`[Seed] Found ${existingUsers.length} existing users, deleting...`)
      await prisma.user.deleteMany({
        where: {
          name: {
            in: ['Kevin Doshi', 'Sam Altman', 'Jennifer Aniston']
          }
        }
      })
    }

    console.log('[Seed] Creating users...')

    // Create 3 users (check for uniqueness first)
    const kevin = await prisma.user.create({
      data: {
        name: 'Kevin Doshi',
        avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=kevin'
      }
    })
    console.log('[Seed] Created Kevin Doshi:', kevin.id)

    const sam = await prisma.user.create({
      data: {
        name: 'Sam Altman',
        avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=sam'
      }
    })
    console.log('[Seed] Created Sam Altman:', sam.id)

    const jennifer = await prisma.user.create({
      data: {
        name: 'Jennifer Aniston',
        avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=jennifer'
      }
    })
    console.log('[Seed] Created Jennifer Aniston:', jennifer.id)

    // Create group
    const group = await prisma.group.create({
      data: {
        name: 'The Inner Circle',
        members: { 
          create: [
            { userId: kevin.id }, 
            { userId: sam.id }, 
            { userId: jennifer.id }
          ] 
        },
      },
    })

    // Create group chat
    const groupChat = await prisma.chat.create({
      data: {
        type: 'group',
        name: 'The Inner Circle',
        groupId: group.id,
        members: { 
          create: [
            { userId: kevin.id }, 
            { userId: sam.id }, 
            { userId: jennifer.id }
          ] 
        },
      },
    })

    // Create DM chats
    const kevinSamDm = await prisma.chat.create({
      data: {
        type: 'dm',
        members: { create: [{ userId: kevin.id }, { userId: sam.id }] },
      },
    })

    const kevinJenDm = await prisma.chat.create({
      data: {
        type: 'dm',
        members: { create: [{ userId: kevin.id }, { userId: jennifer.id }] },
      },
    })

    const samJenDm = await prisma.chat.create({
      data: {
        type: 'dm',
        members: { create: [{ userId: sam.id }, { userId: jennifer.id }] },
      },
    })

    // Add some seed messages
    await prisma.message.createMany({
      data: [
        { chatId: groupChat.id, senderId: kevin.id, content: "Hey everyone! Let's plan dinner this weekend 🍕" },
        { chatId: groupChat.id, senderId: sam.id, content: "I'm in! But remember I'm vegetarian" },
        { chatId: groupChat.id, senderId: jennifer.id, content: "Count me in! I know a great Italian place in Malibu" },
        { chatId: kevinSamDm.id, senderId: kevin.id, content: "Sam, what do you think about the AI project?" },
        { chatId: kevinSamDm.id, senderId: sam.id, content: "Looking promising! Let's discuss more tomorrow" },
      ]
    })

    return NextResponse.json({ 
      message: 'Database reset complete!',
      users: [kevin, sam, jennifer],
      chats: [groupChat, kevinSamDm, kevinJenDm, samJenDm]
    })
  } catch (error) {
    console.error('Seed error:', error)
    return NextResponse.json({ error: String(error) }, { status: 500 })
  }
}

// Also allow GET for easy browser access
export async function GET() {
  return POST()
}