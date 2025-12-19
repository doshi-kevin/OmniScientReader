"use client";
import { useEffect, useState, useCallback, useRef } from "react";
import { getSocket, connectSocket } from "@/lib/socket";
import { Message } from "@/types";

export function useSocket(userId: string, userName: string) {
  const [isConnected, setIsConnected] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState<string[]>([]);
  const [typingUsers, setTypingUsers] = useState<Map<string, string[]>>(new Map());
  const socketRef = useRef(getSocket());

  useEffect(() => {
    if (!userId) return; // Guard: don't connect without user

    const socket = connectSocket(userId, userName);
    socketRef.current = socket;

    socket.on("connect", () => setIsConnected(true));
    socket.on("disconnect", () => setIsConnected(false));
    socket.on("users:online", (users) => setOnlineUsers(users.map((u: any) => u.id)));
    socket.on("typing:update", ({ chatId, userIds }) => {
      setTypingUsers((prev) => new Map(prev).set(chatId, userIds.filter((id: string) => id !== userId)));
    });

    return () => {
      socket.off("connect");
      socket.off("disconnect");
      socket.off("users:online");
      socket.off("typing:update");
    };
  }, [userId, userName]);

  const joinChat = useCallback((chatId: string) => {
    socketRef.current.emit("chat:join", chatId);
  }, []);

  const leaveChat = useCallback((chatId: string) => {
    socketRef.current.emit("chat:leave", chatId);
  }, []);

  const sendMessage = useCallback((message: Message & { sender: any }) => {
    socketRef.current.emit("message:send", message);
  }, []);

  const startTyping = useCallback((chatId: string) => {
    socketRef.current.emit("typing:start", { chatId, userId, userName });
  }, [userId, userName]);

  const stopTyping = useCallback((chatId: string) => {
    socketRef.current.emit("typing:stop", { chatId, userId });
  }, [userId]);

  const onNewMessage = useCallback((callback: (msg: Message) => void) => {
    socketRef.current.on("message:new", callback);
    return () => socketRef.current.off("message:new", callback);
  }, []);

  return {
    isConnected,
    onlineUsers,
    typingUsers,
    joinChat,
    leaveChat,
    sendMessage,
    startTyping,
    stopTyping,
    onNewMessage,
  };
}