"use client";
import { useState } from "react";
import { X, Users, User } from "lucide-react";
import { useChatStore } from "@/stores/chatStore";

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export default function CreateChatModal({ isOpen, onClose }: Props) {
  const { users, currentUser, fetchChats } = useChatStore();
  const [mode, setMode] = useState<"dm" | "group">("dm");
  const [groupName, setGroupName] = useState("");
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  const otherUsers = users.filter((u) => u.id !== currentUser?.id);

  const toggleUser = (userId: string) => {
    setSelectedUsers((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const handleCreate = async () => {
    if (!currentUser || selectedUsers.length === 0) return;
    if (mode === "group" && !groupName.trim()) return;

    setLoading(true);
    try {
      const memberIds = [currentUser.id, ...selectedUsers];
      
      // For DM, find existing or create new
      const res = await fetch("/api/chats", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: mode,
          name: mode === "group" ? groupName : otherUsers.find((u) => u.id === selectedUsers[0])?.name,
          memberIds,
        }),
      });

      if (res.ok) {
        await fetchChats();
        onClose();
        setGroupName("");
        setSelectedUsers([]);
      }
    } catch (err) {
      console.error("Failed to create chat:", err);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-2xl w-full max-w-md mx-4 overflow-hidden">
        <div className="flex items-center justify-between p-4 border-b">
          <h2 className="text-lg font-semibold text-gray-900">New Chat</h2>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded-full">
            <X size={20} className="text-gray-500" />
          </button>
        </div>

        <div className="p-4">
          {/* Mode Toggle */}
          <div className="flex gap-2 mb-4">
            <button
              onClick={() => { setMode("dm"); setSelectedUsers([]); }}
              className={`flex-1 py-2 px-4 rounded-lg flex items-center justify-center gap-2 transition ${
                mode === "dm" ? "bg-blue-500 text-white" : "bg-gray-100 text-gray-700"
              }`}
            >
              <User size={18} /> Direct Message
            </button>
            <button
              onClick={() => { setMode("group"); setSelectedUsers([]); }}
              className={`flex-1 py-2 px-4 rounded-lg flex items-center justify-center gap-2 transition ${
                mode === "group" ? "bg-blue-500 text-white" : "bg-gray-100 text-gray-700"
              }`}
            >
              <Users size={18} /> Group
            </button>
          </div>

          {/* Group Name */}
          {mode === "group" && (
            <input
              type="text"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder="Group name..."
              className="w-full px-4 py-2 border rounded-lg mb-4 outline-none focus:ring-2 focus:ring-blue-500"
            />
          )}

          {/* User Selection */}
          <p className="text-sm text-gray-500 mb-2">
            {mode === "dm" ? "Select a user" : "Select members"}
          </p>
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {otherUsers.map((user) => (
              <button
                key={user.id}
                onClick={() => {
                  if (mode === "dm") {
                    setSelectedUsers([user.id]);
                  } else {
                    toggleUser(user.id);
                  }
                }}
                className={`w-full p-3 rounded-lg flex items-center gap-3 transition ${
                  selectedUsers.includes(user.id)
                    ? "bg-blue-50 border-2 border-blue-500"
                    : "bg-gray-50 hover:bg-gray-100 border-2 border-transparent"
                }`}
              >
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-violet-400 to-violet-600 flex items-center justify-center text-white font-medium">
                  {user.name.charAt(0).toUpperCase()}
                </div>
                <span className="text-gray-900 font-medium">{user.name}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 border-t bg-gray-50">
          <button
            onClick={handleCreate}
            disabled={loading || selectedUsers.length === 0 || (mode === "group" && !groupName.trim())}
            className="w-full py-3 bg-blue-500 text-white rounded-lg font-medium disabled:opacity-50 hover:bg-blue-600 transition"
          >
            {loading ? "Creating..." : "Create Chat"}
          </button>
        </div>
      </div>
    </div>
  );
}