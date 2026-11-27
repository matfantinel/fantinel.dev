import { getAllPosts } from "@data/everything";
import type { BlogPost } from "@schemas/blog";
import type { CoolLink } from "@schemas/cool-link";
import type { Photography } from "@schemas/photography";
import { PostType } from "@schemas/post-types";
import type { QuickReview } from "@schemas/quick-review";
import { handleCmsOptimizedMediaPath } from "@utils/functions";
import { siteMeta } from "@utils/rss";
import striptags from 'striptags';

// Structured feed for scripts/post-to-mastodon.mjs. Not linked anywhere.

const toAbsoluteUrl = (path: string) => encodeURI(`${siteMeta.baseUrl}${path}`);

const toAbsoluteImage = (src: string) => {
  const optimized = handleCmsOptimizedMediaPath(src);
  return optimized.startsWith('http') ? optimized : toAbsoluteUrl(optimized);
};

const toPlainText = (html: string = '') => striptags(html.replace(/<\/(p|li|h\d|blockquote)>/g, '\n\n'))
  .replace(/&#(\d+);/g, (_m, code) => String.fromCharCode(Number(code)))
  .replace(/&#x([0-9a-f]+);/gi, (_m, code) => String.fromCharCode(parseInt(code, 16)))
  .replaceAll('&quot;', '"').replaceAll('&apos;', "'").replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&nbsp;', ' ')
  .replaceAll('&amp;', '&')
  .replace(/\n{3,}/g, '\n\n')
  .trim();

export async function GET() {
  const posts = await getAllPosts();

  const items = posts.map(({ type, data }) => {
    if (type === PostType.BLOG_POST) {
      const post = data as BlogPost;
      return { guid: `blog:${post.slug}`, type, date: post.date, title: post.title, text: post.excerpt, url: toAbsoluteUrl(`/blog/${post.slug}`), images: [] };
    }
    if (type === PostType.COOL_LINK) {
      const link = data as CoolLink;
      return { guid: `cool-link:${link.slug}`, type, date: link.savedOn, title: link.title ?? link.url, author: link.author, text: toPlainText(link.content ?? ''), url: link.url, images: [] };
    }
    if (type === PostType.PHOTOGRAPHY) {
      const photo = data as Photography;
      const images = [
        ...(photo.image ? [{ src: photo.image, alt: photo.imageAlt ?? '' }] : []),
        ...(photo.additionalImages ?? []),
      ].slice(0, 4).map(img => ({ url: toAbsoluteImage(img.src), alt: img.alt ?? '' }));
      return { guid: `photography:${photo.slug}`, type, date: photo.publishedDate, title: photo.title, text: toPlainText(photo.content ?? ''), url: toAbsoluteUrl(photo.url!), images };
    }
    const review = data as QuickReview;
    const text = toPlainText(review.content ?? '');
    return {
      guid: `quick-review:${review.slug}`, type, date: review.date, title: review.title, text,
      url: toAbsoluteUrl(`/quick-reviews/${review.slug}`),
      reviewType: review.type, rating: review.rating,
      // Fallback for when the script can't capture the review card
      images: review.image ? [{ url: toAbsoluteImage(review.image), alt: `Cover of ${review.title}` }] : [],
    };
  });

  return new Response(JSON.stringify(items), {
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'max-age=0, s-maxage=300' },
  });
}
