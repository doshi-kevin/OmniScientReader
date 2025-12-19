'use client'

import { useChatStore } from '@/stores/chatStore'

export function UserSelector() {
  const { users, setCurrentUser } = useChatStore()

  return (
    <div className="h-screen flex items-center justify-center">
      <div className="bg-zinc-900 rounded-2xl p-8 w-80">
        <h1 className="text-xl font-semibold mb-2">Social Intel</h1>
        <p className="text-zinc-500 text-sm mb-6">Select your profile to continue</p>
        <div className="space-y-2">
          {users.map((user) => (
            <button
              key={user.id}
              onClick={() => setCurrentUser(user)}
              className="w-full p-4 rounded-xl bg-zinc-800 hover:bg-zinc-700 transition text-left flex items-center gap-3"
            >
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center font-medium">
                {user.name[0]}
              </div>
              <span>{user.name}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}