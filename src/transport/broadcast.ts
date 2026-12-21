import type { Message, RoomTransport } from "./types";

/** Verbindet Tabs desselben Browsers über BroadcastChannel. */
export function createBroadcastTransport(roomId: string): RoomTransport {
  const channel = new BroadcastChannel(`bluffspiel:${roomId}`);
  const handlers = new Set<(m: Message) => void>();
  channel.onmessage = (event: MessageEvent<Message>) => {
    for (const h of handlers) h(event.data);
  };
  return {
    send: (message) => channel.postMessage(message),
    subscribe(handler) {
      handlers.add(handler);
      return () => handlers.delete(handler);
    },
    close: () => channel.close(),
  };
}
