'use client'

import { useEffect, useState } from 'react'
import { useChatStore } from '@/stores/chatStore'
import Sidebar from '@/components/Sidebar'
import ChatWindow from '@/components/ChatWindow'
import { UserSelector } from '@/components/UserSelector'

export default function Home() {
  const { currentUser, setUsers } = useChatStore()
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
      <div className="h-screen flex items-center justify-center">
        <div className="animate-pulse text-zinc-500">Loading...</div>
      </div>
    )
  }

  if (!currentUser) return <UserSelector />

  return (
    <div className="h-screen flex">
      <Sidebar />
      <ChatWindow />
    </div>
  )
}