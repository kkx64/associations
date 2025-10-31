<script lang="ts">
	import favicon from '$lib/assets/favicon.svg';
	import '../app.css';

	let { children } = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<title>Associations Game</title>
</svelte:head>

<div class="min-h-screen bg-gradient-to-br from-purple-600 via-blue-600 to-indigo-700">
	{@render children()}
</div>
