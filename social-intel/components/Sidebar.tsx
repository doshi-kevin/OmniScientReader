"use client";
import { useEffect, useState } from "react";
import { Users, Plus, LogOut } from "lucide-react";
import { useChatStore } from "@/stores/chatStore";
import { useSocket } from "@/hooks/useSocket";
import { disconnectSocket } from "@/lib/socket";
import CreateChatModal from "./CreateChatModal";

export default function Sidebar() {
  const { chats, currentChat, currentUser, setCurrentChat, setCurrentUser, fetchChats } = useChatStore();
  const { onlineUsers } = useSocket(currentUser?.id || "", currentUser?.name || "");
  const [showModal, setShowModal] = useState(false);

  useEffect(() => {
    if (currentUser) fetchChats();
  }, [currentUser, fetchChats]);

  const handleLogout = () => {
    disconnectSocket();
    setCurrentChat(null);
    setCurrentUser(null);
  };

  const isUserOnline = (members: any[]) => {
    return members?.some((m) => m.userId !== currentUser?.id && onlineUsers.includes(m.userId));
  };

  // Get the OTHER person's name in a DM chat
  const getDmChatName = (chat: any): string => {
    if (chat.type !== "dm") return chat.name || "Group";
    
    // Find the member who is NOT the current user
    const otherMember = chat.members?.find((m: any) => m.userId !== currentUser?.id);
    return otherMember?.user?.name || chat.name || "Chat";
  };

  // Get initials for avatar
  const getChatInitial = (chat: any): string => {
    const name = getDmChatName(chat);
    return name.charAt(0).toUpperCase();
  };

  return (
    <>
      <div className="w-80 bg-gray-50 border-r flex flex-col h-full">
        <div className="p-4 border-b bg-white">
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-xl font-bold text-gray-900">Chats</h1>
            <button 
              onClick={() => setShowModal(true)}
              className="p-2 hover:bg-gray-100 rounded-full"
            >
              <Plus size={20} className="text-gray-600" />
            </button>
          </div>
          <input
            type="text"
            placeholder="Search chats..."
            className="w-full px-4 py-2 bg-gray-100 rounded-full text-sm outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="px-4 py-2 text-xs text-gray-500 flex items-center gap-2">
          <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
          {onlineUsers.length} online
        </div>

        <div className="flex-1 overflow-y-auto">
          {chats.map((chat) => {
            const isOnline = chat.type === "dm" && isUserOnline(chat.members || []);
            const chatDisplayName = chat.type === "dm" ? getDmChatName(chat) : (chat.name || "Group");
            
            return (
              <div
                key={chat.id}
                onClick={() => setCurrentChat(chat)}
                className={`flex items-center gap-3 p-4 cursor-pointer hover:bg-gray-100 transition-colors ${
                  currentChat?.id === chat.id ? "bg-blue-50 border-r-2 border-blue-500" : ""
                }`}
              >
                <div className="relative">
                  <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center text-white font-semibold">
                    {chat.type === "group" ? <Users size={20} /> : getChatInitial(chat)}
                  </div>
                  {isOnline && (
                    <span className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-green-500 border-2 border-white rounded-full" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-medium text-gray-900 truncate">{chatDisplayName}</h3>
                  <p className="text-sm text-gray-500 truncate">
                    {chat.type === "group" ? `${chat.members?.length || 0} members` : "Direct message"}
                  </p>
                </div>
              </div>
            );
          })}
          {chats.length === 0 && (
            <div className="p-4 text-center text-gray-500 text-sm">No chats yet</div>
          )}
        </div>

        {currentUser && (
          <div className="p-4 border-t bg-white flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-green-400 to-green-600 flex items-center justify-center text-white font-semibold">
              {currentUser.name.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1">
              <p className="font-medium text-gray-900 text-sm">{currentUser.name}</p>
              <p className="text-xs text-green-500">Online</p>
            </div>
            <button onClick={handleLogout} className="p-2 hover:bg-gray-100 rounded-full" title="Switch User">
              <LogOut size={18} className="text-gray-500" />
            </button>
          </div>
        )}
      </div>

      <CreateChatModal isOpen={showModal} onClose={() => setShowModal(false)} />
    </>
  );
}