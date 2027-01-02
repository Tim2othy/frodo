/** The Cloudflare side: hands out the game, and opens one Room for each journey. */

import { DurableObject } from 'cloudflare:workers';
import { isCode } from '../src/online/wire.js';
import { Room } from './room.js';

export default {
  /** The game itself is a static file and never gets here. */
  fetch(request, env) {
    const url = new URL(request.url);
    const code = url.pathname.match(/^\/room\/([^/]+)$/)?.[1];
    if (!code || !isCode(code)) return new Response('Nothing here', { status: 404 });
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('This is for the game', { status: 426 });
    if (request.headers.get('Origin') !== url.origin) return new Response('Only for the game itself', { status: 403 });
    return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(request);
  },
};

/** Sleeps while nobody says anything, and then knows again who is who from what is pinned to each socket. */
export class MeetingPlace extends DurableObject {
  room = null;

  constructor(ctx, env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    for (const socket of ctx.getWebSockets()) {
      const pinned = socket.deserializeAttachment();
      if (pinned?.role) this.#open(pinned.code).people.set(socket, { role: pinned.role, tab: pinned.tab, at: null });
    }
  }

  fetch(request) {
    const code = new URL(request.url).pathname.split('/').pop();
    const { 0: theirs, 1: ours } = new WebSocketPair();
    this.ctx.acceptWebSocket(ours);
    ours.serializeAttachment({ code });
    return new Response(null, { status: 101, webSocket: theirs });
  }

  async webSocketMessage(socket, data) {
    await this.#open(socket.deserializeAttachment().code).hear(socket, data);
  }

  webSocketClose(socket) {
    this.room?.leave(socket);
  }

  webSocketError(socket) {
    this.room?.leave(socket);
  }

  #open(code) {
    this.room ??= new Room(code, (socket, person) => socket.serializeAttachment({ code, ...person }));
    return this.room;
  }
}
