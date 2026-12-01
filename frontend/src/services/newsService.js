import api from './api';
import { CURATED_NEWS } from '../data/verifiedData';

const FALLBACK_IMAGE = 'https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&q=80&w=800';

const normalise = (a, idx, category) => ({
  id: a.url || `news-${idx}`,
  title: a.title,
  description: a.description || '',
  source: a.source || 'News Outlet',
  publishedAt: a.publishedAt || null,
  url: a.url,
  urlToImage: a.urlToImage || FALLBACK_IMAGE,
  category: category === 'all' ? 'Latest' : category
});

/**
 * Women-safety news. Source order (Round-3):
 * 1. The SafeHer backend's GET /api/news, which aggregates LIVE
 *    sources server-side (Google News RSS + GNews when configured).
 *    Articles are used only when the backend says `live: true`.
 * 2. The curated dataset in verifiedData.js — returned with
 *    isLiveApi:false so the UI labels it "Curated Verified
 *    Advisories", never as live news.
 * Pagination is applied client-side over the returned list.
 */
export const getLatestNews = async (category = 'all', page = 1, limit = 6) => {
  try {
    const res = await api.get('/news', { params: { category }, timeout: 12000 });
    const data = res.data || {};
    if (data.live && Array.isArray(data.articles) && data.articles.length > 0) {
      const all = data.articles.map((a, i) => normalise(a, i, category));
      const start = (page - 1) * limit;
      return {
        articles: all.slice(start, start + limit),
        totalArticles: all.length,
        hasMore: start + limit < all.length,
        isLiveApi: true
      };
    }
    throw new Error('Live news unavailable');
  } catch (error) {
    // Graceful fallback to the curated dataset (labelled curated).
    let filtered = CURATED_NEWS;
    if (category !== 'all') {
      filtered = CURATED_NEWS.filter(n =>
        n.category.toLowerCase().includes(category.toLowerCase()) ||
        category.toLowerCase().includes(n.category.toLowerCase())
      );
    }

    const start = (page - 1) * limit;
    const end = start + limit;
    const sliced = filtered.slice(start, end).map((n, idx) => ({
      id: n.url || `curated-${start + idx}`,
      ...n,
      urlToImage: n.urlToImage || FALLBACK_IMAGE
    }));

    return {
      articles: sliced,
      totalArticles: filtered.length,
      hasMore: end < filtered.length,
      isLiveApi: false
    };
  }
};

/**
 * Official annual crime statistics from the backend
 * (GET /api/crime-stats — sourced NCRB config, never live).
 * Returns null when unreachable; Home then uses its bundled copy of
 * the same sourced figures.
 */
export const getCrimeStats = async () => {
  try {
    const res = await api.get('/crime-stats', { timeout: 8000 });
    if (res.data && Array.isArray(res.data.stats) && res.data.stats.length > 0) {
      return res.data;
    }
  } catch (error) {
    /* fall through to the bundled sourced copy */
  }
  return null;
};
