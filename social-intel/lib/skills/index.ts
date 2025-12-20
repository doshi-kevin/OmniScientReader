import {
  detectMentalHealthTrigger,
  generateSupportiveResponse,
  analyzeEmotionalContent,
  storeEmotionalContext,
  type SupportResponse,
} from "./mental-health";

import {
  detectWingmanTrigger,
  generateWingmanLine,
  extractCrushInfo,
  storeCrushContext,
  type WingmanResponse,
} from "./wingman";

export type SkillType = "mental_health" | "wingman" | "none";

export interface SkillResult {
  skill: SkillType;
  response: SupportResponse | WingmanResponse | null;
  shouldDisplay: boolean;
  privateToUser: boolean; // If true, only show to the requesting user
}

export interface Message {
  sender: string;
  senderId: string;
  content: string;
  timestamp?: string;
}

// Detect which skill (if any) should handle this message
export function detectSkill(message: string): {
  skill: SkillType;
  params: Record<string, any>;
} {
  // Check wingman first (more specific triggers)
  const wingman = detectWingmanTrigger(message);
  if (wingman.triggered) {
    return { skill: "wingman", params: { style: wingman.style } };
  }

  // Check mental health support
  if (detectMentalHealthTrigger(message)) {
    return { skill: "mental_health", params: {} };
  }

  return { skill: "none", params: {} };
}

// Execute the appropriate skill
export async function executeSkill(
  skill: SkillType,
  params: Record<string, any>,
  messages: Message[],
  requesterId: string,
  requesterName: string,
  chatId: string
): Promise<SkillResult> {
  console.log(`[Skills] Executing ${skill} with ${messages.length} messages`);
  console.log(`[Skills] Requester: ${requesterName} (${requesterId})`);
  
  if (messages.length > 0) {
    console.log(`[Skills] First message: ${messages[0].sender}: ${messages[0].content.slice(0, 50)}...`);
    console.log(`[Skills] Last message: ${messages[messages.length - 1].sender}: ${messages[messages.length - 1].content.slice(0, 50)}...`);
  }

  if (skill === "mental_health") {
    return executeMentalHealthSkill(messages, requesterId, requesterName, chatId);
  }

  if (skill === "wingman") {
    return executeWingmanSkill(
      messages,
      requesterId,
      requesterName,
      chatId,
      params.style || "smooth"
    );
  }

  return {
    skill: "none",
    response: null,
    shouldDisplay: false,
    privateToUser: false,
  };
}

// Mental Health Skill Execution
async function executeMentalHealthSkill(
  messages: Message[],
  requesterId: string,
  requesterName: string,
  chatId: string
): Promise<SkillResult> {
  console.log(`[MH Skill] Processing ${messages.length} messages for ${requesterName}`);
  
  if (messages.length === 0) {
    console.log(`[MH Skill] No messages to analyze`);
    return {
      skill: "mental_health",
      response: {
        suggestedReply: "I'm here for you. Tell me more about what's going on.",
        tone: "supportive",
        approach: "Open-ended support (no context available)",
        alternatives: ["How are you feeling right now?", "I'm listening whenever you're ready to share."],
        doNot: ["Don't dismiss their feelings"],
        emotionalContext: { primaryEmotion: "unknown", intensity: 5, topics: [], isDistressed: false, needsSupport: true, context: "No conversation context available" }
      },
      shouldDisplay: true,
      privateToUser: true,
    };
  }

  // Find the other person (the one needing support)
  const otherMessages = messages.filter((m) => m.senderId !== requesterId);
  
  console.log(`[MH Skill] Found ${otherMessages.length} messages from others`);
  
  if (otherMessages.length === 0) {
    return {
      skill: "mental_health",
      response: {
        suggestedReply: "I'm here for you. What's on your mind?",
        tone: "supportive",
        approach: "Waiting for them to share",
        alternatives: ["I'm listening.", "Take your time."],
        doNot: ["Don't rush them"],
        emotionalContext: { primaryEmotion: "unknown", intensity: 5, topics: [], isDistressed: false, needsSupport: true, context: "No messages from other person yet" }
      },
      shouldDisplay: true,
      privateToUser: true,
    };
  }

  const targetPerson = otherMessages[otherMessages.length - 1].sender;
  const targetId = otherMessages[otherMessages.length - 1].senderId;

  console.log(`[MH Skill] Target person: ${targetPerson}`);

  // Analyze emotional state
  const analysis = await analyzeEmotionalContent(
    messages.map((m) => ({ sender: m.sender, content: m.content })),
    targetPerson
  );

  console.log(`[MH Skill] Emotional analysis:`, analysis);

  // Store for future reference
  await storeEmotionalContext(targetId, targetPerson, chatId, analysis);

  // Generate supportive response
  const response = await generateSupportiveResponse(
    messages.map((m) => ({ sender: m.sender, content: m.content })),
    requesterName,
    targetPerson,
    analysis
  );

  console.log(`[MH Skill] Generated response:`, response.suggestedReply?.slice(0, 50));

  return {
    skill: "mental_health",
    response,
    shouldDisplay: true,
    privateToUser: true,
  };
}

