import { NextResponse } from 'next/server';
import { addMemory, getUserContainer, getGroupContainer } from '@/lib/supermemory';

// Seed memories for testing
export async function POST() {
  const results: any[] = [];
  
  // Helper to add with delay
  const add = async (content: string, containerTag: string) => {
    const result = await addMemory(content, containerTag);
    results.push({ content: content.slice(0, 50), containerTag, result });
    await new Promise(r => setTimeout(r, 300)); // Rate limit
  };

  try {
    console.log('[Seed] Starting memory seed...');

    // Kevin Doshi's memories
    const kevinTag = getUserContainer('Kevin Doshi');
    await add('Kevin Doshi: I am a software engineer', kevinTag);
    await add('Kevin Doshi: I love Indian food, especially biryani and butter chicken', kevinTag);
    await add('Kevin Doshi: My birthday is March 15', kevinTag);
    await add('Kevin Doshi: I am allergic to shellfish', kevinTag);
    await add('Kevin Doshi: I live in San Francisco', kevinTag);
    await add('Kevin Doshi: I love hackathons and building AI projects', kevinTag);

    // Sam Altman's memories
    const samTag = getUserContainer('Sam Altman');
    await add('Sam Altman: I am the CEO of OpenAI', samTag);
    await add('Sam Altman: I am a strict vegetarian', samTag);
    await add('Sam Altman: I love Italian and Mediterranean cuisine', samTag);
    await add('Sam Altman: I prefer restaurants with private dining rooms', samTag);
    await add('Sam Altman: My favorite restaurant is The French Laundry', samTag);

    // Jennifer Aniston's memories
    const jenniferTag = getUserContainer('Jennifer Aniston');
    await add('Jennifer Aniston: I am an actress based in Los Angeles', jenniferTag);
    await add('Jennifer Aniston: I love Greek food and Mediterranean diet', jenniferTag);
    await add('Jennifer Aniston: I prefer to avoid gluten when possible', jenniferTag);
    await add('Jennifer Aniston: I love fresh salads', jenniferTag);
    await add('Jennifer Aniston: My favorite restaurant is Nobu in Malibu', jenniferTag);

    // Group memories
    const groupTag = getGroupContainer('the-inner-circle');
    await add('The Inner Circle group includes: Kevin Doshi, Sam Altman, Jennifer Aniston', groupTag);
    await add('Group dietary requirements: Kevin allergic to shellfish, Sam is vegetarian, Jennifer avoids gluten', groupTag);

    console.log(`[Seed] ✓ Completed! Added ${results.length} memories`);

    return NextResponse.json({
      success: true,
      message: `Seeded ${results.length} memories`,
      results,
    });

  } catch (error) {
    console.error('[Seed] Error:', error);
    return NextResponse.json({ 
      success: false, 
      error: String(error),
      results 
    }, { status: 500 });
  }
}

export async function GET() {
  return POST();
}