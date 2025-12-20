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
      await fetch('/api/seed', { method: 'POST' })
      const res = await fetch('/api/users')
      const users = await res.json()
      setUsers(users)
      setLoading(false)
    }
    init()
  }, [setUsers])

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-slate-950">
        <div className="animate-pulse text-violet-500">Loading...</div>
      </div>
    )
  }

  if (!currentUser) return <UserSelector />

  return (
    <div className="h-screen flex bg-slate-950">
      <Sidebar />
      <ChatWindow
        chatId={currentChat?.id || ""}
        chatName={currentChat?.name || ""}
        chatType={(currentChat?.type as "dm" | "group") || "dm"}
        currentUserId={currentUser.id}
        currentUserName={currentUser.name}
        groupId={currentChat?.type === "group" ? currentChat.id : undefined}
        memberIds={currentChat?.participants?.map((p: any) => p.userId) || []}
      />
    </div>
  )
}