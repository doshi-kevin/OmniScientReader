'use client'

import { useEffect, useState } from 'react'
import { useChatStore } from '@/stores/chatStore'
import Sidebar from '@/components/Sidebar'
import ChatWindow from '@/components/ChatWindow'
import { UserSelector } from '@/components/UserSelector'

export default function Home() {
  const { currentUser, currentChat, setUsers } = useChatStore()
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const init = async () => {
      // IMPORTANT: Only seed the database if localStorage flag is set
      // This prevents deleting messages on every refresh
      const shouldSeed = localStorage.getItem('shouldSeedDatabase')
      if (shouldSeed === 'true') {
        console.log('[Page] Seeding database...')
        await fetch('/api/seed', { method: 'POST' })
        localStorage.removeItem('shouldSeedDatabase')
      }

      const res = await fetch('/api/users')
      const users = await res.json()
      setUsers(users)
      setLoading(false)
    }
    init()
  }, [setUsers])

  // Get display name for the chat (especially important for DMs)
  const getChatDisplayName = () => {
    if (!currentChat) return ""

    // For DM chats, get the OTHER person's name
    if (currentChat.type === "dm") {
      const participants = currentChat.participants || currentChat.members || []
      const otherParticipant = participants.find((p: any) => p.userId !== currentUser?.id)
      return otherParticipant?.user?.name || currentChat.name || ""
    }

    // For group chats, use the chat name
    return currentChat.name || "Group"
  }

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
        <div className="text-center">
          <div className="animate-pulse text-violet-400 text-xl font-semibold mb-2">Loading Friday...</div>
          <div className="text-violet-300 text-sm">Omniscient Reader</div>
        </div>
      </div>
    )
  }

  if (!currentUser) return <UserSelector />

  return (
    <div className="h-screen flex bg-gray-100">
      <Sidebar />
      <div className="flex-1 flex flex-col">
        <ChatWindow
          chatId={currentChat?.id || ""}
          chatName={getChatDisplayName()}
          chatType={(currentChat?.type as "dm" | "group") || "dm"}
          currentUserId={currentUser.id}
          currentUserName={currentUser.name}
        />
      </div>
    </div>
  )
}