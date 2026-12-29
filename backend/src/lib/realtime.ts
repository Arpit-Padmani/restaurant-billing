import type { Server } from "socket.io";

let io: Server | null = null;
export const setIo = (server: Server) => { io = server; };
/** Push a live update to every kitchen / floor screen. No-op before the socket server starts (tests, seed). */
export const emit = (event: string, payload: unknown) => { io?.to("kitchen").emit(event, payload); };
