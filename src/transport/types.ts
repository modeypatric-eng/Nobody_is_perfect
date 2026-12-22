import type { Action } from "@/game/types";
import type { PrivateState, PublicState } from "@/game/views";

/** Nachrichten vom Spieler-Gerät an den Spieltisch. */
export type ClientMessage =
  | { kind: "hello"; playerId: string }
  | { kind: "action"; playerId: string; action: Extract<Action, { type: "join" | "bluff" | "guess" | "estimate" | "returnBluff" | "readerClock" }> };

/** Aktionen, die ein Spieler-Gerät schicken darf. Alles andere darf nur der Spieltisch. */
export const CLIENT_ACTIONS = ["join", "bluff", "guess", "estimate", "returnBluff", "readerClock"] as const;

/** Nachrichten vom Spieltisch an die Spieler. */
export type HostMessage =
  | { kind: "state"; state: PublicState }
  | { kind: "private"; to: string; state: PrivateState }
  | { kind: "error"; to: string; message: string };

export type Message = ({ from: "client" } & ClientMessage) | ({ from: "host" } & HostMessage);

export type Identity = { role: "host" } | { role: "player"; playerId: string };

/**
 * Verbindung zwischen Spieltisch und Spielern. Spiellogik und Oberfläche wissen nicht,
 * ob darunter Browser-Tabs (lokal) oder Supabase Realtime (Handys) arbeiten.
 */
export interface RoomTransport {
  send(message: Message): void;
  subscribe(handler: (message: Message) => void): () => void;
  /** Wird bei jeder (Wieder-)Verbindung aufgerufen. */
  onReady(handler: () => void): () => void;
  close(): void;
}
