import { createClient, type RealtimeChannel, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/config";
import type { Identity, Message, RoomTransport } from "./types";

const EVENT = "m";

let client: SupabaseClient | null = null;
function getClient(): SupabaseClient {
  client ??= createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}

/** Gemeinsamer Kanal des Tisches (öffentlicher Spielstand, Meldungen der Spieler). */
const tableTopic = (roomId: string) => `bluff-${roomId}-tisch`;
/** Privater Kanal je Spieler. Die Spieler-ID kennt nur dessen Gerät und der Tisch. */
const playerTopic = (roomId: string, playerId: string) => `bluff-${roomId}-p-${playerId}`;

/**
 * Supabase Realtime Broadcast. Keine Datenbank: Der Spieltisch hält den Spielstand,
 * die Kanäle reichen nur Nachrichten weiter.
 */
export function createSupabaseTransport(roomId: string, identity: Identity): RoomTransport {
  const supabase = getClient();
  const handlers = new Set<(m: Message) => void>();
  const readyHandlers = new Set<() => void>();
  const channels: RealtimeChannel[] = [];
  const playerChannels = new Map<string, RealtimeChannel>();
  let closed = false;

  const deliver = (payload: unknown) => {
    for (const h of handlers) h(payload as Message);
  };

  const open = (topic: string, listen: boolean, onSubscribed?: () => void) => {
    const channel = supabase.channel(topic, { config: { broadcast: { self: false } } });
    if (listen) channel.on("broadcast", { event: EVENT }, ({ payload }) => deliver(payload));
    channel.subscribe((status) => {
      if (status === "SUBSCRIBED" && !closed) onSubscribed?.();
    });
    channels.push(channel);
    return channel;
  };

  const ready = () => {
    for (const h of readyHandlers) h();
  };

  const table = open(tableTopic(roomId), true, ready);
  if (identity.role === "player") {
    open(playerTopic(roomId, identity.playerId), true);
  }

  const playerChannel = (playerId: string) => {
    let channel = playerChannels.get(playerId);
    if (!channel) {
      channel = open(playerTopic(roomId, playerId), false);
      playerChannels.set(playerId, channel);
    }
    return channel;
  };

  const sendOn = (channel: RealtimeChannel, message: Message) => {
    void channel.send({ type: "broadcast", event: EVENT, payload: message });
  };

  return {
    send(message) {
      if (closed) return;
      if (message.from === "host" && (message.kind === "private" || message.kind === "error")) {
        sendOn(playerChannel(message.to), message);
      } else {
        sendOn(table, message);
      }
    },
    subscribe(handler) {
      handlers.add(handler);
      return () => handlers.delete(handler);
    },
    onReady(handler) {
      readyHandlers.add(handler);
      return () => readyHandlers.delete(handler);
    },
    close() {
      closed = true;
      for (const c of channels) void supabase.removeChannel(c);
    },
  };
}
