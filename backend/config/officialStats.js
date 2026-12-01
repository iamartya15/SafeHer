/**
 * Official crime statistics served to the Home page.
 *
 * HARD RULES (do not break):
 * - Every figure below is copied from an official annual report and
 *   carries its source + report year. Never add a figure you cannot
 *   source; drop it instead.
 * - This is ANNUAL data. Nothing here is live or real-time, and the
 *   API response says so explicitly (`live: false`).
 *
 * Figures verified 1 Dec 2026 against the NCRB "Crime in India 2022"
 * release (published Dec 2023), as reported from the official release
 * by The Hindu Frontline, Times of India, Business Standard and
 * Hindustan Times (all quoting the same NCRB tables).
 * data.gov.in's API was attempted first and was unreachable from the
 * deployment sandbox, so the figures live in this single config
 * object — update them here only, from the next NCRB annual report.
 */
const OFFICIAL_CRIME_STATS = {
  live: false,
  source: 'NCRB, Crime in India 2022',
  reportYear: 2022,
  note: 'Annual official data — not real-time.',
  stats: [
    {
      label: 'Cases of crime against women registered',
      value: '4,45,256',
      source: 'NCRB, Crime in India 2022',
      reportYear: 2022
    },
    {
      label: 'Crime rate per lakh women population',
      value: '66.4',
      source: 'NCRB, Crime in India 2022',
      reportYear: 2022
    },
    {
      label: 'Chargesheeting rate in crimes against women',
      value: '75.8%',
      source: 'NCRB, Crime in India 2022',
      reportYear: 2022
    },
    {
      label: 'Largest category: cruelty by husband or relatives (share of cases)',
      value: '31.4%',
      source: 'NCRB, Crime in India 2022',
      reportYear: 2022
    }
  ]
};

module.exports = { OFFICIAL_CRIME_STATS };
