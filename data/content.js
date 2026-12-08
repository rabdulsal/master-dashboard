/**
 * content.js — ALL owner-specific content lives in this one file.
 * ------------------------------------------------------------------
 * Everything Rashad-specific (his suggestions, loops, learning track,
 * thread snapshot, display name) is seeded from here. To reuse this
 * dashboard for a client (e.g. Jath), replace this file's contents —
 * no component, scoring, or server code needs to change.
 *
 * Note: this file is only a SEED. On first run the server copies it
 * into data/state.json; from then on, state.json is what the app reads
 * and writes. Editing this file later will NOT change a running
 * dashboard — delete data/state.json to re-seed.
 */

export const owner = {
  name: 'Rashad',
  business: 'Rashad Media — AI consultancy for small businesses',
  tagline: 'Wake up. See the number. Do the most valuable thing first.',
};

/** Open decisions from 2026-11-27, offered — never auto-scored. */
export const suggestions = [
  {
    id: 'sug-dba-gbp',
    title: 'File the Rashad Media DBA, then build the Google Business Profile',
    detail: 'Name decided 2026-11-27 (Rashad Media, under Salaam Solutions LLC). DBA first — the GBP name must match it exactly.',
  },
  {
    id: 'sug-gbp-details',
    title: 'Provide the Google Voice number for the GBP (last open GBP detail)',
    detail: 'Decided 2026-11-27: phone = his existing Google Voice number (digits still to provide), hours = Mon–Fri by appointment, LLC state = New Jersey confirmed (Salaam Solutions LLC, Voorhees, formed 2025-08-11). Website design and care added to GBP services.',
  },
  {
    id: 'sug-heygen',
    title: 'Re-record the HeyGen avatar on the newest model',
    detail: 'Existing avatar dates to May 2025. New recording unlocks avatar segments + his own cloned voice for the portfolio video format.',
  },
];

/** Things being carried — not tasks, not scored. */
export const loops = [
  { id: 'loop-bossman-ads', title: 'Boss Man Stage 1 ads — unlaunched, approval-gated', note: '$550 campaign verified but not launched; Rashad is questioning it. Nothing spent.' },
  { id: 'loop-row80', title: 'Facebook row 80 — waiting on Rashad to flip to “published”', note: 'Chain then generates the image and publishes FB + IG, stages LinkedIn.' },
  { id: 'loop-pushes', title: 'Two Mac pushes unconfirmed', note: 'Boss Man trial_start + portfolio CalendlyBookingTracker code, awaiting commit/push.' },
  { id: 'loop-erik', title: 'Vanguard / Erik reply — follow-up check fires Dec 2', note: 'Drafted reply on onsite days + timing still unapproved.' },
];

/**
 * Learning track — Google Business Products path.
 * Source: google-business-products-learning-path-2026-11-27.md
 * Start-here top 3 first, then Modules 1–7. Core ≈ 24 hrs · full ≈ 36 hrs.
 */
export const learningItems = [
  { id: 'learn-start-1', starter: true, module: 'Start here', title: 'BrightLocal Academy — Create, Optimize & Manage Google Business Profiles', meta: '1.5 hrs · Free', url: 'https://academy.brightlocal.com/course/google-my-business-management-101' },
  { id: 'learn-start-2', starter: true, module: 'Start here', title: 'Whitespark — 2026 Local Search Ranking Factors', meta: '~1 hr read · Free', url: 'https://whitespark.ca/local-search-ranking-factors/' },
  { id: 'learn-start-3', starter: true, module: 'Start here', title: 'Analytics Mania — Google Tag Manager Fundamentals (2026 edition)', meta: '90 min · Free', url: 'https://www.analyticsmania.com/courses/google-tag-manager-fundamentals-course/' },
  { id: 'learn-m1', module: 'Module 1', title: 'Google Business Profile — Skillshop basics, service-area businesses, verification & suspensions (BrightLocal)', meta: 'Core ≈ 4 hrs · Full ≈ 8 hrs · Free', url: 'https://skillshop.withgoogle.com/' },
  { id: 'learn-m2', module: 'Module 2', title: 'Google Analytics 4 — Analytics Academy 101–301 + Analytics Mania GA4 course', meta: 'Core ≈ 6.5 hrs · Free (skip the cert exam)', url: 'https://skillshop.withgoogle.com/' },
  { id: 'learn-m3', module: 'Module 3', title: 'Google Tag Manager — Analytics Mania Fundamentals + MeasureSchool GTM for Beginners', meta: 'Core 1.5 hrs · ≈ 3 hrs with both · Free', url: 'https://measureschool.com/course/google-tag-manager-for-beginners-course/' },
  { id: 'learn-m4', module: 'Module 4', title: 'Google Search Console — official Search Console Training playlist (Daniel Waisberg)', meta: '≈ 1.5 hrs essentials · 3 hrs full · Free', url: 'https://www.youtube.com/playlist?list=PLKoqnv2vTMUOnQn-lNDfT38X9gA_CHxTo' },
  { id: 'learn-m5', module: 'Module 5', title: 'Google Ads — Skillshop Search fundamentals path (incl. Keyword Planner)', meta: '≈ 3.7 hrs · Free (skip the cert exam)', url: 'https://skillshop.withgoogle.com/' },
  { id: 'learn-m6', module: 'Module 6', title: 'Looker Studio — Looker Studio Essentials (Google Cloud Training, via Google Skills)', meta: '≈ 3–4 hrs · Free within monthly credits', url: 'https://www.classcentral.com/course/coursera-looker-studio-essentials-467717' },
  { id: 'learn-m7', module: 'Module 7 · Optional', title: 'BrightLocal — How to Get Your Business Recommended by AI (ChatGPT & Google)', meta: '2 hrs · Free · Merchant Center: SKIP (product sellers only)', url: 'https://academy.brightlocal.com/course/get-your-business-recommended-by-ai' },
];

/** Snapshot of active project threads (static in v1; refresh by editing). */
export const threads = [
  { name: 'Rashad Media — DBA + Google Business Profile', status: 'Name decided; filing + build next' },
  { name: 'Desk Agent — Jath Shao (Block 1)', status: 'Closed — engagement cancelled Nov 28, 2026; closure handled by Rashad himself; build and docs kept on file' },
  { name: 'Boss Man — Stage 1 ad test', status: 'Verified, unlaunched, under reconsideration' },
  { name: 'Portfolio — animated video + HeyGen avatar', status: 'Visuals approved; avatar re-record pending' },
  { name: 'Portfolio — Google products learning path', status: 'Curriculum delivered; track on this dashboard' },
  { name: 'Job search — Vanguard via Randstad (Erik)', status: 'Submitted; check fires Dec 2' },
  { name: 'ServiceMac loan details call', status: 'Reminder Sat Nov 28, 10:00 AM ET' },
  { name: 'Content — Boss Man + Relay Launch queues', status: 'Row 13 complete; row 80 awaiting flip' },
];

export const seedState = {
  owner,
  tasks: [],
  loops: loops.map((l) => ({ ...l })),
  suggestions: suggestions.map((s) => ({ ...s, status: 'open' })),
  learning: Object.fromEntries(learningItems.map((i) => [i.id, false])),
  learningItems,
  threads,
};
