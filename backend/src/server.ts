import http from "node:http";
import { Server } from "socket.io";
import { app } from "./app.js";
import { connectDatabase } from "./config/db.js";
import { env, corsOrigins } from "./config/env.js";
import { setIo } from "./lib/realtime.js";
import { registerKitchenSocket } from "./sockets/kitchen.socket.js";

await connectDatabase();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: corsOrigins } });
setIo(io); registerKitchenSocket(io);
server.listen(env.PORT, () => console.log(`Restaurant Billing API listening on http://localhost:${env.PORT}`));
