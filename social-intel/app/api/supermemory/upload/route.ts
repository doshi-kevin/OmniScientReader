// app/api/supermemory/upload/route.ts
// Upload files (images, videos, audio, PDFs) to Supermemory for context extraction

import { NextResponse } from "next/server";

export const config = {
  api: {
    bodyParser: false,
  },
};

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File;
    const userId = formData.get("userId") as string;
    const chatId = formData.get("chatId") as string;
    const userName = formData.get("userName") as string; // CURRENT user (uploader)
    const chatPartnerName = formData.get("chatPartnerName") as string; // CHAT PARTNER (who the file is about)

    if (!file) {
      return NextResponse.json(
        { success: false, error: "No file provided" },
        { status: 400 }
      );
    }

    console.log(`[Supermemory Upload] Uploading file: ${file.name} (${file.type}, ${file.size} bytes)`);
    console.log(`[Supermemory Upload] Uploaded by: ${userName}, About: ${chatPartnerName || 'unknown'}`);
    console.log(`[Supermemory Upload] Chat: ${chatId}`);

    const apiKey = process.env.SUPERMEMORY_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { success: false, error: "SUPERMEMORY_API_KEY not configured" },
        { status: 500 }
      );
    }

    // CRITICAL FIX: Store in CHAT PARTNER's container, not current user's!
    // When Kevin uploads "recording.mp3", it should be stored in SAM's container
    // because the recording is ABOUT what Sam said, not what Kevin said
    // Format: "user-{name}" (dash, lowercase, spaces-to-dashes) - same as getUserContainer()
    const targetPerson = chatPartnerName || userName; // Fallback to userName if no chat partner
    const containerTag = `user-${targetPerson.toLowerCase().replace(/\s+/g, '-')}`;

    console.log(`[Supermemory Upload] ✓ Storing in container: ${containerTag}`);
    console.log(`[Supermemory Upload] This allows Friday to retrieve context when replying to ${targetPerson}`);

    // Create form data for Supermemory API
    const supermemoryFormData = new FormData();
    supermemoryFormData.append("file", file);
    supermemoryFormData.append("containerTag", containerTag); // FIXED: singular "containerTag" not "containerTags"
    supermemoryFormData.append("metadata", JSON.stringify({
      uploadedBy: userName,
      aboutPerson: targetPerson,
      chatId,
      uploadedAt: new Date().toISOString(),
      fileName: file.name,
      fileType: file.type,
    }));

    // Upload to Supermemory
    const response = await fetch("https://api.supermemory.ai/v3/documents/file", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body: supermemoryFormData,
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`[Supermemory Upload] API error: ${errorText}`);
      return NextResponse.json(
        {
          success: false,
          error: `Supermemory API error: ${response.status} ${response.statusText}`,
        },
        { status: response.status }
      );
    }

    const data = await response.json();
    console.log(`[Supermemory Upload] ✓ File uploaded: ${data.id}`);

    return NextResponse.json({
      success: true,
      documentId: data.id,
      status: data.status,
      message: `File "${file.name}" uploaded successfully. Context extraction in progress.`,
    });
  } catch (error) {
    console.error("[Supermemory Upload] Error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
