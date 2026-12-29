import type { marked } from 'marked';

export const SparklesHighlightTokenizerExtension: marked.TokenizerAndRendererExtension = {
  name: 'sparklesHighlight',
  // 'inline' looks for matches within a paragraph or other blocks
  level: 'inline',
  start(src: string) {
    // Marks the start of a match
    return src.indexOf('@@');
  },
  tokenizer(src: string) {
    // Will match anything between @@ and @@. e.g. @@sparkle@@
    const rule = /^\@\@(.*?)\@\@/;
    const match = rule.exec(src);
    if (match) {
      return {
        type: 'sparklesHighlight',
        raw: match[0],
        text: match[1],
        color: 'secondary'
      };
    }
  },
  renderer(token) {
    // This is the HTML that will be generated for the token
    // ⚠️ Only applies to the generated RSS file
    return `<span>${token.text}</span>`;
  }
};

export const MarkerHighlightTokenizerExtension: marked.TokenizerAndRendererExtension = {
  name: 'markerHighlight',
  level: 'inline',
  start(src: string) {
    return src.indexOf('==');
  },
  tokenizer(src: string) {
    // Will match anything between == and == e.g. ==highlight==
    const rule = /^\=\=(.*?)\=\=/;
    const match = rule.exec(src);
    if (match) {
      return {
        type: 'markerHighlight',
        raw: match[0],
        text: match[1]
      };
    }
  },
  renderer(token) {
    // This is the HTML that will be generated for the token
    // ⚠️ Only applies to the generated RSS file
    return `<span>${token.text}</span>`;
  }
};
export const ImageCarouselTokenizerExtension: marked.TokenizerAndRendererExtension = {
  name: 'imageCarousel',
  level: 'block',
  tokenizer(src: string) {
    // A single line holding 2+ images glued together, e.g. ![a](a.jpg)![b](b.jpg)
    // Images separated by any line break are left alone
    const match = /^!\[[^\n]*(?:\n|$)/.exec(src);
    if (!match) return;

    // Let marked parse the line, so alt texts/captions with brackets or parentheses still work
    const tokens = this.lexer.inlineTokens(match[0].trim());
    if (tokens.length < 2 || tokens.some((token) => token.type !== 'image')) return;

    return {
      type: 'imageCarousel',
      raw: match[0],
      count: tokens.length,
      tokens
    };
  },
  renderer(token) {
    // ⚠️ Only applies to the generated RSS file
    return `<p>${this.parser.parseInline(token.tokens ?? [])}</p>`;
  }
};
