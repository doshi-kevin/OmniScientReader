export interface ExtractedFact {
  type: 'preference' | 'fact' | 'milestone' | 'relationship' | 'dislike'
  content: string
  subject: string
  category?: string
  sentiment?: 'positive' | 'negative' | 'neutral'
  confidence: number
}

export interface User {
  id: string
  name: string
  avatar?: string | null
}

export interface Chat {
  id: string
  type: string
  name?: string | null
  groupId?: string | null
  createdAt?: Date
  updatedAt?: Date
  participants?: { userId: string; user: User }[]
  members?: { userId: string; user: User }[]
}

export interface Message {
  id: string
  content: string
  senderId: string
  chatId: string
  createdAt?: string
  timestamp?: string
  metadata?: string | null
  sender?: User
  // Media fields
  mediaType?: 'image' | 'video' | 'audio' | 'file' | null
  mediaUrl?: string | null
  fileName?: string | null
  fileSize?: number | null
}

export interface SystemMessageType {
  id: string;
  type: "system";
  content: string;
  chatId: string;
  createdAt: string;
}

export type ChatMessage = Message | SystemMessageType;