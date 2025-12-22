"use client";
import { useEffect, useState } from "react";
import { Users, Plus, LogOut, RefreshCw } from "lucide-react";
import { useChatStore } from "@/stores/chatStore";
import { useSocket } from "@/hooks/useSocket";
import { disconnectSocket } from "@/lib/socket";
import CreateChatModal from "./CreateChatModal";

export default function Sidebar() {
  const { chats, currentChat, currentUser, setCurrentChat, setCurrentUser, fetchChats } = useChatStore();
  const { onlineUsers } = useSocket(currentUser?.id || "", currentUser?.name || "");
  const [showModal, setShowModal] = useState(false);
  const [clearingMemory, setClearingMemory] = useState(false);

  useEffect(() => {
    if (currentUser) fetchChats();
  }, [currentUser, fetchChats]);

  const handleLogout = () => {
    disconnectSocket();
    setCurrentChat(null);
    setCurrentUser(null);
  };

  const handleClearMemories = async () => {
    if (!confirm("⚠️ This will delete ALL Friday memories across all users. Are you sure?\n\nThis is useful when there's confusion in the data and you want to start fresh.")) {
      return;
    }

    setClearingMemory(true);

    try {
      console.log('[Sidebar] Clearing all Friday memories...');

      const response = await fetch('/api/supermemory/clear', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'clear_all' })
      });

      const data = await response.json();

      if (data.success) {
        alert(`✅ Success!\n\nDeleted ${data.deletedCount} memories.\n\nFriday will start learning fresh from your next conversations.`);
        console.log(`[Sidebar] Cleared ${data.deletedCount} memories`);
      } else {
        alert(`❌ Error: ${data.error || 'Failed to clear memories'}`);
        console.error('[Sidebar] Clear failed:', data);
      }
    } catch (error) {
      console.error('[Sidebar] Clear error:', error);
      alert('❌ Error clearing memories. Check console for details.');
    } finally {
      setClearingMemory(false);
    }
  };

  const isUserOnline = (members: any[]) => {
    return members?.some((m) => m.userId !== currentUser?.id && onlineUsers.includes(m.userId));
  };

  // Get the OTHER person's name in a DM chat
  const getDmChatName = (chat: any): string => {
    if (chat.type !== "dm") return chat.name || "Group";

    // Find the participant who is NOT the current user
    const participants = chat.participants || chat.members || [];
    const otherParticipant = participants.find((p: any) => p.userId !== currentUser?.id);
    return otherParticipant?.user?.name || chat.name || "Chat";
  };

  // Get initials for avatar
  const getChatInitial = (chat: any): string => {
    const name = getDmChatName(chat);
    return name.charAt(0).toUpperCase();
  };

  return (
    <>
      <div className="w-80 bg-white border-r border-gray-200 flex flex-col h-full shadow-lg">
        <div className="p-6 border-b border-gray-100 bg-gradient-to-r from-purple-50 to-blue-50">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Friday</h1>
              <p className="text-xs text-purple-600">Omniscient Reader</p>
            </div>
            <button
              onClick={() => setShowModal(true)}
              className="p-2.5 hover:bg-white hover:shadow-md rounded-full transition-all"
              title="New Chat"
            >
              <Plus size={20} className="text-purple-600" />
            </button>
          </div>
          <input
            type="text"
            placeholder="Search conversations..."
            className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all"
          />
        </div>

        <div className="px-6 py-3 text-xs font-medium text-gray-500 flex items-center gap-2 bg-gray-50">
          <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
          {onlineUsers.length} online
        </div>

        <div className="flex-1 overflow-y-auto">
          {chats.map((chat) => {
            const chatParticipants = chat.participants || chat.members || [];
            const isOnline = chat.type === "dm" && isUserOnline(chatParticipants);
            const chatDisplayName = chat.type === "dm" ? getDmChatName(chat) : (chat.name || "Group");

            return (
              <div
                key={chat.id}
                onClick={() => setCurrentChat(chat)}
                className={`flex items-center gap-4 px-6 py-4 cursor-pointer hover:bg-purple-50 transition-all ${
                  currentChat?.id === chat.id
                    ? "bg-gradient-to-r from-purple-100 to-blue-100 border-r-4 border-purple-500"
                    : ""
                }`}
              >
                <div className="relative">
                  <div className={`w-14 h-14 rounded-full ${
                    chat.type === "group"
                      ? "bg-gradient-to-br from-purple-400 to-purple-600"
                      : "bg-gradient-to-br from-blue-400 to-indigo-600"
                  } flex items-center justify-center text-white font-semibold text-lg shadow-md`}>
                    {chat.type === "group" ? <Users size={24} /> : getChatInitial(chat)}
                  </div>
                  {isOnline && (
                    <span className="absolute bottom-0 right-0 w-4 h-4 bg-green-500 border-3 border-white rounded-full shadow-sm" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-gray-900 truncate text-base">{chatDisplayName}</h3>
                  <p className="text-sm text-gray-500 truncate">
                    {chat.type === "group" ? `${chatParticipants.length} members` : isOnline ? "Online" : "Offline"}
                  </p>
                </div>
              </div>
            );
          })}
          {chats.length === 0 && (
            <div className="p-8 text-center">
              <div className="text-gray-400 text-sm mb-2">No conversations yet</div>
              <button
                onClick={() => setShowModal(true)}
                className="text-purple-600 text-sm font-medium hover:underline"
              >
                Start a chat
              </button>
            </div>
          )}
        </div>

        {currentUser && (
          <div className="p-5 border-t border-gray-200 bg-gradient-to-r from-purple-50 to-blue-50">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-green-400 to-emerald-600 flex items-center justify-center text-white font-bold text-lg shadow-md">
                {currentUser.name.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1">
                <p className="font-semibold text-gray-900">{currentUser.name}</p>
                <p className="text-xs text-green-600 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 bg-green-500 rounded-full" />
                  Active now
                </p>
              </div>
              <button
                onClick={handleLogout}
                className="p-2.5 hover:bg-white hover:shadow-md rounded-full transition-all"
                title="Switch User"
              >
                <LogOut size={18} className="text-purple-600" />
              </button>
            </div>

            <button
              onClick={handleClearMemories}
              disabled={clearingMemory}
              className={`w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-white border-2 border-purple-200 rounded-xl text-sm font-medium transition-all ${
                clearingMemory
                  ? 'opacity-50 cursor-not-allowed'
                  : 'hover:bg-purple-50 hover:border-purple-300 hover:shadow-md'
              }`}
              title="Clear all Friday memories and start fresh"
            >
              <RefreshCw size={16} className={`text-purple-600 ${clearingMemory ? 'animate-spin' : ''}`} />
              <span className="text-purple-900">
                {clearingMemory ? 'Clearing...' : 'Refresh Friday'}
              </span>
            </button>
          </div>
        )}
      </div>

      <CreateChatModal isOpen={showModal} onClose={() => setShowModal(false)} />
    </>
  );
}