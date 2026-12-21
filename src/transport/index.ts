import { TRANSPORT } from "@/lib/config";
import { createBroadcastTransport } from "./broadcast";
import { createSupabaseTransport } from "./supabase";
import type { Identity, RoomTransport } from "./types";

export function createTransport(roomId: string, identity: Identity): RoomTransport {
  return TRANSPORT === "lokal" ? createBroadcastTransport(roomId) : createSupabaseTransport(roomId, identity);
}

export type { ClientMessage, HostMessage, Identity, Message, RoomTransport } from "./types";
