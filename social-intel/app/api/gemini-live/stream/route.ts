// Add this to your component logic
import { GoogleGenerativeAI } from "@google/generative-ai";

async function startLiveSession() {
  const genAI = new GoogleGenerativeAI(process.env.NEXT_PUBLIC_GEMINI_API_KEY!);
  
  // 1. Establish the Live Connection
  const connection = await genAI.live.connect({
    model: "gemini-2.5-flash-native-audio-preview-12-2025",
    config: { responseModalities: ["audio"] }
  });

  // 2. Stream audio chunks in real-time (not a single POST)
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const audioContext = new AudioContext();
  const source = audioContext.createMediaStreamSource(stream);
  const processor = audioContext.createScriptProcessor(4096, 1, 1);

  processor.onaudioprocess = (e) => {
    const inputData = e.inputBuffer.getChannelData(0);
    // Convert to 16-bit PCM and send via WebSocket
    connection.send({ realTimeInput: { mediaChunks: [{ data: convertToPCM(inputData), mimeType: "audio/pcm" }] } });
  };
  
  // 3. Handle live responses and save to Supermemory later
  connection.onmessage = (msg) => {
    if (msg.serverContent?.modelTurn?.parts) {
      const text = msg.serverContent.modelTurn.parts[0].text;
      setTranscript(prev => [...prev, `Gemini: ${text}`]);
    }
  };
}