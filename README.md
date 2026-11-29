<div align="center">
  <img src="./frontend/public/icon.svg" alt="SafeHer AI Logo" width="120" />
  <h1>SafeHer AI</h1>
  <p><strong>Advanced Smart Women Safety Companion & Guardian Network</strong></p>
  
  [![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)
  [![React](https://img.shields.io/badge/React-18.x-61dafb?logo=react&logoColor=black)](https://reactjs.org/)
  [![Node.js](https://img.shields.io/badge/Node.js-20.x-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
  [![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?logo=mongodb&logoColor=white)](https://www.mongodb.com/)
  [![Tailwind CSS](https://img.shields.io/badge/Tailwind-CSS-38B2AC?logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
</div>

<br />

**Live website:** https://safeher.live
**Backend API:** https://safeher-uugm.onrender.com
**Repository:** https://github.com/iamartya15/SafeHer

SafeHer AI is a full-stack (MERN) women-safety web application. A woman in danger can press-and-hold one button to send an SOS with her live location to her trusted guardians, find the nearest police station / hospital / pharmacy on a live map, see real disaster and earthquake alerts around her, report unsafe incidents for the community, and get safety guidance from an AI assistant. There is also a **Guest SOS** mode that works without any account.

This README documents **everything** in the project, page by page and feature by feature, **including what works and what does not work**, with screenshots of every page. Status last verified live on **29 November 2026**.

**Status legend:** ✅ Working (verified live) · ⚠️ Partial / with conditions · ❌ Not working / not available

---

## Table of contents

1. [Screenshots — every page](#screenshots--every-page)
2. [What works (verified live)](#what-works-verified-live-29-nov-2026)
3. [What does NOT work / partial](#what-does-not-work--partial-honest-list)
4. [Feature list A–Z](#feature-list-az)
5. [Pages and routes](#pages-and-routes)
6. [How the SOS flow works](#how-the-sos-flow-works)
7. [API reference](#api-reference)
8. [Tech stack](#tech-stack)
9. [Live data sources](#live-data-sources)
10. [Environment variables](#environment-variables)
11. [Test accounts created during QA](#test-accounts-created-during-qa)
12. [What changed on 29 Nov 2026](#what-changed-on-29-nov-2026)

---

## Screenshots — every page

*Screenshots captured from the live site (safeher.live) on 29 Nov 2026, logged in with a QA test account where needed. They show the mobile view, which is the primary way SafeHer is used. The 22 screenshot files (named below, e.g. `01-home.jpg`) are kept with this README in the project docs package, since this repo's upload path does not accept image binaries.*

### Home — `/`
Landing page: hero, features, how it works, helplines and app overview. ✅
*Screenshot file: `docs/screenshots/01-home.jpg`*

### Guest SOS — `/guest-sos`
Emergency help **without an account**: WhatsApp alert compose, siren, 112 and helpline cards, copyable location message. In the test browser GPS was unavailable, so the page honestly showed "GPS access denied — fallback alert prepared". ✅
*Screenshot file: `docs/screenshots/02-guest-sos.jpg`*

### Missing Women & Children — `/missing-women`
Official statistics dashboard (2,73,562 missing women, 89,452 missing girls, 1,52,431 recovered, 41.9% recovery rate) with state-wise and yearly views, from a verified data file shipped with the app. ⚠️ The "Interactive GIS Map" block on this page is still a placeholder that says it will arrive in version 1.2.
*Screenshot file: `docs/screenshots/03-missing-women.jpg`*

### Community Reports — `/reports`
Public awareness reports and safety statistics cards. ✅ (Minor cosmetic issue: the WHO estimates card uses an unrelated stock photo.)
*Screenshot file: `docs/screenshots/04-reports.jpg`*

### Awareness — `/awareness`
Safety awareness and guidance content. ✅
*Screenshot file: `docs/screenshots/05-awareness.jpg`*

### About — `/about`
What SafeHer is, its mission and feature overview. ✅
*Screenshot file: `docs/screenshots/06-about.jpg`*

### Security — `/security`
How the app protects accounts and data. ✅
*Screenshot file: `docs/screenshots/07-security-page.jpg`*

### Accessibility — `/accessibility`
Accessibility statement and options. ✅
*Screenshot file: `docs/screenshots/08-accessibility.jpg`*

### Privacy Policy — `/privacy`
Full privacy policy (last updated 14 Aug 2026). ✅
*Screenshot file: `docs/screenshots/09-privacy.jpg`*

### Terms of Service — `/terms`
Full terms (last updated 14 Aug 2026). ✅
*Screenshot file: `docs/screenshots/10-terms.jpg`*

### Login — `/login`
Email + password login and Google sign-in option. Email login fully verified live. ✅
*Screenshot file: `docs/screenshots/12-login.jpg`*

### Register — `/register`
New account registration. Verified live (201 response). ✅
*Screenshot file: `docs/screenshots/13-register.jpg`*

### Forgot Password — `/forgot-password`
Password reset request page. ⚠️ The flow exists, but reset-email delivery to a real inbox is not verified yet.
*Screenshot file: `docs/screenshots/14-forgot-password.jpg`*

### Dashboard — `/dashboard` (login required)
The main screen: the **Hold for help** panel with Unsafe / Threat / Police modes, Call 112 button, Safe Trip and Contacts cards, GPS telemetry (source, coordinates, accuracy), Safety Overview, Quick Actions, recent community reports, profile card and SOS history. ✅
*Screenshot file: `docs/screenshots/15-dashboard.jpg`*

### SOS Alerts — `/sos` (login required)
The same Hold-for-help panel plus full SOS history. The screenshot shows the earlier test alert as RESOLVED with its battery level. ✅
*Screenshot file: `docs/screenshots/16-sos-hold.jpg`*

### Safety Map — `/map` (login required)
Leaflet map with 253 incident markers, 126 safe shelters and 379 active safety reports, plus GDACS / USGS / weather / safe-place layers. ⚠️ **Known visual bug:** the CARTO dark basemap tiles currently render with a diagonal "API KEY REQUIRED — carto.com/basemaps/apikey" watermark; markers and data layers load correctly on top of it. The same watermark appears on the small map inside Report Incident.
*Screenshot file: `docs/screenshots/17-map.jpg`*

### Nearby Safe Places — `/nearby` (login required)
Nearest police, hospitals, pharmacies, fire stations and fuel around the user, with distance and directions. Uses the phone's GPS; without GPS permission it falls back to approximate IP location and says so in a banner (that fallback state is what the test-browser screenshot shows). Backend API verified separately: 113 real places for a Lucknow area in ~2 s. ✅ on a real phone with GPS · ⚠️ approximate without it
*Screenshot file: `docs/screenshots/18-nearby-safe-places.jpg`*

### Report Incident — `/report-incident` (login required)
Report an unsafe area or incident with category, description, photo and map pin. Reports feed the community reports and the safety map. ✅ (mini-map has the same CARTO watermark noted above)
*Screenshot file: `docs/screenshots/19-report-incident.jpg`*

### AI Safety Assistant — `/ai` (login required)
Chat assistant for safety guidance. The live page shows **GEMINI ACTIVE**, i.e. the Gemini model is configured on the server; a rule-based fallback answers if the key is ever removed. Chat history is saved per user. ✅
*Screenshot file: `docs/screenshots/20-ai-assistant.jpg`*

### Guardian / Trusted Contacts — `/guardian` (login required)
Add up to 5 trusted contacts who get alerted on SOS, with masked phone numbers and "X of 5 people will be alerted". The guardian monitoring view (wards, their alerts) is empty until someone adds you as their guardian, which is why the test account shows 0 wards and no emergency logs. ✅
*Screenshot file: `docs/screenshots/21-guardian.jpg`*

### Profile — `/profile` (login required)
Account details, phone status and edit profile. ✅
*Screenshot file: `docs/screenshots/22-profile.jpg`*

### Settings — `/settings` (login required)
Theme, notification preferences (Guardian/SOS alerts, system updates, email digest) and account settings. ✅
*Screenshot file: `docs/screenshots/23-settings.jpg`*

### Admin Dashboard — `/admin` (admin role only)
⚠️ Exists and is role-protected, with admin APIs for stats, users, guardians, reports and SOS logs. Not screenshot-tested because no admin test account was used.


---

## What works (verified live, 29 Nov 2026)

| # | Feature | Evidence |
|---|---------|----------|
| 1 | Website loads | safeher.live HTTP 200, new UI bundle live |
| 2 | Register | API returned 201 "Registration successful" |
| 3 | Login (email + password) | API 200, access token issued; wrong password returns a clean 401 "Invalid credentials" (an earlier crash on password-less accounts is fixed) |
| 4 | Login through the UI | Browser login with the QA account reached the dashboard and every protected page |
| 5 | SOS trigger | API 201, alert saved with location, battery level and **alert type** |
| 6 | SOS alert types | Unsafe / Threat / Police mode is saved with the alert and shown in history |
| 7 | SOS active + resolve ("I'm Safe") | Active alert visible via API; resolve returned 200; history shows the alert as resolved |
| 8 | Hold-for-help UI | 2-second press-and-hold with progress ring, per-mode colours, Call 112 button, live timer + radar + "Alert sent" screen after triggering |
| 9 | Safe places (backend API) | Lucknow map area returned **113 real places** (80 hospitals, 15 police, 11 fuel, 7 pharmacies) with real names, in ~2 seconds |
| 10 | Safe places (in-app page) | The Nearby page queries OpenStreetMap directly from the phone/browser |
| 11 | Weather layer | Real current weather returned (Lucknow 17 °C at test time), no API key needed any more |
| 12 | GDACS disaster alerts | 40 real disaster events (earthquake, flood, drought, wildfire…) as GeoJSON |
| 13 | USGS earthquake layer | 74 real earthquake features |
| 14 | Guardians / trusted contacts | API responds; page shows "X of 5 people will be alerted" with masked phone numbers |
| 15 | Notifications | API responds 200 |
| 16 | Incident reporting + community reports | APIs respond; reports page lists community incidents (253 reports seen in testing) |
| 17 | AI safety assistant | Chat API responds 200 and keeps history; the live AI page shows GEMINI ACTIVE (Gemini configured), with a built-in rule-based fallback if the key is removed |
| 18 | Guest SOS (no account) | WhatsApp / siren / helpline actions work fully in the browser, no backend needed |
| 19 | Missing Women dashboard | Static verified statistics (NCRB-based data file shipped with the app) render with state-wise and yearly views |
| 20 | Profile, Settings pages | Load for logged-in users |

## What does NOT work / partial (honest list)

| # | Item | Status | Detail |
|---|------|--------|--------|
| 1 | NASA FIRMS fire layer on the map | ❌ | Needs a free NASA FIRMS MAP_KEY, which can only be created with the project owner's own NASA account signup. The API honestly returns "API key not configured" and shows no fake fire data. |
| 2 | Email delivery (verification mail, password-reset mail, SOS email to guardians) | ⚠️ | The mail code (Nodemailer/SMTP) exists, but delivery to a real inbox was **not verified** in testing. Until SMTP credentials on the server are confirmed, treat email as unproven. In-app notifications for SOS do get created. |
| 3 | SMS / WhatsApp auto-alerts to guardians | ⚠️ | SOS creates in-app notifications and email attempts. There is no paid SMS gateway integrated; the Guest SOS WhatsApp share works because it opens the user's own WhatsApp. |
| 4 | Direct police alerting | ❌ | SafeHer cannot dispatch police. The app gives a one-tap **Call 112** button instead, and says so honestly. |
| 5 | Per-contact alert ON/OFF toggle | ❌ | The Trusted Contacts screen shows who will be alerted, but the backend has no per-contact toggle field, so no fake toggle is shown. All added guardians are alerted. |
| 6 | Admin dashboard | ⚠️ | Exists (`/admin`, role-protected, admin APIs for stats/users/guardians/reports/SOS logs). Not screenshot-tested because no admin test account was used. |
| 7 | Google sign-in | ⚠️ | The `/auth/google` endpoint and button exist; a full live Google login round-trip was not re-tested on 29 Nov. Email login is fully verified. |
| 8 | Safe places speed on a cold server | ⚠️ | First request after the free server sleeps can take longer (server wake-up + map data fetch). Results are then cached for 30 minutes. |
| 9 | Push notifications | ❌ | No web-push/FCM integration. Notifications are in-app only. |
| 10 | Native mobile app | ❌ | SafeHer is a mobile-friendly web app only; there is no Android/iOS app. |
| 11 | Map basemap tiles | ✅ Fixed 30 Nov | CARTO's free tiles started stamping an "API KEY REQUIRED" watermark, so the map now uses keyless Esri World Dark Gray tiles. Verified in the live bundle (no cartocdn reference remains). |
| 12 | Missing Women GIS map | ⚠️ Partial | The old placeholder was replaced on 30 Nov with a "Highest Reported Cases" panel using the same verified dataset. A district-level interactive map is still planned, not built. |
| 13 | Nearby page without GPS | ⚠️ | With no GPS permission the page uses approximate IP location (can be a different city) and results load slowly. On a phone with location allowed it uses real GPS. |

## Feature list A–Z

- **Accessibility page** — accessibility statement and options. ✅ page live
- **AI Assistant** — chat for safety advice; Gemini-powered when configured, rule-based fallback otherwise; chat history saved. ✅
- **Alert types** — every SOS is tagged Unsafe, Threat or Police. ✅
- **Auth** — register, login, logout, refresh-token rotation, forgot/reset password, email verification, Google login. ✅ (email delivery ⚠️, see above)
- **Awareness page** — safety awareness content. ✅
- **Call 112** — one-tap emergency call button on the SOS panel. ✅
- **Community reports** — public page of reported incidents. ✅
- **Dashboard** — home screen after login with the Hold-for-help panel, location status and quick actions. ✅
- **Disaster alerts (GDACS)** — global disaster events on the map. ✅
- **Earthquakes (USGS)** — live earthquake feed on the map. ✅
- **Fire layer (NASA FIRMS)** — satellite fire detections. ❌ key not configured
- **Forgot password** — reset flow exists; mail delivery unverified. ⚠️
- **Guardian / Trusted Contacts** — add up to 5 guardians, masked numbers, "X of 5 will be alerted". ✅ (per-contact toggle ❌)
- **Guest SOS** — no-login emergency screen: WhatsApp alert compose, siren, helpline numbers, copy-location. ✅
- **Hold for help** — press-and-hold 2 s SOS button (prevents accidental taps), mode-wise colours, ripple + progress ring. ✅
- **I'm Safe** — resolves the active SOS and closes the alert. ✅
- **Incident reporting** — report an unsafe place/incident with photo upload; appears in community reports and on the map. ✅
- **Live location** — browser GPS with accuracy (metres) and last-updated time shown on the SOS screen; a warning appears if only an approximate fallback location is available. ✅
- **Map** — Leaflet map with layers: incidents, SOS, guardians, GDACS, USGS, FIRMS, weather, safe places. ✅ (FIRMS layer empty, see ❌ above)
- **Missing Women dashboard** — official statistics visualised (static verified data file, not a live API). ✅
- **Notifications** — in-app notification list, mark read / mark all read, delete. ✅
- **Privacy Policy / Terms / Security / About pages** — ✅ live
- **Profile** — view and update profile, avatar upload. ✅
- **Safe places / Nearby** — nearest police, hospital, pharmacy, fire station, fuel from OpenStreetMap, with distance and directions. ✅
- **Settings** — account and app settings. ✅ page loads
- **SOS history** — every past alert with type, status, time. ✅
- **Weather** — current weather for the map area from keyless sources (Open-Meteo, wttr.in fallback). ✅

## Pages and routes

**Public**

| Route | Page | Status |
|-------|------|--------|
| `/` | Home | ✅ |
| `/guest-sos` | Guest SOS (no login) | ✅ |
| `/missing-women` | Missing Women & Children dashboard | ✅ |
| `/reports` | Community reports | ✅ |
| `/awareness` | Awareness | ✅ |
| `/about` | About us | ✅ |
| `/security` | Security | ✅ |
| `/accessibility` | Accessibility | ✅ |
| `/privacy` | Privacy policy | ✅ |
| `/terms` | Terms of service | ✅ |
| `/coming-soon` | Coming soon | ✅ |
| `/login` | Login | ✅ |
| `/register` | Register | ✅ |
| `/forgot-password` | Forgot password | ⚠️ mail unverified |
| `/reset-password` | Reset password | ⚠️ mail unverified |
| `/verify-email` | Verify email | ⚠️ mail unverified |

**Logged-in (user)**

| Route | Page | Status |
|-------|------|--------|
| `/dashboard` | Dashboard with Hold-for-help | ✅ |
| `/sos` | SOS alerts (Hold panel + history) | ✅ |
| `/map` | Live safety map | ✅ (fire layer ❌) |
| `/nearby` | Nearby safe places | ✅ |
| `/report-incident` | Report an incident | ✅ |
| `/ai` | AI safety assistant | ✅ |
| `/guardian` | Trusted contacts / guardian view | ✅ |
| `/profile` | Profile | ✅ |
| `/settings` | Settings | ✅ |
| `/admin` | Admin dashboard (admin role only) | ⚠️ not screenshot-tested |

## How the SOS flow works

1. The user picks a mode: **Unsafe** (pink), **Threat** (amber) or **Police** (blue).
2. She presses and **holds the button for 2 seconds**. The ring fills with a percentage; releasing early cancels, so a pocket touch cannot fire an alert.
3. On completion the app sends `POST /api/sos/trigger` with live GPS coordinates, battery level and the alert type.
4. The backend saves the alert, creates notifications for all her guardians and attempts email alerts.
5. The screen switches to the active-alert view: live timer, radar card, GPS accuracy and update time, and a green "Alert sent to N contacts" card.
6. **Call 112** stays one tap away the whole time.
7. When she is safe, **I'm Safe** resolves the alert (`PUT /api/sos/resolve/:id`); the alert moves to history with its final status.

If GPS permission is denied, the app warns that only an approximate location is available before the SOS is sent. It never silently sends a wrong location without telling the user.

## API reference

Base URL: `https://safeher-uugm.onrender.com/api`

**Auth** — `/auth`
`POST /register` · `POST /login` · `POST /google` · `POST /refresh-token` · `POST /logout` · `POST /forgot-password` · `POST /reset-password` · `GET /verify-email` · `GET /me` · `PUT /profile` · `PUT /avatar`

**SOS** — `/sos`
`POST /trigger` · `PUT /resolve/:id` · `GET /active` · `GET /history`

**Guardians** — `/guardians`
`POST /add` · `GET /` · `GET /requests` · `POST /requests/respond` · `GET /monitored-users` · `DELETE /:id`

**Incidents** — `/incidents`
`POST /` (with photo) · `GET /` · `GET /:id` · `PUT /:id` · `DELETE /:id`

**Map data** — `/map`
`GET /gdacs` (disasters) · `GET /usgs` (earthquakes) · `GET /safe-places?bbox=` (police/hospital/pharmacy/fire/fuel) · `GET /weather?lat=&lon=` · `GET /firms?bbox=` (❌ key not configured)

**AI chat** — `/chat`
`POST /message` · `GET /history` · `DELETE /history`

**Notifications** — `/notifications`
`GET /` · `PUT /mark-all-read` · `PUT /:id/read` · `DELETE /:id`

**Admin** — `/admin` (admin role only)
`GET /stats` · `GET /users` · `PUT /users/role` · `PUT /users/:id/block` · `DELETE /users/:id` · `GET /guardians` · `DELETE /guardians/:id` · `DELETE /reports/:id` · `GET /sos-logs`

**System**
`GET /health` · `GET /status` (database connection state)

51 REST endpoints in total across 9 route modules. Protected routes use JWT access tokens with a rotating refresh-token cookie; passwords are hashed with bcrypt.

## Tech stack

- **Frontend:** React + Vite, Tailwind CSS, React Router, Leaflet + marker clustering (map), Framer Motion, Lucide icons, Axios, React Hot Toast, Sentry.
- **Backend:** Node.js + Express, MongoDB + Mongoose, JWT (access + refresh), bcrypt, Multer (photo/avatar uploads), Nodemailer, express-validator, Morgan logging, CORS + security middleware.
- **Hosting:** Render — static site for the frontend (safeher.live) and a web service for the backend; MongoDB Atlas database. Push to GitHub `main` auto-deploys both services.
- **AI:** Google Gemini (when `GEMINI_API_KEY` is set) with a built-in rule-based safety fallback.

## Live data sources

| Data | Source | Key needed |
|------|--------|-----------|
| Safe places | OpenStreetMap Overpass API (5 public mirrors raced in parallel; first non-empty answer wins) | No |
| Disasters | GDACS (gdacsapi, per-event-type merge) | No |
| Earthquakes | USGS GeoJSON feed | No |
| Weather | Open-Meteo, wttr.in fallback | No |
| Fire detections | NASA FIRMS | **Yes — not configured** |
| Missing women stats | Verified statistics file shipped in the frontend | n/a (static) |

## Environment variables

Backend (Render): `MONGODB_URI`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `GEMINI_API_KEY` (optional, AI falls back without it), SMTP settings for mail (delivery unverified), `NASA_FIRMS_KEY` (**missing** — fire layer off), `OPENWEATHER_KEY` (no longer needed; weather is keyless now).

## Test accounts created during QA

Two throwaway QA accounts exist in the production database from live testing on 29 Nov 2026 (`safeherqa2911@gmail.com` and `safeherqa.deploy2911@gmail.com`). They hold no real user data and can be deleted from the admin panel or database at any time.

## What changed on 29 Nov 2026

- New **Hold-for-help** SOS panel (reel-inspired UI): 2-second hold, Unsafe/Threat/Police modes with their own colours, Call 112 button, live timer/radar/accuracy active-alert screen, I'm Safe resolve.
- SOS alerts now store an **alert type** end to end (database, API, notifications, history).
- Guardian page rebuilt as **Trusted Contacts** (avatar stack, "X of 5 people will be alerted", masked numbers).
- Fixed: login crash for password-less (Google) accounts; wrong password now returns a clean 401.
- Fixed: GDACS layer (the old feed URL was WAF-blocked and its HTML error page was being cached as data; now uses the official gdacsapi).
- Fixed: safe places (the old code invented fake places when the map service failed — removed; the backend now races 5 Overpass mirrors and the page shows an honest "Live Data Unavailable" state instead of fake locations).
- Fixed: weather (was dead waiting for an API key; now keyless).
- Fixed: SOS now warns the user when only an approximate (fallback) location is available.
- Fixed: Guest SOS copy button only claims "copied" when the copy actually succeeds.

---

*Screenshots in this README were captured from the live site on 29 Nov 2026. Feature status was verified against the live API the same day; anything not verified is marked ⚠️ or ❌ above instead of being claimed as working.*
