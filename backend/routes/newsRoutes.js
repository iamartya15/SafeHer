const express = require('express');
const { getNews } = require('../services/newsAggregator');
const { OFFICIAL_CRIME_STATS } = require('../config/officialStats');

const router = express.Router();

/**
 * GET /api/news?category=all|Government|Safety|Cyber
 * Live-aggregated women-safety news (Google News RSS + optional
 * GNews). `live:false` means every live source failed or returned
 * nothing — the frontend then shows its curated set, labelled as
 * curated, never as live.
 */
router.get('/news', async (req, res) => {
  try {
    const payload = await getNews(req.query.category || 'all');
    return res.json({ success: true, ...payload });
  } catch (err) {
    return res.json({
      success: true,
      live: false,
      sources: [],
      total: 0,
      articles: [],
      fetchedAt: new Date().toISOString(),
      error: 'Live news unavailable'
    });
  }
});

/**
 * GET /api/crime-stats
 * Annual official NCRB figures from a single sourced config object.
 * Never live/real-time — the payload says so (`live: false`).
 */
router.get('/crime-stats', (req, res) => {
  return res.json({ success: true, ...OFFICIAL_CRIME_STATS });
});

module.exports = router;
