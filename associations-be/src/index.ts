import { WebSocketServer, WebSocket } from "ws";
import express from "express";
import cors from "cors";
import { createServer } from "http";
import { RoomManager } from "./roomManager";
import { MessageType, ClientMessage } from "./types";

const PORT = process.env.PORT || 8080;
const app = express();

// Enable CORS for all routes
app.use(
	cors({
		origin: "*",
		credentials: true,
	})
);

app.get("/", (req, res) => {
	res.send("WebSocket server is running");
});

const server = createServer(app);
const wss = new WebSocketServer({
	server,
	verifyClient: () => {
		// Allow all origins for WebSocket connections
		return true;
	},
});

const roomManager = new RoomManager();

// Store player to room mapping
const playerRooms = new Map<WebSocket, { playerId: string; roomCode: string }>();

function generatePlayerId(): string {
	return Math.random().toString(36).substring(2, 15);
}

wss.on("connection", (ws: WebSocket) => {
	console.log("New client connected");

	ws.on("message", (data: Buffer) => {
		try {
			const message: ClientMessage = JSON.parse(data.toString());
			handleMessage(ws, message);
		} catch (error) {
			console.error("Error parsing message:", error);
			ws.send(
				JSON.stringify({
					type: MessageType.ERROR,
					payload: { message: "Invalid message format" },
				})
			);
		}
	});

	ws.on("close", () => {
		console.log("Client disconnected");
		const playerInfo = playerRooms.get(ws);
		if (playerInfo) {
			handleLeaveRoom(ws, playerInfo.roomCode, playerInfo.playerId);
		}
	});

	ws.on("error", (error) => {
		console.error("WebSocket error:", error);
	});
});

function handleMessage(ws: WebSocket, message: ClientMessage) {
	const { type, payload } = message;

	switch (type) {
		case MessageType.CREATE_ROOM:
			handleCreateRoom(ws, payload);
			break;
		case MessageType.JOIN_ROOM:
			handleJoinRoom(ws, payload);
			break;
		case MessageType.START_GAME:
			handleStartGame(ws, payload);
			break;
		case MessageType.RESTART_GAME:
			handleRestartGame(ws, payload);
			break;
		case MessageType.LEAVE_ROOM:
			const playerInfo = playerRooms.get(ws);
			if (playerInfo) {
				handleLeaveRoom(ws, playerInfo.roomCode, playerInfo.playerId);
			}
			break;
		default:
			ws.send(
				JSON.stringify({
					type: MessageType.ERROR,
					payload: { message: "Unknown message type" },
				})
			);
	}
}

function handleCreateRoom(ws: WebSocket, payload: any) {
	const { playerName } = payload;
	if (!playerName) {
		ws.send(
			JSON.stringify({
				type: MessageType.ERROR,
				payload: { message: "Player name is required" },
			})
		);
		return;
	}

	const playerId = generatePlayerId();
	const room = roomManager.createRoom(playerId, playerName, ws);

	playerRooms.set(ws, { playerId, roomCode: room.code });

	ws.send(
		JSON.stringify({
			type: MessageType.ROOM_CREATED,
			payload: {
				roomCode: room.code,
				playerId,
				hostId: room.hostId,
			},
		})
	);

	ws.send(
		JSON.stringify({
			type: MessageType.ROOM_STATE,
			payload: roomManager.getRoomState(room, playerId),
		})
	);
}

