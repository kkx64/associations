import { Room, Player, MessageType } from './types';
import { WebSocket } from 'ws';
import { WORDS } from './words';

export class RoomManager {
  private rooms: Map<string, Room> = new Map();
  private readonly ROOM_TIMEOUT = 10 * 60 * 1000; // 10 minutes

  generateRoomCode(): string {
    const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += characters.charAt(Math.floor(Math.random() * characters.length));
    }
    return code;
  }

  getRandomWord(): string {
    return WORDS[Math.floor(Math.random() * WORDS.length)];
  }

  createRoom(hostId: string, hostName: string, ws: WebSocket): Room {
    let code = this.generateRoomCode();
    while (this.rooms.has(code)) {
      code = this.generateRoomCode();
    }

    const room: Room = {
      code,
      hostId,
      players: new Map(),
      word: null,
      gameStarted: false,
      createdAt: Date.now()
    };

    const host: Player = {
      id: hostId,
      name: hostName,
      ws,
      isImposter: false
    };

    room.players.set(hostId, host);
    this.rooms.set(code, room);

    this.scheduleRoomDeletion(code);

    return room;
  }

  joinRoom(code: string, playerId: string, playerName: string, ws: WebSocket): Room | null {
    const room = this.rooms.get(code);
    if (!room) {
      return null;
    }

    if (room.gameStarted) {
      return null;
    }

    const player: Player = {
      id: playerId,
      name: playerName,
      ws,
      isImposter: false
    };

    room.players.set(playerId, player);

    // Cancel deletion timer when new player joins
    if (room.deleteTimer) {
      clearTimeout(room.deleteTimer);
      room.deleteTimer = undefined;
    }

    return room;
  }

  leaveRoom(code: string, playerId: string): void {
    const room = this.rooms.get(code);
    if (!room) return;

    room.players.delete(playerId);

    // If room is empty, delete it
    if (room.players.size === 0) {
      this.deleteRoom(code);
    } else if (playerId === room.hostId) {
      // Transfer host to another player
      const newHost = Array.from(room.players.values())[0];
      room.hostId = newHost.id;
    }
  }

  startGame(code: string): boolean {
    const room = this.rooms.get(code);
    if (!room || room.players.size < 2) {
      return false;
    }

    room.gameStarted = true;
    room.word = this.getRandomWord();

    // Randomly select one player as imposter
    const playerIds = Array.from(room.players.keys());
    const imposterIndex = Math.floor(Math.random() * playerIds.length);
    const imposterId = playerIds[imposterIndex];

    room.players.forEach((player, id) => {
      player.isImposter = id === imposterId;
    });

    return true;
  }

  restartGame(code: string): boolean {
    const room = this.rooms.get(code);
    if (!room) {
      return false;
    }

    // Cancel any existing deletion timer
    if (room.deleteTimer) {
      clearTimeout(room.deleteTimer);
      room.deleteTimer = undefined;
    }

    room.gameStarted = false;
    room.word = null;

    room.players.forEach(player => {
      player.isImposter = false;
    });

    return true;
  }

  scheduleRoomDeletion(code: string): void {
    const room = this.rooms.get(code);
    if (!room) return;

    if (room.deleteTimer) {
      clearTimeout(room.deleteTimer);
    }

    room.deleteTimer = setTimeout(() => {
      this.deleteRoom(code);
    }, this.ROOM_TIMEOUT);
  }

  deleteRoom(code: string): void {
    const room = this.rooms.get(code);
    if (!room) return;

    if (room.deleteTimer) {
      clearTimeout(room.deleteTimer);
    }

    // Notify all players that room is closing
    room.players.forEach(player => {
      if (player.ws.readyState === WebSocket.OPEN) {
        player.ws.send(JSON.stringify({
          type: MessageType.ERROR,
          payload: { message: 'Room has been closed' }
        }));
        player.ws.close();
      }
    });

    this.rooms.delete(code);
  }

  getRoom(code: string): Room | undefined {
    return this.rooms.get(code);
  }

  broadcastToRoom(code: string, message: any, excludeId?: string): void {
    const room = this.rooms.get(code);
    if (!room) return;

    room.players.forEach((player, id) => {
      if (id !== excludeId && player.ws.readyState === WebSocket.OPEN) {
        player.ws.send(JSON.stringify(message));
      }
    });
  }

  sendToPlayer(code: string, playerId: string, message: any): void {
    const room = this.rooms.get(code);
    if (!room) return;

    const player = room.players.get(playerId);
    if (player && player.ws.readyState === WebSocket.OPEN) {
      player.ws.send(JSON.stringify(message));
    }
  }

  getRoomState(room: Room, forPlayerId: string) {
    const players = Array.from(room.players.values()).map(p => ({
      id: p.id,
      name: p.name,
      isImposter: p.id === forPlayerId ? p.isImposter : undefined
    }));

    return {
      code: room.code,
      hostId: room.hostId,
      players,
      word: room.gameStarted && !room.players.get(forPlayerId)?.isImposter ? room.word : null,
      gameStarted: room.gameStarted,
      isImposter: room.players.get(forPlayerId)?.isImposter || false
    };
  }
}
