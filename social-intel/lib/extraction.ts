import { ExtractedFact } from '@/types'

const PATTERNS: Record<string, RegExp[]> = {
  dislike: [
    /i (?:hate|dislike|can't stand|don't like) (.+)/i,
    /allergic to (.+)/i,
  ],
  preference: [
    /i (?:love|like|prefer|enjoy) (.+)/i,
    /my favorite (?:\w+) is (.+)/i,
  ],
  milestone: [
    /birthday is (?:on )?(.+)/i,
    /anniversary is (?:on )?(.+)/i,
  ],
  fact: [
    /i (?:am|work as|work at) (.+)/i,
    /i live in (.+)/i,
  ],
}

const CATEGORIES: Record<string, string[]> = {
  food: ['food', 'eat', 'restaurant', 'spicy', 'vegetarian', 'shellfish', 'dinner', 'lunch'],
  schedule: ['birthday', 'anniversary', 'saturday', 'sunday', 'monday', 'meeting'],
  travel: ['trip', 'travel', 'flight', 'hotel', 'vacation'],
  hobby: ['play', 'game', 'sport', 'music', 'movie', 'book'],
  work: ['work', 'job', 'office', 'project', 'deadline'],
}

function detectCategory(text: string): string | undefined {
  const lower = text.toLowerCase()
  for (const [cat, keywords] of Object.entries(CATEGORIES)) {
    if (keywords.some(k => lower.includes(k))) return cat
  }
}

export function extractFacts(message: string, senderId: string): ExtractedFact[] {
  const facts: ExtractedFact[] = []

  for (const [type, patterns] of Object.entries(PATTERNS)) {
    for (const pattern of patterns) {
      const match = message.match(pattern)
      if (match?.[1]) {
        facts.push({
          type: type as ExtractedFact['type'],
          content: `${senderId}: ${match[1].trim()}`,
          subject: senderId,
          category: detectCategory(message),
          sentiment: type === 'dislike' ? 'negative' : type === 'preference' ? 'positive' : 'neutral',
          confidence: 0.7,
        })
      }
    }
  }

  return facts
}