// Wingman Skill Execution
async function executeWingmanSkill(
  messages: Message[],
  requesterId: string,
  requesterName: string,
  chatId: string,
  style: "cheesy" | "smooth" | "witty" | "genuine" | "playful"
): Promise<SkillResult> {
  console.log(`[Wingman Skill] Processing ${messages.length} messages for ${requesterName}, style: ${style}`);
  
  if (messages.length === 0) {
    console.log(`[Wingman Skill] No messages to analyze`);
    return {
      skill: "wingman",
      response: {
        suggestedLine: "Hey! How's your day going?",
        style,
        confidence: 5,
        alternatives: ["What's on your mind?", "I was just thinking about you"],
        context: "Starting fresh - no conversation history",
      },
      shouldDisplay: true,
      privateToUser: true,
    };
  }

  // Find the crush (the other person)
  const otherMessages = messages.filter((m) => m.senderId !== requesterId);
  
  console.log(`[Wingman Skill] Found ${otherMessages.length} messages from crush`);
  
  if (otherMessages.length === 0) {
    return {
      skill: "wingman",
      response: {
        suggestedLine: "So... what's the most interesting thing that happened to you today?",
        style,
        confidence: 6,
        alternatives: ["I've been thinking about our last conversation", "You know what? I'm really glad we're talking"],
        context: "Waiting for them to respond - make the first move!",
      },
      shouldDisplay: true,
      privateToUser: true,
    };
  }

  const crushName = otherMessages[otherMessages.length - 1].sender;
  const crushId = otherMessages[otherMessages.length - 1].senderId;

  console.log(`[Wingman Skill] Crush name: ${crushName}`);

  // Extract and store crush info for future reference
  const crushInfo = await extractCrushInfo(
    messages.map((m) => ({ sender: m.sender, content: m.content })),
    crushName
  );

  // Store each piece of info
  for (const interest of crushInfo.interests) {
    await storeCrushContext(requesterId, crushId, crushName, interest, "interest");
  }
  for (const trait of crushInfo.traits) {
    await storeCrushContext(requesterId, crushId, crushName, trait, "trait");
  }

  // Generate wingman line
  const response = await generateWingmanLine(
    messages.map((m) => ({ sender: m.sender, content: m.content })),
    requesterName,
    crushName,
    style
  );

  console.log(`[Wingman Skill] Generated line:`, response.suggestedLine?.slice(0, 50));

  return {
    skill: "wingman",
    response,
    shouldDisplay: true,
    privateToUser: true,
  };
}

// Re-export individual skill functions for direct use
export {
  detectMentalHealthTrigger,
  generateSupportiveResponse,
  detectWingmanTrigger,
  generateWingmanLine,
};

export type { SupportResponse, WingmanResponse };