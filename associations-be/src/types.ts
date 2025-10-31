import { WebSocket } from 'ws';

export interface Player {
  id: string;
  name: string;
  ws: WebSocket;
  isImposter: boolean;
}

export interface Room {
  code: string;
  hostId: string;
  players: Map<string, Player>;
  word: string | null;
  gameStarted: boolean;
  createdAt: number;
  deleteTimer?: NodeJS.Timeout;
}

export enum MessageType {
  CREATE_ROOM = 'CREATE_ROOM',
  JOIN_ROOM = 'JOIN_ROOM',
  START_GAME = 'START_GAME',
  RESTART_GAME = 'RESTART_GAME',
  LEAVE_ROOM = 'LEAVE_ROOM',
  PLAYER_JOINED = 'PLAYER_JOINED',
  PLAYER_LEFT = 'PLAYER_LEFT',
  GAME_STARTED = 'GAME_STARTED',
  ROOM_CREATED = 'ROOM_CREATED',
  ERROR = 'ERROR',
  ROOM_STATE = 'ROOM_STATE'
}

export interface ClientMessage {
  type: MessageType;
  payload?: any;
}

export interface ServerMessage {
  type: MessageType;
  payload?: any;
}
