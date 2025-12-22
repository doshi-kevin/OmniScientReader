"use client";
import { useState } from "react";

export default function TestPage() {
  const [results, setResults] = useState<any>({});
  const [loading, setLoading] = useState<string | null>(null);

  const runTest = async (testName: string, testFn: () => Promise<any>) => {
    setLoading(testName);
    try {
      const result = await testFn();
      setResults((prev: any) => ({ ...prev, [testName]: { success: true, data: result } }));
    } catch (error: any) {
      setResults((prev: any) => ({ ...prev, [testName]: { success: false, error: error.message } }));
    }
    setLoading(null);
  };

  // Test 1: Add Memory
  const testAddMemory = () => runTest("addMemory", async () => {
    const res = await fetch("/api/memory/add", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: "Test user likes pizza and hates spicy food",
        containerTag: "user_test_123",
        metadata: { type: "preference", category: "food" },
      }),
    });
    return res.json();
  });

  // Test 2: Search Memory
  const testSearchMemory = () => runTest("searchMemory", async () => {
    const res = await fetch("/api/memory/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        query: "food preferences",
        containerTag: "user_test_123",
        limit: 5,
      }),
    });
    return res.json();
  });

  // Test 3: Get Profile
  const testProfile = () => runTest("profile", async () => {
    const res = await fetch("/api/memory/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        containerTag: "user_test_123",
      }),
    });
    return res.json();
  });

  // Test 4: Gemini LLM
  const testGemini = () => runTest("gemini", async () => {
    const res = await fetch("/api/test/gemini", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: "I hate spicy food, it gives me heartburn",
      }),
    });
    return res.json();
  });

  // Test 5: Full Intelligence Pipeline
  const testIntelligence = () => runTest("intelligence", async () => {
    const res = await fetch("/api/intelligence", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: "I hate spicy food, it gives me heartburn",
        senderId: "test_user_123",
        senderName: "Test User",
        chatId: "test_chat",
        chatType: "group",
        groupId: "test_group",
        participantIds: ["test_user_123"],
      }),
    });
    return res.json();
  });

  // Test 6: Intent Detection
  const testIntent = () => runTest("intent", async () => {
    const res = await fetch("/api/test/intent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: "Find us a good Italian restaurant for Saturday",
      }),
    });
    return res.json();
  });

  // Test 7: Friday Suggestion
  const testFriday = () => runTest("friday", async () => {
    const res = await fetch("/api/friday/suggest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: "Want to grab lunch tomorrow?",
        senderName: "Sam Altman",
        currentUserName: "Kevin Doshi",
      }),
    });
    return res.json();
  });

  const ResultBox = ({ name, result }: { name: string; result: any }) => (
    <div className={`p-4 rounded-lg border ${result?.success ? "bg-green-50 border-green-200" : "bg-red-50 border-red-200"}`}>
      <div className="flex items-center justify-between mb-2">
        <span className="font-medium">{name}</span>
        <span className={`text-sm ${result?.success ? "text-green-600" : "text-red-600"}`}>
          {result?.success ? "✓ Pass" : "✗ Fail"}
        </span>
      </div>
      <pre className="text-xs bg-white p-2 rounded overflow-auto max-h-40">
        {JSON.stringify(result?.data || result?.error, null, 2)}
      </pre>
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-100 p-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold mb-2">🧪 Social Intel Test Dashboard</h1>
        <p className="text-gray-600 mb-8">Test all integrations: Supermemory, Gemini, Intelligence Pipeline</p>

        {/* Test Buttons */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-8">
          <button
            onClick={testAddMemory}
            disabled={loading === "addMemory"}
            className="p-4 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50"
          >
            {loading === "addMemory" ? "Testing..." : "1. Add Memory"}
          </button>
          <button
            onClick={testSearchMemory}
            disabled={loading === "searchMemory"}
            className="p-4 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50"
          >
            {loading === "searchMemory" ? "Testing..." : "2. Search Memory"}
          </button>
          <button
            onClick={testProfile}
            disabled={loading === "profile"}
            className="p-4 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50"
          >
            {loading === "profile" ? "Testing..." : "3. Get Profile"}
          </button>
          <button
            onClick={testGemini}
            disabled={loading === "gemini"}
            className="p-4 bg-purple-500 text-white rounded-lg hover:bg-purple-600 disabled:opacity-50"
          >
            {loading === "gemini" ? "Testing..." : "4. Test Gemini"}
          </button>
          <button
            onClick={testIntelligence}
            disabled={loading === "intelligence"}
            className="p-4 bg-violet-500 text-white rounded-lg hover:bg-violet-600 disabled:opacity-50"
          >
            {loading === "intelligence" ? "Testing..." : "5. Full Pipeline"}
          </button>
          <button
            onClick={testIntent}
            disabled={loading === "intent"}
            className="p-4 bg-orange-500 text-white rounded-lg hover:bg-orange-600 disabled:opacity-50"
          >
            {loading === "intent" ? "Testing..." : "6. Test Intent"}
          </button>
          <button
            onClick={testFriday}
            disabled={loading === "friday"}
            className="p-4 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50"
          >
            {loading === "friday" ? "Testing..." : "7. Friday Suggest"}
          </button>
        </div>

        {/* Results */}
        <div className="space-y-4">
          <h2 className="text-xl font-semibold">Results</h2>
          {Object.keys(results).length === 0 ? (
            <p className="text-gray-500">Click a test button to see results</p>
          ) : (
            <div className="grid gap-4">
              {Object.entries(results).map(([name, result]) => (
                <ResultBox key={name} name={name} result={result} />
              ))}
            </div>
          )}
        </div>

        {/* Environment Check */}
        <div className="mt-8 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
          <h3 className="font-medium mb-2">⚠️ Environment Variables Required</h3>
          <ul className="text-sm text-gray-600 space-y-1">
            <li>• <code>SUPERMEMORY_API_KEY</code> - Get from console.supermemory.ai</li>
            <li>• <code>GEMINI_API_KEY</code> - Get from aistudio.google.com</li>
          </ul>
        </div>
      </div>
    </div>
  );
}