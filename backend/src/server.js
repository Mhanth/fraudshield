import dotenv from "dotenv";
import http from "http";
import { Server } from "socket.io";
import app from "./app.js";
import { connectDB } from "./config/db.js";
import { setSocketServer } from "./services/socketService.js";

dotenv.config();

const port = Number(process.env.PORT || 5000);
const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: "*" }
});

setSocketServer(io);

io.on("connection", (socket) => {
  socket.on("join-role", (role) => {
    if (role === "merchant" || role === "admin") {
      socket.join(role);
    }
  });
});

const start = async () => {
  try {
    await connectDB();
    server.listen(port, () => {
      console.log(`Backend server running on port ${port}`);
    });
  } catch (error) {
    console.error("Server failed to start", error);
    process.exit(1);
  }
};

start();
