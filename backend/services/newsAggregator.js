/**
 * Live women-safety news aggregation for GET /api/news.
 *
 * Sources (all fetched server-side; the browser never calls a news
 * API directly and no API key is shipped to the frontend):
 * - Google News RSS (keyless): several topic feeds for women-safety
 *   in India, en-IN edition.
 * - GNews (only when GNEWS_API_KEY is set in the backend env).
 *
 * Behaviour: per-source timeout (6s) so one dead source never blocks
 * the response; results deduped by normalised title, newest first;
 * 15-minute in-memory cache per category. `live` in the payload is
 * true only when at least one live source actually returned items —
 * the frontend falls back to its curated set (labelled as curated)
 * whenever live is false.
 */

const CACHE_TTL_MS = 15 * 60 * 1000;
const FETCH_TIMEOUT_MS = 6000;
const MAX_ITEMS = 30;

const RSS_FEEDS = {
  all: [
    'https://news.google.com/rss/search?q=women+safety+india&hl=en-IN&gl=IN&ceid=IN:en',
    'https://news.google.com/rss/search?q=crimes+against+women+india&hl=en-IN&gl=IN&ceid=IN:en'
  ],
  Government: [
    'https://news.google.com/rss/search?q=women+safety+government+india&hl=en-IN&gl=IN&ceid=IN:en',
    'https://news.google.com/rss/search?q=women+helpline+india&hl=en-IN&gl=IN&ceid=IN:en'
  ],
  Safety: [
    'https://news.google.com/rss/search?q=women+safety+india&hl=en-IN&gl=IN&ceid=IN:en',
    'https://news.google.com/rss/search?q=women+helpline+india&hl=en-IN&gl=IN&ceid=IN:en'
  ],
  Cyber: [
    'https://news.google.com/rss/search?q=cyber+crime+women+india&hl=en-IN&gl=IN&ceid=IN:en',
    'https://news.google.com/rss/search?q=online+safety+women+india&hl=en-IN&gl=IN&ceid=IN:en'
  ]
};

const cache = new Map(); // category -> { at, payload }

const decodeEntities = (s = '') =>
  s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&amp;/g, '&')
    .trim();

// Decode entities FIRST, then strip tags: Google News descriptions arrive
// entity-encoded (&lt;a href=...&gt;), so stripping before decoding leaves
// the decoded markup behind as visible text on the card (the 1 Dec bug).
const stripTags = (s = '') =>
  decodeEntities(decodeEntities(s).replace(/<[^>]*>/g, ' '))
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const pick = (block, tag) => {
  const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`));
  return m ? m[1] : '';
};

function parseRss(xml, fallbackSource) {
  const items = [];
  const blocks = xml.match(/<item>[\s\S]*?<\/item>/g) || [];
  for (const block of blocks) {
    let title = stripTags(pick(block, 'title'));
    const link = decodeEntities(pick(block, 'link'));
    const pubDate = decodeEntities(pick(block, 'pubDate'));
    const sourceName = stripTags(pick(block, 'source')) || fallbackSource;
    // Google News titles end with " - <Source>"; drop the suffix when
    // it matches the source element so cards don't repeat it.
    if (sourceName && title.endsWith(` - ${sourceName}`)) {
      title = title.slice(0, -(sourceName.length + 3)).trim();
    }
    if (!title || !link) continue;
    // Google News RSS descriptions are just "<title> <source>" repeated —
    // useless on the card. Keep a description only when it adds real text.
    let description = stripTags(pick(block, 'description'));
    if (
      !description ||
      description.toLowerCase().startsWith(title.toLowerCase().slice(0, 30)) ||
      description.toLowerCase() === (sourceName || '').toLowerCase()
    ) {
      description = '';
    }
    items.push({
      title,
      source: sourceName,
      publishedAt: pubDate ? new Date(pubDate).toISOString() : null,
      url: link,
      description: description.slice(0, 220)
    });
  }
  return items;
}

async function fetchText(url) {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    headers: { 'User-Agent': 'SafeHer-NewsBot/1.0 (+https://safeher.live)' }
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

async function fetchRssFeed(url) {
  const xml = await fetchText(url);
  return parseRss(xml, 'Google News');
}

async function fetchGNews(category) {
  const key = process.env.GNEWS_API_KEY;
  if (!key) return [];
  const q = category === 'all' ? '"women safety" india' : `"women ${category.toLowerCase()}" india`;
  const url = `https://gnews.io/api/v4/search?q=${encodeURIComponent(q)}&lang=en&country=in&max=10&apikey=${key}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  if (!res.ok) throw new Error(`GNews HTTP ${res.status}`);
  const data = await res.json();
  return (data.articles || []).map((a) => ({
    title: a.title,
    source: (a.source && a.source.name) || 'GNews',
    publishedAt: a.publishedAt || null,
    url: a.url,
    description: stripTags(a.description || '').slice(0, 220),
    urlToImage: a.image || null
  })).filter((a) => a.title && a.url);
}

const normaliseTitle = (t = '') => t.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();

async function getNews(category = 'all') {
  const cat = RSS_FEEDS[category] ? category : 'all';
  const hit = cache.get(cat);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.payload;

  const jobs = [
    ...RSS_FEEDS[cat].map((u) => ({ name: 'Google News RSS', run: () => fetchRssFeed(u) })),
    { name: 'GNews', run: () => fetchGNews(cat) }
  ];
  const settled = await Promise.allSettled(jobs.map((j) => j.run()));

  const seen = new Set();
  const articles = [];
  const okSources = new Set();
  settled.forEach((r, i) => {
    if (r.status !== 'fulfilled') return;
    if (r.value.length > 0) okSources.add(jobs[i].name);
    for (const a of r.value) {
      const key = normaliseTitle(a.title) || a.url;
      if (seen.has(key)) continue;
      seen.add(key);
      articles.push(a);
    }
  });

  articles.sort((a, b) => new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0));
  const payload = {
    live: articles.length > 0,
    sources: [...okSources],
    total: Math.min(articles.length, MAX_ITEMS),
    articles: articles.slice(0, MAX_ITEMS),
    fetchedAt: new Date().toISOString()
  };
  // Cache successful live responses; cache failures only briefly so a
  // recovered source is picked up quickly (still within one request
  // cycle the frontend will show the curated fallback, honestly).
  cache.set(cat, { at: Date.now() - (payload.live ? 0 : CACHE_TTL_MS - 60 * 1000), payload });
  return payload;
}

module.exports = { getNews };
