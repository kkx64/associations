<script lang="ts">
	import { onMount } from "svelte";
	import { gameStore, isHost } from "$lib/gameStore";

	let playerName = $state("");
	let roomCodeInput = $state("");
	let showJoinRoom = $state(false);

	onMount(() => {
		gameStore.connect();
	});

	function handleCreateRoom() {
		if (playerName.trim()) {
			gameStore.createRoom(playerName.trim());
		}
	}

	function handleJoinRoom() {
		if (playerName.trim() && roomCodeInput.trim()) {
			gameStore.joinRoom(roomCodeInput.trim().toUpperCase(), playerName.trim());
		}
	}

	function handleStartGame() {
		gameStore.startGame();
	}

	function handleRestartGame() {
		gameStore.restartGame();
	}

	function handleLeaveRoom() {
		gameStore.leaveRoom();
		playerName = "";
		roomCodeInput = "";
		showJoinRoom = false;
	}

	function copyRoomCode() {
		if ($gameStore.roomCode) {
			navigator.clipboard.writeText($gameStore.roomCode);
		}
	}
</script>

<div class="min-h-screen flex items-center justify-center p-4">
	<div class="w-full max-w-2xl">
		<!-- Error Message -->
		{#if $gameStore.error}
			<div class="mb-4 bg-red-500 text-white px-6 py-4 rounded-lg shadow-lg flex items-center justify-between">
				<span>{$gameStore.error}</span>
				<button onclick={() => gameStore.clearError()} class="ml-4 text-white hover:text-red-200 transition-colors">
					<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
						<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
					</svg>
				</button>
			</div>
		{/if}

		<!-- Connection Status -->
		{#if !$gameStore.connected}
			<div class="bg-white rounded-2xl shadow-2xl p-8 text-center">
				<div class="animate-pulse">
					<div class="w-16 h-16 bg-blue-500 rounded-full mx-auto mb-4"></div>
					<h2 class="text-2xl font-bold text-gray-800 mb-2">Connecting to server...</h2>
					<p class="text-gray-600">Please wait</p>
				</div>
			</div>
		{:else if !$gameStore.roomCode}
			<!-- Home Screen -->
			<div class="bg-white rounded-2xl shadow-2xl p-8">
				<h1 class="text-4xl font-bold text-center text-gray-800 mb-8">🎭 Associations Game</h1>

				<div class="space-y-4 mb-8">
					<input
						type="text"
						bind:value={playerName}
						placeholder="Enter your name"
						class="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none text-lg"
						maxlength="20"
					/>
				</div>

				{#if !showJoinRoom}
					<div class="space-y-3">
						<button
							onclick={handleCreateRoom}
							disabled={!playerName.trim()}
							class="w-full bg-gradient-to-r from-purple-600 to-blue-600 text-white py-4 rounded-lg font-semibold text-lg hover:from-purple-700 hover:to-blue-700 transition-all transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none shadow-lg"
						>
							Create New Room
						</button>

						<button
							onclick={() => (showJoinRoom = true)}
							class="w-full bg-gray-200 text-gray-800 py-4 rounded-lg font-semibold text-lg hover:bg-gray-300 transition-all"
						>
							Join Existing Room
						</button>
					</div>
				{:else}
					<div class="space-y-3">
						<input
							type="text"
							bind:value={roomCodeInput}
							placeholder="Enter room code"
							class="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none text-lg uppercase"
							maxlength="6"
						/>

						<button
							onclick={handleJoinRoom}
							disabled={!playerName.trim() || !roomCodeInput.trim()}
							class="w-full bg-gradient-to-r from-green-600 to-teal-600 text-white py-4 rounded-lg font-semibold text-lg hover:from-green-700 hover:to-teal-700 transition-all transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none shadow-lg"
						>
							Join Room
						</button>

						<button
							onclick={() => (showJoinRoom = false)}
							class="w-full bg-gray-200 text-gray-800 py-3 rounded-lg font-semibold hover:bg-gray-300 transition-all"
						>
							Back
						</button>
					</div>
				{/if}
			</div>
		{:else}
			<!-- Game Room -->
			<div class="bg-white rounded-2xl shadow-2xl p-8">
				<!-- Room Header -->
				<div class="mb-6">
					<div class="flex items-center justify-between mb-4">
						<h2 class="text-3xl font-bold text-gray-800">Room</h2>
						<button
							onclick={handleLeaveRoom}
							class="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors"
						>
							Leave Room
						</button>
					</div>

					<div class="flex items-center gap-3 bg-gradient-to-r from-purple-100 to-blue-100 p-4 rounded-lg">
						<div class="flex-1">
							<p class="text-sm text-gray-600 mb-1">Room Code</p>
							<p class="text-3xl font-bold text-gray-800 tracking-wider">{$gameStore.roomCode}</p>
						</div>
						<button
							onclick={copyRoomCode}
							class="px-4 py-2 bg-white text-gray-800 rounded-lg hover:bg-gray-100 transition-colors shadow-md"
							title="Copy room code"
						>
							📋 Copy
						</button>
					</div>
				</div>

				<!-- Players List -->
				<div class="mb-6">
					<h3 class="text-xl font-semibold text-gray-800 mb-3">
						Players ({$gameStore.players.length})
					</h3>
					<div class="space-y-2">
						{#each $gameStore.players as player}
							<div class="flex items-center gap-3 bg-gray-50 p-3 rounded-lg">
								<div
									class="w-10 h-10 bg-gradient-to-br from-purple-500 to-blue-500 rounded-full flex items-center justify-center text-white font-bold"
								>
									{player.name.charAt(0).toUpperCase()}
								</div>
								<div class="flex-1">
									<p class="font-semibold text-gray-800">
										{player.name}
										{#if player.id === $gameStore.hostId}
											<span class="text-xs bg-yellow-400 text-yellow-900 px-2 py-1 rounded-full ml-2"> 👑 Host </span>
										{/if}
										{#if player.id === $gameStore.playerId}
											<span class="text-xs bg-green-400 text-green-900 px-2 py-1 rounded-full ml-2"> You </span>
										{/if}
									</p>
								</div>
							</div>
						{/each}
					</div>
				</div>

				<!-- Game Status -->
				{#if !$gameStore.gameStarted}
					<div class="bg-blue-50 border-2 border-blue-200 rounded-lg p-6 mb-4">
						<p class="text-center text-gray-700 mb-4">
							{#if $isHost}
								Waiting for players to join. You can start the game when ready!
							{:else}
								Waiting for the host to start the game...
							{/if}
						</p>

						{#if $isHost}
							<button
								onclick={handleStartGame}
								disabled={$gameStore.players.length < 2}
								class="w-full bg-gradient-to-r from-green-600 to-teal-600 text-white py-4 rounded-lg font-bold text-lg hover:from-green-700 hover:to-teal-700 transition-all transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none shadow-lg"
							>
								{#if $gameStore.players.length < 2}
									Need at least 2 players
								{:else}
									Start Game
								{/if}
							</button>
						{/if}
					</div>
				{:else}
					<!-- Game Started -->
					<div class="space-y-4">
						<div class="bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-lg p-8 text-center shadow-xl">
							<h3 class="text-2xl font-bold mb-4">Your Role</h3>

							{#if $gameStore.isImposter}
								<div class="bg-red-500 rounded-lg p-6">
									<p class="text-5xl mb-2">🎭</p>
									<p class="text-3xl font-bold">You are the IMPOSTER!</p>
									<p class="mt-3 text-lg opacity-90">
										Everyone else has a word. Try to blend in without knowing what it is!
									</p>
								</div>
							{:else}
								<div class="bg-green-500 rounded-lg p-6">
									<p class="text-5xl mb-2">✨</p>
									<p class="text-3xl font-bold mb-3">Your Word:</p>
									<p class="text-5xl font-black uppercase tracking-wider">
										{$gameStore.word}
									</p>
									<p class="mt-3 text-lg opacity-90">One player is the imposter. Can you find them?</p>
								</div>
							{/if}
						</div>

						{#if $isHost}
							<button
								onclick={handleRestartGame}
								class="w-full bg-gradient-to-r from-orange-600 to-red-600 text-white py-4 rounded-lg font-bold text-lg hover:from-orange-700 hover:to-red-700 transition-all transform hover:scale-105 shadow-lg"
							>
								Restart Game
							</button>
						{/if}
					</div>
				{/if}
			</div>
		{/if}

		<!-- Footer -->
		<div class="text-center mt-6 text-white text-sm opacity-75">
			<p>Share the room code with friends to play together!</p>
		</div>
	</div>
</div>
