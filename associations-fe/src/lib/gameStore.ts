import { writable, derived } from "svelte/store";
import type { ServerMessage, ClientMessage, RoomState, Player } from "./types";
import { MessageType } from "./types";
import { env } from "$env/dynamic/public";

const WS_URL = import.meta.env.VITE_WS_URL || "ws://localhost:8080";

interface GameStore {
	connected: boolean;
	roomCode: string | null;
	playerId: string | null;
	playerName: string | null;
	hostId: string | null;
	players: Player[];
	word: string | null;
	gameStarted: boolean;
	isImposter: boolean;
	error: string | null;
}

const initialState: GameStore = {
	connected: false,
	roomCode: null,
	playerId: null,
	playerName: null,
	hostId: null,
	players: [],
	word: null,
	gameStarted: false,
	isImposter: false,
	error: null,
};

function createGameStore() {
	const { subscribe, set, update } = writable<GameStore>(initialState);
	let ws: WebSocket | null = null;

	function connect() {
		if (ws && ws.readyState === WebSocket.OPEN) {
			return;
		}

		ws = new WebSocket(WS_URL);

		ws.onopen = () => {
			update((state) => ({ ...state, connected: true, error: null }));
			console.log("Connected to server");
		};

		ws.onclose = () => {
			update((state) => ({ ...state, connected: false }));
			console.log("Disconnected from server");
			// Attempt to reconnect after 3 seconds
			setTimeout(() => {
				if (ws?.readyState !== WebSocket.OPEN) {
					connect();
				}
			}, 3000);
		};

		ws.onerror = (error) => {
			console.error("WebSocket error:", error);
			update((state) => ({ ...state, error: "Connection error" }));
		};

		ws.onmessage = (event) => {
			try {
				const message: ServerMessage = JSON.parse(event.data);
				handleMessage(message);
			} catch (error) {
				console.error("Error parsing message:", error);
			}
		};
	}

	function handleMessage(message: ServerMessage) {
		console.log("Received message:", message);

		switch (message.type) {
			case MessageType.ROOM_CREATED:
				update((state) => ({
					...state,
					roomCode: message.payload.roomCode,
					playerId: message.payload.playerId,
					hostId: message.payload.hostId,
				}));
				break;

			case MessageType.ROOM_STATE:
				update((state) => ({
					...state,
					roomCode: message.payload.code,
					hostId: message.payload.hostId,
					players: message.payload.players,
					word: message.payload.word,
					gameStarted: message.payload.gameStarted,
					isImposter: message.payload.isImposter,
				}));
				break;

			case MessageType.PLAYER_JOINED:
				update((state) => ({
					...state,
					players: message.payload.players,
				}));
				break;

			case MessageType.PLAYER_LEFT:
				update((state) => ({
					...state,
					players: message.payload.players,
					gameStarted: false, // Reset game when player leaves
					word: null,
					isImposter: false,
				}));
				break;

			case MessageType.GAME_STARTED:
				update((state) => ({
					...state,
					gameStarted: message.payload.gameStarted,
					word: message.payload.word,
					isImposter: message.payload.isImposter,
					players: message.payload.players,
				}));
				break;

			case MessageType.ERROR:
				update((state) => ({
					...state,
					error: message.payload.message,
				}));
				break;
		}
	}

	function send(message: ClientMessage) {
		if (ws && ws.readyState === WebSocket.OPEN) {
			ws.send(JSON.stringify(message));
		} else {
			console.error("WebSocket is not connected");
			update((state) => ({ ...state, error: "Not connected to server" }));
		}
	}

	function createRoom(playerName: string) {
		update((state) => ({ ...state, playerName, error: null }));
		send({
			type: MessageType.CREATE_ROOM,
			payload: { playerName },
		});
	}

	function joinRoom(roomCode: string, playerName: string) {
		update((state) => ({ ...state, playerName, error: null }));
		send({
			type: MessageType.JOIN_ROOM,
			payload: { roomCode, playerName },
		});
	}

	function startGame() {
		send({
			type: MessageType.START_GAME,
		});
	}

	function restartGame() {
		send({
			type: MessageType.RESTART_GAME,
		});
	}

	function leaveRoom() {
		send({
			type: MessageType.LEAVE_ROOM,
		});
		update((state) => ({
			...initialState,
			connected: state.connected,
		}));
	}

	function clearError() {
		update((state) => ({ ...state, error: null }));
	}

	return {
		subscribe,
		connect,
		createRoom,
		joinRoom,
		startGame,
		restartGame,
		leaveRoom,
		clearError,
	};
}

export const gameStore = createGameStore();

export const isHost = derived(gameStore, ($store) => $store.playerId === $store.hostId);

