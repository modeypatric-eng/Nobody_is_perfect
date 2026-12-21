import { createBroadcastTransport } from "./broadcast";
import type { RoomTransport } from "./types";

export function createTransport(roomId: string): RoomTransport {
  return createBroadcastTransport(roomId);
}

export type { ClientMessage, HostMessage, Message, RoomTransport } from "./types";
