import { create } from 'zustand'
import { User, Chat, Message, SystemMessageType, ChatMessage } from '@/types'

interface ChatState {
  currentUser: User | null
  users: User[]
  chats: Chat[]
  currentChat: Chat | null
  messages: Record<string, ChatMessage[]>

  setCurrentUser: (user: User | null) => void
  setUsers: (users: User[]) => void
  setChats: (chats: Chat[]) => void
  setCurrentChat: (chat: Chat | null) => void
  addMessage: (chatId: string, message: ChatMessage) => void
  addSystemMessage: (chatId: string, content: string) => void
  fetchChats: () => Promise<void>
  fetchMessages: (chatId: string) => Promise<void>
}

export const useChatStore = create<ChatState>((set, get) => ({
  currentUser: null,
  users: [],
  chats: [],
  currentChat: null,
  messages: {},

  setCurrentUser: (user) => set({ currentUser: user }),
  setUsers: (users) => set({ users }),
  setChats: (chats) => set({ chats }),
  setCurrentChat: (chat) => set({ currentChat: chat }),

  addMessage: (chatId, message) =>
    set((s) => ({
      messages: {
        ...s.messages,
        [chatId]: [...(s.messages[chatId] || []), message],
      },
    })),

  addSystemMessage: (chatId, content) =>
    set((s) => ({
      messages: {
        ...s.messages,
        [chatId]: [
          ...(s.messages[chatId] || []),
          {
            id: `system-${Date.now()}`,
            type: "system",
            content,
            chatId,
            createdAt: new Date().toISOString(),
          } as SystemMessageType,
        ],
      },
    })),

  fetchChats: async () => {
    const userId = get().currentUser?.id
    if (!userId) return
    try {
      const res = await fetch(`/api/chats?userId=${userId}`)
      const data = await res.json()
      set({ chats: Array.isArray(data) ? data : [] })
    } catch (err) {
      console.error('Failed to fetch chats:', err)
      set({ chats: [] })
    }
  },

  fetchMessages: async (chatId: string) => {
    if (get().messages[chatId]?.length) return
    try {
      const res = await fetch(`/api/messages?chatId=${chatId}`)
      const data = await res.json()
      set((s) => ({
        messages: { ...s.messages, [chatId]: Array.isArray(data) ? data : [] },
      }))
    } catch (err) {
      console.error('Failed to fetch messages:', err)
    }
  },
}))