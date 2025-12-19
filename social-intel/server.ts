import { createServer } from "http";
import { parse } from "url";
import next from "next";
import { Server as SocketIOServer } from "socket.io";

const dev = process.env.NODE_ENV !== "production";
const hostname = "localhost";
const port = parseInt(process.env.PORT || "3000", 10);

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

interface User {
  id: string;
  name: string;
  socketId: string;
}

const onlineUsers = new Map<string, User>();
const typingUsers = new Map<string, Set<string>>();

app.prepare().then(() => {
  const httpServer = createServer((req, res) => {
    const parsedUrl = parse(req.url!, true);
    handle(req, res, parsedUrl);
  });

  const io = new SocketIOServer(httpServer, {
    cors: { origin: "*", methods: ["GET", "POST"] },
    transports: ["websocket", "polling"],
  });

  io.on("connection", (socket) => {
    console.log(`[Socket] Client connected: ${socket.id}`);

    socket.on("user:online", (user: { id: string; name: string }) => {
      onlineUsers.set(user.id, { ...user, socketId: socket.id });
      io.emit("users:online", Array.from(onlineUsers.values()));
      console.log(`[Socket] User online: ${user.name}`);
    });

    socket.on("chat:join", (chatId: string) => {
      socket.join(`chat:${chatId}`);
      console.log(`[Socket] ${socket.id} joined chat:${chatId}`);
    });

    socket.on("chat:leave", (chatId: string) => {
      socket.leave(`chat:${chatId}`);
    });

    socket.on("message:send", (data) => {
      socket.to(`chat:${data.chatId}`).emit("message:new", data);
      typingUsers.get(data.chatId)?.delete(data.senderId);
    });

    socket.on("typing:start", ({ chatId, userId, userName }) => {
      if (!typingUsers.has(chatId)) typingUsers.set(chatId, new Set());
      typingUsers.get(chatId)!.add(userId);
      socket.to(`chat:${chatId}`).emit("typing:update", {
        chatId,
        userIds: Array.from(typingUsers.get(chatId)!),
      });
    });

    socket.on("typing:stop", ({ chatId, userId }) => {
      typingUsers.get(chatId)?.delete(userId);
      socket.to(`chat:${chatId}`).emit("typing:update", {
        chatId,
        userIds: Array.from(typingUsers.get(chatId) || []),
      });
    });

    socket.on("disconnect", () => {
      for (const [userId, user] of onlineUsers.entries()) {
        if (user.socketId === socket.id) {
          onlineUsers.delete(userId);
          io.emit("users:online", Array.from(onlineUsers.values()));
          console.log(`[Socket] User offline: ${user.name}`);
          break;
        }
      }
      console.log(`[Socket] Client disconnected: ${socket.id}`);
    });
  });

  httpServer.listen(port, () => {
    console.log(`> Ready on http://${hostname}:${port}`);
  });
});