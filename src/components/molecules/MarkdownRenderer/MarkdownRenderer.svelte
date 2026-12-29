<script lang="ts">
	import {
		ImageCarouselTokenizerExtension,
		MarkerHighlightTokenizerExtension,
		SparklesHighlightTokenizerExtension
	} from '@utils/markdown';
	import { marked } from 'marked';
	import SvelteMarkdown from '@humanspeak/svelte-markdown';
	import HeadingRenderer from '@markdown/HeadingRenderer.svelte';
	import ImageRenderer from '@markdown/ImageRenderer.svelte';
	import ImageCarouselRenderer from '@markdown/ImageCarouselRenderer.svelte';
	import LinkRenderer from '@markdown/LinkRenderer.svelte';
	import QuoteCalloutRenderer from '@markdown/QuoteCalloutRenderer.svelte';
  import CodeBlockRenderer from '@markdown/CodeBlockRenderer.svelte';
	import MarkerHighlight from '@components/atoms/MarkerHighlight';
	import SparklingHighlight from '@components/atoms/SparklingHighlight';

  import type { BaseProps } from '@utils/types';

  export type MarkdownRendererProps = BaseProps & {
    content: string;
    isInline?: boolean;
    addAnchorToHeadings?: boolean;
  };

	let { 
		content, 
		isInline = false,
		addAnchorToHeadings = false
	} : MarkdownRendererProps = $props();

	marked.use({
		extensions: [
			SparklesHighlightTokenizerExtension,
			MarkerHighlightTokenizerExtension,
			ImageCarouselTokenizerExtension
		]
	});
	const options = marked.defaults;

	const renderers = {
		code: CodeBlockRenderer,
		sparklesHighlight: SparklingHighlight,
		markerHighlight: MarkerHighlight,
		image: ImageRenderer,
		imageCarousel: ImageCarouselRenderer,
		blockquote: QuoteCalloutRenderer,
		link: LinkRenderer,
		heading: HeadingRenderer
	} as any;
</script>

<SvelteMarkdown source={content} {renderers} {options} {isInline} {addAnchorToHeadings} />