import { io, Socket } from "socket.io-client";

let socket: Socket | null = null;

export const getSocket = (): Socket => {
  if (!socket) {
    socket = io(typeof window !== "undefined" ? window.location.origin : "", {
      transports: ["websocket", "polling"],
      autoConnect: false,
    });
  }
  return socket;
};

export const connectSocket = (userId: string, userName: string) => {
  const s = getSocket();
  if (!s.connected) {
    s.connect();
    s.emit("user:online", { id: userId, name: userName });
  }
  return s;
};

export const disconnectSocket = () => {
  socket?.disconnect();
  socket = null;
};