function handleJoinRoom(ws: WebSocket, payload: any) {
	const { roomCode, playerName } = payload;
	if (!roomCode || !playerName) {
		ws.send(
			JSON.stringify({
				type: MessageType.ERROR,
				payload: { message: "Room code and player name are required" },
			})
		);
		return;
	}

	const playerId = generatePlayerId();
	const room = roomManager.joinRoom(roomCode.toUpperCase(), playerId, playerName, ws);

	if (!room) {
		ws.send(
			JSON.stringify({
				type: MessageType.ERROR,
				payload: { message: "Room not found or game already started" },
			})
		);
		return;
	}

	playerRooms.set(ws, { playerId, roomCode: room.code });

	// Notify the joining player
	ws.send(
		JSON.stringify({
			type: MessageType.ROOM_STATE,
			payload: roomManager.getRoomState(room, playerId),
		})
	);

	// Notify other players
	roomManager.broadcastToRoom(
		room.code,
		{
			type: MessageType.PLAYER_JOINED,
			payload: {
				playerId,
				playerName,
				players: Array.from(room.players.values()).map((p) => ({
					id: p.id,
					name: p.name,
				})),
			},
		},
		playerId
	);
}

function handleStartGame(ws: WebSocket, payload: any) {
	const playerInfo = playerRooms.get(ws);
	if (!playerInfo) {
		ws.send(
			JSON.stringify({
				type: MessageType.ERROR,
				payload: { message: "You are not in a room" },
			})
		);
		return;
	}

	const room = roomManager.getRoom(playerInfo.roomCode);
	if (!room) {
		ws.send(
			JSON.stringify({
				type: MessageType.ERROR,
				payload: { message: "Room not found" },
			})
		);
		return;
	}

	if (room.hostId !== playerInfo.playerId) {
		ws.send(
			JSON.stringify({
				type: MessageType.ERROR,
				payload: { message: "Only the host can start the game" },
			})
		);
		return;
	}

	if (!roomManager.startGame(playerInfo.roomCode)) {
		ws.send(
			JSON.stringify({
				type: MessageType.ERROR,
				payload: { message: "Cannot start game. Need at least 2 players." },
			})
		);
		return;
	}

	// Send game started message with individual role to each player
	room.players.forEach((player, id) => {
		roomManager.sendToPlayer(room.code, id, {
			type: MessageType.GAME_STARTED,
			payload: roomManager.getRoomState(room, id),
		});
	});

	// Schedule room deletion after game starts
	roomManager.scheduleRoomDeletion(room.code);
}

function handleRestartGame(ws: WebSocket, payload: any) {
	const playerInfo = playerRooms.get(ws);
	if (!playerInfo) {
		ws.send(
			JSON.stringify({
				type: MessageType.ERROR,
				payload: { message: "You are not in a room" },
			})
		);
		return;
	}

	const room = roomManager.getRoom(playerInfo.roomCode);
	if (!room) {
		ws.send(
			JSON.stringify({
				type: MessageType.ERROR,
				payload: { message: "Room not found" },
			})
		);
		return;
	}

	if (room.hostId !== playerInfo.playerId) {
		ws.send(
			JSON.stringify({
				type: MessageType.ERROR,
				payload: { message: "Only the host can restart the game" },
			})
		);
		return;
	}

	if (!roomManager.restartGame(playerInfo.roomCode)) {
		ws.send(
			JSON.stringify({
				type: MessageType.ERROR,
				payload: { message: "Cannot restart game" },
			})
		);
		return;
	}

	// Notify all players about the restart
	room.players.forEach((player, id) => {
		roomManager.sendToPlayer(room.code, id, {
			type: MessageType.ROOM_STATE,
			payload: roomManager.getRoomState(room, id),
		});
	});
}

function handleLeaveRoom(ws: WebSocket, roomCode: string, playerId: string) {
	const room = roomManager.getRoom(roomCode);
	if (!room) return;

	const player = room.players.get(playerId);
	const playerName = player?.name;

	roomManager.leaveRoom(roomCode, playerId);
	playerRooms.delete(ws);

	// Notify remaining players
	roomManager.broadcastToRoom(roomCode, {
		type: MessageType.PLAYER_LEFT,
		payload: {
			playerId,
			playerName,
			players:
				room.players.size > 0
					? Array.from(room.players.values()).map((p) => ({
							id: p.id,
							name: p.name,
					  }))
					: [],
		},
	});
}

server.listen(PORT, () => {
	console.log(`WebSocket server is running on port ${PORT}`);
});

