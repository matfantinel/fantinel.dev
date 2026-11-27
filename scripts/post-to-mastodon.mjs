// Cross-posts new site items to Mastodon. See plans/mastodon-crossposting.md.
// Usage: npm run mastodon [-- --dry | --yes]
//   --dry  only print what would be posted
//   --yes  post without asking (used by CI)
import { createInterface } from 'node:readline/promises';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const { MASTODON_INSTANCE, MASTODON_TOKEN, START_DATE, SITE_URL = 'https://fantinel.dev', MAX_POSTS = '5' } = process.env;
const dry = process.argv.includes('--dry');
const yes = process.argv.includes('--yes');
const startDate = new Date(START_DATE);

const REVIEW_EMOJI = { 'Movie': '🎬', 'TV Show': '📺', 'Game': '🎮', 'Album': '💿', 'Book': '📚' };
const ALT_LIMIT = 1500; // Mastodon's alt text limit
const POSTED_FILE = new URL('../data/mastodon-posted.json', import.meta.url);

function render(item) {
  switch (item.type) {
    case 'blog': return `New blog post: ${item.title}\n\n${item.text}\n\n${item.url}`;
    case 'cool-link': return `Cool Link: ${item.title}${item.author ? `, by ${item.author}` : ''}\n\n${item.text}\n\n${item.url}`.replace(/\n{3,}/g, '\n\n');
    case 'photography': return `📷 ${item.title}\n\n${item.text}\n\n${item.url}`.replace(/\n{3,}/g, '\n\n');
    case 'quick-review': return `${REVIEW_EMOJI[item.reviewType] ?? '⭐'} ${item.title}: ${item.rating}\n\n${item.text}\n\n${item.url}`.replace(/\n{3,}/g, '\n\n');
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

  const posted = existsSync(POSTED_FILE) ? JSON.parse(readFileSync(POSTED_FILE, 'utf8')) : [];
  const pending = items.filter(item => !posted.includes(item.guid));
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
    const result = await api('/api/v1/statuses', { method: 'POST', body, headers: { 'Idempotency-Key': item.guid } });
    console.log(`Posted: ${result.url}`);
    // Saved after every post so a run that fails partway doesn't repost what already went out
    posted.push(item.guid);
    writeFileSync(POSTED_FILE, JSON.stringify(posted, null, 2) + '\n');
  }
  rl?.close();
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
