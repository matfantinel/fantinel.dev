// Cross-posts new site items to Mastodon. See plans/mastodon-crossposting.md.
// Usage: npm run mastodon [-- --dry | --yes]
//   --dry  only print what would be posted
//   --yes  post without asking (used by CI)
import { createInterface } from 'node:readline/promises';

const { MASTODON_INSTANCE, MASTODON_TOKEN, START_DATE, SITE_URL = 'https://fantinel.dev', MAX_POSTS = '5' } = process.env;
const dry = process.argv.includes('--dry');
const yes = process.argv.includes('--yes');
const startDate = new Date(START_DATE);

const REVIEW_EMOJI = { 'Movie': '🎬', 'TV Show': '📺', 'Game': '🎮', 'Album': '💿', 'Book': '📚' };
const ALT_LIMIT = 1500; // Mastodon's alt text limit

function render(item) {
  switch (item.type) {
    case 'blog': return `📝 ${item.title}\n\n${item.text}\n\n${item.url}`;
    case 'cool-link': return `🔗 ${item.title}\n\n${item.text}\n\n${item.url}`.replace(/\n{3,}/g, '\n\n');
    case 'photography': return `📷 ${item.title}\n\n${item.text}\n\n${item.url}`.replace(/\n{3,}/g, '\n\n');
    case 'quick-review': return `${REVIEW_EMOJI[item.reviewType] ?? '⭐'} ${item.title}: ${item.rating}\n\n${item.url}`;
    default: throw new Error(`Unknown type ${item.type}`);
  }
}

async function api(path, init = {}) {
  const res = await fetch(`${MASTODON_INSTANCE}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${MASTODON_TOKEN}`, ...init.headers },
  });
  if (!res.ok) throw new Error(`${init.method ?? 'GET'} ${path}: ${res.status} ${await res.text()}`);
  return res.json();
}

// The account's own posts are the record of what was already cross-posted
async function getPostedText() {
  const me = await api('/api/v1/accounts/verify_credentials');
  let text = '';
  let maxId = '';
  while (true) {
    const page = await api(`/api/v1/accounts/${me.id}/statuses?limit=40&exclude_reblogs=true${maxId}`);
    if (!page.length) break;
    text += page.map(s => s.content + (s.card?.url ?? '')).join('\n');
    const last = page[page.length - 1];
    if (new Date(last.created_at) < startDate) break;
    maxId = `&max_id=${last.id}`;
  }
  return text;
}

const escapeHtml = (s) => s.replaceAll('&', '&amp;');
const alreadyPosted = (postedText, url) => postedText.includes(url) || postedText.includes(escapeHtml(url));

async function uploadImage({ url, alt }) {
  const img = await fetch(url);
  if (!img.ok) throw new Error(`Fetching ${url}: ${img.status}`);
  const form = new FormData();
  form.append('file', new Blob([await img.arrayBuffer()], { type: img.headers.get('content-type') ?? 'image/jpeg' }), url.split('/').pop());
  form.append('description', alt.slice(0, ALT_LIMIT));
  let media = await api('/api/v2/media', { method: 'POST', body: form });
  // 202: still processing, url is null until it's done
  for (let i = 0; !media.url && i < 30; i++) {
    await new Promise(r => setTimeout(r, 2000));
    media = await api(`/api/v1/media/${media.id}`);
  }
  if (!media.url) throw new Error(`Media ${media.id} never finished processing`);
  return media.id;
}

async function main() {
  if (!MASTODON_INSTANCE || !START_DATE || (!dry && !MASTODON_TOKEN)) throw new Error('Missing MASTODON_INSTANCE, START_DATE or MASTODON_TOKEN');
  if (Number.isNaN(startDate.getTime())) throw new Error(`Invalid START_DATE: ${START_DATE}`);

  const res = await fetch(`${SITE_URL}/social.json`);
  if (!res.ok) throw new Error(`Fetching social.json: ${res.status}`);
  const items = (await res.json())
    .filter(item => new Date(item.date) >= startDate)
    .sort((a, b) => new Date(a.date) - new Date(b.date));

  const postedText = MASTODON_TOKEN ? await getPostedText() : '';
  const pending = items.filter(item => !alreadyPosted(postedText, item.url));
  const batch = pending.slice(0, Number(MAX_POSTS));
  console.log(`${pending.length} item(s) not posted yet, handling ${batch.length}.`);

  const rl = !dry && !yes ? createInterface({ input: process.stdin, output: process.stdout }) : null;
  for (const item of batch) {
    const status = render(item);
    console.log(`\n--- ${item.guid} ---\n${status}${item.images.map(i => `\n[image] ${i.url}`).join('')}`);
    if (dry) continue;
    if (rl && (await rl.question('Post this? (y/N) ')).trim().toLowerCase() !== 'y') continue;

    const mediaIds = [];
    for (const image of item.images) mediaIds.push(await uploadImage(image));
    const body = new URLSearchParams({ status, visibility: 'public' });
    mediaIds.forEach(id => body.append('media_ids[]', id));
    const posted = await api('/api/v1/statuses', { method: 'POST', body, headers: { 'Idempotency-Key': item.guid } });
    console.log(`Posted: ${posted.url}`);
  }
  rl?.close();
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
