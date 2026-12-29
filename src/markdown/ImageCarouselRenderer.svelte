<script lang="ts">
	import ArrowLink from '@components/atoms/ArrowLink';
	import type { Snippet } from 'svelte';

	let { count, children }: { count: number; children?: Snippet } = $props();

	$effect(() => {
		// @ts-ignore
		import('carousel-pilot');
	});
</script>

<carousel-pilot class="md-image-carousel" centered>
	<div class="md-image-carousel__track" data-carousel-track>
		{@render children?.()}
	</div>

	<div class="md-image-carousel__nav">
		<ArrowLink class="md-image-carousel__nav-button" data-carousel-prev arrowPosition="left">Previous</ArrowLink>
		<div class="md-image-carousel__dots">
			{#each { length: count } as _}
				<div class="md-image-carousel__dot" data-carousel-indicator></div>
			{/each}
		</div>
		<ArrowLink class="md-image-carousel__nav-button" data-carousel-next>Next</ArrowLink>
	</div>

	<noscript>
		<!-- Without JS, hide the buttons and show the scrollbar so the images can still be scrolled -->
		<style>
			.md-image-carousel__nav {
				display: none !important;
			}
			.md-image-carousel__track {
				scrollbar-width: auto !important;
			}
		</style>
	</noscript>
</carousel-pilot>

<style lang="scss">
	.md-image-carousel {
		display: flex;
		flex-direction: column;
		gap: var(--spacing-md);

		&__track {
			display: flex;
			align-items: center;
			gap: var(--spacing-md);
			overflow-x: auto;
			scroll-snap-type: x mandatory;
			overscroll-behavior-x: contain;
			// Room for the images' box-shadow, which overflow would otherwise clip
			padding-block: var(--spacing-sm);
			scrollbar-width: none;

			// Dynamic start/end fades to show the track scrolls horizontally (same as the Header nav)
			// From https://css-tricks.com/modern-scroll-shadows-using-scroll-driven-animations/
			@property --left-fade {
				syntax: '<length>';
				inherits: false;
				initial-value: 0;
			}

			@property --right-fade {
				syntax: '<length>';
				inherits: false;
				initial-value: 0;
			}

			@keyframes scrollfade {
				0% {
					--left-fade: 0px;
					--right-fade: var(--spacing-lg);
				}
				10% {
					--left-fade: var(--spacing-lg);
				}
				90% {
					--left-fade: var(--spacing-lg);
					--right-fade: var(--spacing-lg);
				}
				100% {
					--left-fade: var(--spacing-lg);
					--right-fade: 0px;
				}
			}

			mask: linear-gradient(to right, transparent, #000 var(--left-fade) calc(100% - var(--right-fade)), transparent);
			animation: scrollfade;
			animation-timeline: --scrollfade;
			scroll-timeline: --scrollfade x;

			// Each slide (figure or img) takes most of the width, so the next one peeks in.
			// carousel-pilot's injected spacers must not become snap points
			> :global(:not([data-carousel-spacer])) {
				flex: 0 0 85%;
				scroll-snap-align: center;
			}

			> :global([data-carousel-spacer]) {
				flex-basis: 100px !important;
			}
		}

		&__nav {
			display: flex;
			justify-content: center;
			align-items: center;
			gap: var(--spacing-md);
		}

		&__dots {
			display: flex;
			gap: var(--spacing-xs);
		}

		&__dot {
			width: 6px;
			height: 6px;
			border-radius: 50%;
			background-color: var(--t--accent);
			opacity: 0.3;
			transition: opacity 0.2s ease;

			&:global(.active) {
				opacity: 1;
			}
		}

		:global(.md-image-carousel__nav-button:disabled) {
			opacity: 0;
		}
	}
</style>
