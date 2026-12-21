import type { Action } from "@/game/types";
import type { PrivateState, PublicState } from "@/game/views";

/** Nachrichten vom Spieler-Gerät an den Spieltisch. */
export type ClientMessage =
  | { kind: "hello"; playerId: string }
  | { kind: "action"; playerId: string; action: Extract<Action, { type: "join" | "bluff" | "guess" }> };

/** Nachrichten vom Spieltisch an die Spieler. */
export type HostMessage =
  | { kind: "state"; state: PublicState }
  | { kind: "private"; to: string; state: PrivateState }
  | { kind: "error"; to: string; message: string };

export type Message = ({ from: "client" } & ClientMessage) | ({ from: "host" } & HostMessage);

/**
 * Verbindung zwischen Spieltisch und Spielern. Etappe 1: Browser-Tabs auf einem Rechner.
 * Etappe 2: Supabase Realtime, ohne dass sich Spiellogik oder Oberfläche ändern.
 */
export interface RoomTransport {
  send(message: Message): void;
  subscribe(handler: (message: Message) => void): () => void;
  close(): void;
}
