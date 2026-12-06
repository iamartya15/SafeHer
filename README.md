<div align="center">
  <img src="./frontend/public/icon.svg" alt="SafeHer AI Logo" width="120" />
  <h1>SafeHer AI</h1>
  <p><strong>Advanced Smart Women Safety Companion &amp; Guardian Network</strong></p>
  <p><em>Safer Journeys. Smarter Protection.</em></p>

  [![Live Demo](https://img.shields.io/badge/Live%20Demo-safeher.live-brightgreen)](https://safeher.live)
  [![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)
  [![React](https://img.shields.io/badge/React-18.x-61dafb?logo=react&logoColor=black)](https://reactjs.org/)
  [![Node.js](https://img.shields.io/badge/Node.js-20.x-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
  [![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?logo=mongodb&logoColor=white)](https://www.mongodb.com/)
  [![Tailwind CSS](https://img.shields.io/badge/Tailwind-CSS-38B2AC?logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
</div>

<br />

| | |
|---|---|
| **Live website** | https://safeher.live |
| **Backend API** | https://safeher-uugm.onrender.com |
| **Repository** | https://github.com/iamartya15/SafeHer |
| **Full demo video** | [Watch the 94-second walkthrough (MP4)](https://drive.google.com/file/d/1_woZfsZ5OhOND8jLPyPUoadkGJ8uYWgg/view) |
| **All README media** | [Screenshots, GIFs and video (Google Drive folder)](https://drive.google.com/drive/folders/1vBpXhjmf3UOngDF-5WEWxfmetcnwPNBW) |

SafeHer AI is a full-stack (MERN) women-safety web application. A woman in danger can press-and-hold one button to send an SOS with her live location to her trusted guardians, share a timed journey whose public link alerts her contacts if she does not confirm arrival, find the nearest police station / hospital / pharmacy on a live safety map, see real disaster and earthquake alerts around her, report unsafe incidents for the community, escape an uncomfortable situation with a realistic fake call, and get safety guidance from an AI agent that can also perform app tasks for her after she confirms in chat. There is also a **Guest SOS** mode that works without any account.

This README documents **everything** in the project, page by page and feature by feature, **including what works and what does not work**, with fresh screenshots and animated tours of every page. All screenshots and videos were captured from the live site on **7 December 2026**, logged in with a QA test account where needed.

**Status legend:** ✅ Working (verified live) · ⚠️ Partial / with conditions · ❌ Not working / not available

---

## Table of contents

1. [Demo video and animated tours](#demo-video-and-animated-tours)
2. [Feature list A–Z](#feature-list-az)
3. [Screenshots — every page](#screenshots--every-page)
4. [What works (verified live)](#what-works-verified-live-7-dec-2026)
5. [What does NOT work / partial](#what-does-not-work--partial-honest-list)
6. [Pages and routes](#pages-and-routes)
7. [How the SOS flow works](#how-the-sos-flow-works)
8. [API reference](#api-reference)
9. [Tech stack](#tech-stack)
10. [Live data sources](#live-data-sources)
11. [Run it locally](#run-it-locally)
12. [Environment variables](#environment-variables)
13. [Test accounts created during QA](#test-accounts-created-during-qa)

---

## Demo video and animated tours

**Full walkthrough video (1 min 34 s, MP4):** home → Guest SOS → Fake Call → Missing Women → Reports → Schemes &amp; Rights → login → Dashboard → Safety Map → AI Agent → Journey Share → Guardian Center.

▶️ **[Watch / download the full walkthrough](https://drive.google.com/file/d/1_woZfsZ5OhOND8jLPyPUoadkGJ8uYWgg/view)** · [Direct MP4 link](https://drive.google.com/uc?export=view&id=1_woZfsZ5OhOND8jLPyPUoadkGJ8uYWgg)

### Animated page tours (GIF)

| | |
|:---:|:---:|
| **Home** | **Dashboard** |
| <img src="https://drive.google.com/uc?export=view&id=1um-QvDUK6U9HDABdOXgd7jRkV8oDq5hy" alt="Home page animated tour" width="430" /> | <img src="https://drive.google.com/uc?export=view&id=1YSp3fGRR1dN1c6gxSdXqXBTZNfaA0Wox" alt="Dashboard animated tour" width="430" /> |
| **Safety Map** | **AI Agent** |
| <img src="https://drive.google.com/uc?export=view&id=18UclR8ZYgmNBDYVzw9QGJHs9ANhF52-l" alt="Safety Map animated tour" width="430" /> | <img src="https://drive.google.com/uc?export=view&id=1pFMzJvX9XtEak1SOIenQZjXMQ5kFHq9N" alt="AI Assistant animated tour" width="430" /> |
| **Fake Call** | **Missing Women &amp; Children** |
| <img src="https://drive.google.com/uc?export=view&id=1tjXOsMFCk1olY2yXf3EsuAkxpkgXjALD" alt="Fake Call animated tour" width="430" /> | <img src="https://drive.google.com/uc?export=view&id=1-IetdSXSkGSzlRNl3TtuQQI43DvFBlrk" alt="Missing Women animated tour" width="430" /> |

---

## Feature list A–Z

| Feature | What it does | Status |
|---|---|---|
| Accessibility page | Accessibility statement and options | ✅ |
| AI Agent (chat) | Safety guidance chat; shows **GEMINI ACTIVE** when the Gemini key is configured, rule-based fallback otherwise; chat history saved per user | ✅ |
| AI Agent actions | The agent can add a guardian, start a journey or send an SOS for the user, only after she confirms in the chat | ✅ |
| AI voice replies | Optional spoken replies in the AI chat, plus voice input | ✅ |
| Alert types | Every SOS is tagged **Unsafe**, **Threat** or **Police** and stored with the alert | ✅ |
| Auth | Register, login, logout, refresh-token rotation, forgot/reset password, email verification, Google sign-in | ✅ (mail delivery ⚠️) |
| Awareness Hub | Safety awareness and guidance content | ✅ |
| Call 112 | One-tap emergency call button on the SOS panel (Police, Ambulance, Fire) | ✅ |
| Community Reports | Public page of community-reported incidents with statistics | ✅ |
| Dashboard | Logged-in home: Emergency SOS card, trusted contacts status, profile card, recent reports, SOS history | ✅ |
| Disaster alerts (GDACS) | Global disaster events (earthquake, flood, drought, wildfire…) as a map layer | ✅ |
| Earthquakes (USGS) | Live earthquake feed as a map layer | ✅ |
| Evidence capture | Photo and video capture buttons on the SOS screen | ✅ |
| Fake Call | A realistic fake incoming call to escape an uncomfortable situation: custom caller name, photo, background, iPhone/Android/Simple call screens, ringtone choice. No real call is placed | ✅ |
| Fire layer (NASA FIRMS) | Satellite fire detections on the map | ❌ key not configured |
| Forgot password | Reset flow exists; reset-mail delivery not verified | ⚠️ |
| Guardian / Trusted Contacts | Add up to 5 trusted contacts who get alerted on SOS; masked phone numbers; "X of 5 people will be alerted" | ✅ (per-contact toggle ❌) |
| Guest SOS | No-login emergency screen: WhatsApp alert compose, siren sounds, 112 and helpline cards, copyable location message | ✅ |
| Hindi language | Full UI language toggle (EN / HI) in the top bar | ✅ |
| Hold for help | Press-and-hold 2-second SOS button (prevents accidental taps), mode-wise colours, progress ring | ✅ |
| I'm Safe | Resolves the active SOS and closes the alert | ✅ |
| Incident reporting | Report an unsafe place/incident with category, description and photo; appears in community reports and on the safety map | ✅ |
| Journey Share (Safe Trip) | Start a timed journey (15–90 min or custom), share a live tracking link; if arrival is not confirmed in time, trusted contacts are alerted automatically by the server | ✅ |
| Journey tracking link | Public `/track/:token` page so family can follow a shared journey without an account | ✅ |
| Live location | Browser GPS with accuracy and last-updated time on the SOS screen; a warning appears if only an approximate fallback location is available | ✅ |
| Missing Women &amp; Children dashboard | Official statistics (Ministry of Home Affairs / NCRB data, Rajya Sabha reply 26 July 2023, covering 2019–2021): 10,61,648 missing women, 2,51,430 missing girls, state-wise and yearly views | ✅ (district GIS map ❌ planned) |
| Notifications | In-app notification list, mark read / mark all read, delete | ✅ |
| PWA install | The app can be installed on the phone home screen (install prompt built in) | ✅ |
| Safety Map | Leaflet + OpenStreetMap map with layers and filters: incidents (254 reports around Lucknow at capture time), safe places, community reports, GDACS disasters, USGS earthquakes, weather | ✅ |
| Safe Places / Nearby | Nearest police, hospitals, pharmacies, petrol pumps and fire stations with distance filters (5–50 km) and Navigate buttons; data from Geoapify + OpenStreetMap | ✅ |
| Schemes &amp; Rights | Government schemes and legal rights information for women | ✅ |
| Settings | Theme (dark/light), notification preferences and account settings | ✅ |
| SOS history | Every past alert with type, battery level, status and time | ✅ |
| Theme toggle | Dark / light mode switch in the top bar | ✅ |
| Weather | Current weather for the map area from keyless sources (Open-Meteo, wttr.in fallback) | ✅ |
| Zero FIR notice | The Missing Women page explains that there is **no 24-hour waiting period** to file a missing-person report and how to demand a Zero FIR | ✅ |

---

## Screenshots — every page

*Captured live on 7 Dec 2026 (desktop view, dark theme). Click any screenshot to open the full-resolution file.*

### Public pages

#### Home — `/`
Landing page: hero, Guest SOS shortcut, features, how it works, helplines and app overview. ✅

<a href="https://drive.google.com/file/d/1V3R1lKjMF0cGxq9YxCf1ME1R9rbiPkd0/view"><img src="https://drive.google.com/thumbnail?id=1V3R1lKjMF0cGxq9YxCf1ME1R9rbiPkd0&sz=w1280" alt="SafeHer Home page" width="880" /></a>

#### Guest SOS — `/guest-sos`
Emergency help **without an account**: WhatsApp alert compose, siren, 112 and helpline cards, copyable location message. ✅

<a href="https://drive.google.com/file/d/1wQK0EqnwtCZRpfVSI1cBqNa-OM5zdT4h/view"><img src="https://drive.google.com/thumbnail?id=1wQK0EqnwtCZRpfVSI1cBqNa-OM5zdT4h&sz=w1280" alt="Guest SOS page" width="880" /></a>

#### Missing Women &amp; Children — `/missing-women`
Official statistics dashboard (MHA/NCRB data): 10,61,648 missing women, 2,51,430 missing girls, 13,13,078 total, with state-wise bars and a Zero FIR awareness notice. ⚠️ The district-level interactive GIS map is still planned for a future version, and the page says so honestly. ✅ statistics

<a href="https://drive.google.com/file/d/1nHQRyJaPsdtyR0iXxGWBk1x53y9Bi1bm/view"><img src="https://drive.google.com/thumbnail?id=1nHQRyJaPsdtyR0iXxGWBk1x53y9Bi1bm&sz=w1280" alt="Missing Women and Children dashboard" width="880" /></a>

#### Community Reports — `/reports`
Public awareness reports and safety statistics cards. ✅

<a href="https://drive.google.com/file/d/1naGcW8mN8_xuzxxGNz6RH1AWS1uiT3XR/view"><img src="https://drive.google.com/thumbnail?id=1naGcW8mN8_xuzxxGNz6RH1AWS1uiT3XR&sz=w1280" alt="Community Reports page" width="880" /></a>

#### Awareness Hub — `/awareness`
Safety awareness and guidance content. ✅

<a href="https://drive.google.com/file/d/1o33N-31s_wCafwMjsKRPpjmDfGSvqDVg/view"><img src="https://drive.google.com/thumbnail?id=1o33N-31s_wCafwMjsKRPpjmDfGSvqDVg&sz=w1280" alt="Awareness Hub page" width="880" /></a>

#### About — `/about`
What SafeHer is, its mission and feature overview. ✅

<a href="https://drive.google.com/file/d/18-RWeG3QoVcDwxwgLi9xlYHtGYmwJ9mu/view"><img src="https://drive.google.com/thumbnail?id=18-RWeG3QoVcDwxwgLi9xlYHtGYmwJ9mu&sz=w1280" alt="About page" width="880" /></a>

#### Security — `/security`
How the app protects accounts and data. ✅

<a href="https://drive.google.com/file/d/1H6z_0Wp2D95jE3TtTsFe91sj_mKSM1Dr/view"><img src="https://drive.google.com/thumbnail?id=1H6z_0Wp2D95jE3TtTsFe91sj_mKSM1Dr&sz=w1280" alt="Security page" width="880" /></a>

#### Accessibility — `/accessibility`
Accessibility statement and options. ✅

<a href="https://drive.google.com/file/d/18LUlNNhj_TzDgktv8LpYLtaoPiw6d1GM/view"><img src="https://drive.google.com/thumbnail?id=18LUlNNhj_TzDgktv8LpYLtaoPiw6d1GM&sz=w1280" alt="Accessibility page" width="880" /></a>

#### Privacy Policy — `/privacy`
Full privacy policy. ✅

<a href="https://drive.google.com/file/d/19jWkapG_ziGJgRrgbYSToEa2Tx7sAKdj/view"><img src="https://drive.google.com/thumbnail?id=19jWkapG_ziGJgRrgbYSToEa2Tx7sAKdj&sz=w1280" alt="Privacy Policy page" width="880" /></a>

#### Terms of Service — `/terms`
Full terms. ✅

<a href="https://drive.google.com/file/d/1GO6i6p7bbuqWQW4PD7_gXJOdv5EDEEdb/view"><img src="https://drive.google.com/thumbnail?id=1GO6i6p7bbuqWQW4PD7_gXJOdv5EDEEdb&sz=w1280" alt="Terms of Service page" width="880" /></a>

#### Fake Call — `/fake-call`
Set a caller name, photo and background, pick an iPhone / Android / Simple call screen and a ringtone; at the chosen time a real-looking call screen appears so the user can leave an uncomfortable situation safely. No real call is placed. ✅

<a href="https://drive.google.com/file/d/1JFIgf6B30RR0ddKxv-HfLYzAXVFPAJ_k/view"><img src="https://drive.google.com/thumbnail?id=1JFIgf6B30RR0ddKxv-HfLYzAXVFPAJ_k&sz=w1280" alt="Fake Call page" width="880" /></a>

#### Schemes &amp; Rights — `/schemes-rights`
Government schemes and legal rights information for women. ✅

<a href="https://drive.google.com/file/d/1b045aXtQ5zMXKgN7lrxhrmMCwwRa-b70/view"><img src="https://drive.google.com/thumbnail?id=1b045aXtQ5zMXKgN7lrxhrmMCwwRa-b70&sz=w1280" alt="Schemes and Rights page" width="880" /></a>

#### Login — `/login`
Email + password login and Google sign-in option. Email login fully verified live. ✅

<a href="https://drive.google.com/file/d/139zqK7A2xmlFOkKs1Rz2I2fT4Zg8dCP_/view"><img src="https://drive.google.com/thumbnail?id=139zqK7A2xmlFOkKs1Rz2I2fT4Zg8dCP_&sz=w1280" alt="Login page" width="880" /></a>

#### Register — `/register`
New account registration. Verified live (201 response). ✅

<a href="https://drive.google.com/file/d/1J2rR2MOMDOzHRlXFomQjGrf8tHYMZUZh/view"><img src="https://drive.google.com/thumbnail?id=1J2rR2MOMDOzHRlXFomQjGrf8tHYMZUZh&sz=w1280" alt="Register page" width="880" /></a>

#### Forgot Password — `/forgot-password`
Password reset request page. ⚠️ The flow exists, but reset-email delivery to a real inbox is not verified yet.

<a href="https://drive.google.com/file/d/163USlDR30LvwKlsXgxfo970F8Yhfwgha/view"><img src="https://drive.google.com/thumbnail?id=163USlDR30LvwKlsXgxfo970F8Yhfwgha&sz=w1280" alt="Forgot Password page" width="880" /></a>

### Logged-in pages (user account)

#### Dashboard — `/dashboard`
The main screen after login: Emergency SOS card, "Who gets your SOS" trusted-contacts status, profile card, recent community reports and SOS history. ✅

<a href="https://drive.google.com/file/d/1NNdAL_sUcfDKhNUTYLAO0TJxS4ONN83m/view"><img src="https://drive.google.com/thumbnail?id=1NNdAL_sUcfDKhNUTYLAO0TJxS4ONN83m&sz=w1280" alt="Dashboard" width="880" /></a>

#### SOS Emergency Station — `/sos`
The **Hold for help** panel with Unsafe / Threat / Police modes, Call 112 button, Photo and Video evidence capture, Safe Trip and Contacts shortcuts, GPS status, guardians-being-contacted panel and emergency history logs. ✅

<a href="https://drive.google.com/file/d/1-XNQCAILavRdv8z5XTz0u8ITZhpDvIsr/view"><img src="https://drive.google.com/thumbnail?id=1-XNQCAILavRdv8z5XTz0u8ITZhpDvIsr&sz=w1280" alt="SOS Emergency Station" width="880" /></a>

#### Journey Share — `/journey`
Start a journey with a destination and an expected time (15–90 min or custom). A live tracking link is created for family; if arrival is not confirmed in time, trusted contacts are alerted automatically, even if the page is closed. ✅

<a href="https://drive.google.com/file/d/197HGKZ3IgjIS3Nn1X8lrVz4Wqouh6i0X/view"><img src="https://drive.google.com/thumbnail?id=197HGKZ3IgjIS3Nn1X8lrVz4Wqouh6i0X&sz=w1280" alt="Journey Share page" width="880" /></a>

#### Safety Map — `/map`
Live Leaflet + OpenStreetMap map of Lucknow (test location) with 254 incident reports, category filters (Harassment, Theft, Stalking, Poor Lighting, Unsafe Area, Road Issue, Police Stations, Hospitals), a live reports feed and layer toggles for incidents, safe places and community reports, plus GDACS / USGS / weather layers. ✅

<a href="https://drive.google.com/file/d/15NoIe742Wla80vrQtOFEDaITpfIIwA26/view"><img src="https://drive.google.com/thumbnail?id=15NoIe742Wla80vrQtOFEDaITpfIIwA26&sz=w1280" alt="Safety Map" width="880" /></a>

#### Safe Places — `/nearby`
Real nearby places with distances and Navigate buttons (Hazratganj Police Station 0.06 km and Jhalkari Bai Mahila Hospitals 0.12 km from the test location), distance filters from 5 to 50 km and category tabs. Listings are community map data (Geoapify / OpenStreetMap) and are labelled "not verified by SafeHer". ✅

<a href="https://drive.google.com/file/d/1rpeZVHus_Lm6ZuWtxnt-yRM0kGljXtM5/view"><img src="https://drive.google.com/thumbnail?id=1rpeZVHus_Lm6ZuWtxnt-yRM0kGljXtM5&sz=w1280" alt="Safe Places page" width="880" /></a>

#### Report Incident — `/report-incident`
Report an unsafe area or incident with category, description, photo and map pin. Reports feed the community reports and the safety map. ✅

<a href="https://drive.google.com/file/d/1UfuB0hAgOZ5Pjl1JAyJgtFORdUU9r5Bi/view"><img src="https://drive.google.com/thumbnail?id=1UfuB0hAgOZ5Pjl1JAyJgtFORdUU9r5Bi&sz=w1280" alt="Report Incident page" width="880" /></a>

#### AI Agent — `/ai`
The SafeHer AI Agent: safety guidance chat showing **GEMINI ACTIVE**, voice replies, an "Enable AI Location" option, and the ability to perform app tasks (add a guardian, start a journey, send an SOS) after the user confirms in chat. It clearly states it is not an emergency service and to call 112 in an emergency. ✅

<a href="https://drive.google.com/file/d/1EkWLVGg3OiagpIEt5A7FddDm7jnRBj-J/view"><img src="https://drive.google.com/thumbnail?id=1EkWLVGg3OiagpIEt5A7FddDm7jnRBj-J&sz=w1280" alt="AI Agent page" width="880" /></a>

#### Guardian Center — `/guardian`
Trusted contacts management and the guardian monitoring view. The monitoring view is empty until someone adds you as their guardian, which is why the test account shows no wards. ✅

<a href="https://drive.google.com/file/d/1QPV-0uRBN-yK_CFF7SnoRssPnAwR0FGp/view"><img src="https://drive.google.com/thumbnail?id=1QPV-0uRBN-yK_CFF7SnoRssPnAwR0FGp&sz=w1280" alt="Guardian Center page" width="880" /></a>

#### Profile — `/profile`
Account details, phone status and edit profile. ✅

<a href="https://drive.google.com/file/d/1ZVB6DTaMMmSvNzYTRQ6CRAKogVe60eKm/view"><img src="https://drive.google.com/thumbnail?id=1ZVB6DTaMMmSvNzYTRQ6CRAKogVe60eKm&sz=w1280" alt="Profile page" width="880" /></a>

#### Settings — `/settings`
Theme, notification preferences (guardian/SOS alerts, system updates, email digest) and account settings. ✅

<a href="https://drive.google.com/file/d/11izhlzuVXQy5NiHSP8fwIaiSFNRR-Ox-/view"><img src="https://drive.google.com/thumbnail?id=11izhlzuVXQy5NiHSP8fwIaiSFNRR-Ox-&sz=w1280" alt="Settings page" width="880" /></a>

#### Admin Dashboard — `/admin` (admin role only)
⚠️ Exists and is role-protected, with admin APIs for stats, users, guardians, reports and SOS logs. Not screenshot-tested because no admin test account was used.

---

## What works (verified live, 7 Dec 2026)

| # | Feature | Evidence |
|---|---------|----------|
| 1 | Website loads | safeher.live HTTP 200 on all 29 routes; new UI bundle live |
| 2 | Register | API returned 201 "Registration successful" (29 Nov); register page live |
| 3 | Login (email + password) | Browser login with the QA account reached the dashboard and every protected page on 7 Dec; wrong password returns a clean 401 |
| 4 | SOS trigger | API 201, alert saved with location, battery level and **alert type** |
| 5 | SOS alert types | Unsafe / Threat / Police mode is saved with the alert and shown in history |
| 6 | SOS active + resolve ("I'm Safe") | Active alert visible via API; resolve returned 200; history shows the alert as resolved |
| 7 | Hold-for-help UI | 2-second press-and-hold with progress ring, per-mode colours, Call 112 button, Photo/Video capture, live timer + radar + "Alert sent" screen after triggering |
| 8 | Safety Map | OpenStreetMap tiles render cleanly (the old CARTO watermark issue is gone); 254 incident reports with category filters and a live feed around Lucknow |
| 9 | Safe Places (Nearby page) | Real places with distances (police 0.06 km, hospital 0.12 km from the test location), 5–50 km filters, Navigate buttons |
| 10 | Safe places (backend API) | Lucknow map area returned **113 real places** (80 hospitals, 15 police, 11 fuel, 7 pharmacies) with real names in ~2 seconds (29 Nov) |
| 11 | Weather layer | Real current weather returned, no API key needed |
| 12 | GDACS disaster alerts | 40 real disaster events (earthquake, flood, drought, wildfire…) as GeoJSON |
| 13 | USGS earthquake layer | 74 real earthquake features |
| 14 | Guardians / trusted contacts | API responds; page shows "X of 5 people will be alerted" with masked phone numbers |
| 15 | Journey Share | Journey page live; timed journeys with public tracking links and automatic time-up alerts to contacts (server-side) |
| 16 | Notifications | API responds 200 |
| 17 | Incident reporting + community reports | APIs respond; 254 reports visible on the live map |
| 18 | AI Agent | Chat API responds 200 and keeps history; the live page shows GEMINI ACTIVE and offers confirm-in-chat actions and voice replies |
| 19 | Fake Call | Setup page live with caller name/photo/background, 3 call-screen styles and ringtone options |
| 20 | Guest SOS (no account) | WhatsApp / siren / helpline actions work fully in the browser, no backend needed |
| 21 | Missing Women dashboard | Verified official statistics (MHA/NCRB, 2019–2021) render with state-wise views and the Zero FIR notice |
| 22 | Profile, Settings pages | Load and work for logged-in users |

## What does NOT work / partial (honest list)

| # | Item | Status | Detail |
|---|------|--------|--------|
| 1 | NASA FIRMS fire layer on the map | ❌ | Needs a free NASA FIRMS MAP_KEY, which can only be created with the project owner's own NASA account signup. The API honestly returns "API key not configured" and shows no fake fire data. |
| 2 | Email delivery (verification mail, password-reset mail, SOS email to guardians) | ⚠️ | The mail code (Nodemailer/SMTP) exists, but delivery to a real inbox was **not verified** in testing. Until SMTP credentials on the server are confirmed, treat email as unproven. In-app notifications for SOS do get created. |
| 3 | SMS / WhatsApp auto-alerts to guardians | ⚠️ | SOS creates in-app notifications and email attempts. There is no paid SMS gateway integrated; the Guest SOS WhatsApp share works because it opens the user's own WhatsApp. |
| 4 | Direct police alerting | ❌ | SafeHer cannot dispatch police. The app gives a one-tap **Call 112** button instead, and says so honestly. |
| 5 | Per-contact alert ON/OFF toggle | ❌ | All added guardians are alerted; the backend has no per-contact toggle field, so no fake toggle is shown. |
| 6 | Admin dashboard | ⚠️ | Exists (`/admin`, role-protected, admin APIs for stats/users/guardians/reports/SOS logs). Not screenshot-tested because no admin test account was used. |
| 7 | Google sign-in | ⚠️ | The `/auth/google` endpoint and button exist; a full live Google login round-trip was not re-tested. Email login is fully verified. |
| 8 | Safe places speed on a cold server | ⚠️ | First request after the free server sleeps can take longer (server wake-up + map data fetch). Results are then cached. |
| 9 | Push notifications | ❌ | No web-push/FCM integration. Notifications are in-app only. |
| 10 | Native mobile app | ❌ | SafeHer is an installable web app (PWA) only; there is no Android/iOS store app. |
| 11 | Missing Women district GIS map | ❌ | A district-level interactive map is planned for a future version; the page says so itself. The statistics tables and charts on the same page work. |
| 12 | Nearby page without GPS | ⚠️ | With no GPS permission the page uses approximate IP location (can be a different city). On a phone with location allowed it uses real GPS. |

---

## Pages and routes

**Public**

| Route | Page | Status |
|-------|------|--------|
| `/` | Home | ✅ |
| `/guest-sos` | Guest SOS (no login) | ✅ |
| `/track/:token` | Public journey tracking | ✅ |
| `/fake-call` | Fake Call | ✅ |
| `/schemes-rights` | Schemes &amp; Rights | ✅ |
| `/missing-women` | Missing Women &amp; Children dashboard | ✅ |
| `/reports` | Community reports | ✅ |
| `/awareness` | Awareness Hub | ✅ |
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
| `/dashboard` | Dashboard | ✅ |
| `/sos` | SOS Emergency Station | ✅ |
| `/journey` | Journey Share | ✅ |
| `/map` | Live safety map | ✅ (fire layer ❌) |
| `/nearby` | Nearby safe places | ✅ |
| `/report-incident` | Report an incident | ✅ |
| `/ai` | AI Agent | ✅ |
| `/guardian` | Guardian Center / trusted contacts | ✅ |
| `/profile` | Profile | ✅ |
| `/settings` | Settings | ✅ |
| `/admin` | Admin dashboard (admin role only) | ⚠️ not screenshot-tested |

## How the SOS flow works

1. The user picks a mode: **Unsafe** (pink), **Threat** (amber) or **Police** (blue).
2. She presses and **holds the button for 2 seconds**. The ring fills with a percentage; releasing early cancels, so a pocket touch cannot fire an alert.
3. On completion the app sends `POST /api/sos/trigger` with live GPS coordinates, battery level and the alert type.
4. The backend saves the alert, creates notifications for all her guardians and attempts email alerts.
5. The screen switches to the active-alert view: live timer, radar card, GPS accuracy and update time, and a green "Alert sent to N contacts" card.
6. **Call 112** stays one tap away the whole time, and Photo / Video evidence capture is on the same screen.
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

**Journeys** — `/journeys`
Start and manage timed journeys, public tracking by token, arrival confirmation and automatic time-up alerts.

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

**News** — served under `/api` by the news routes module.

**System**
`GET /health` · `GET /status` (database connection state)

Protected routes use JWT access tokens with a rotating refresh-token cookie; passwords are hashed with bcrypt.

## Tech stack

- **Frontend:** React 18 + Vite, Tailwind CSS, React Router, Leaflet + react-leaflet + marker clustering (map), Framer Motion, Lucide icons, Axios, React Hook Form, React Hot Toast, React Markdown, Sentry.
- **Backend:** Node.js + Express, MongoDB + Mongoose, JWT (access + refresh), bcrypt, Multer + Cloudinary (photo/avatar uploads), Nodemailer, express-validator, Helmet, CORS, rate limiting, Mongo sanitization, XSS cleaner, Winston logging.
- **Hosting:** Render — static site for the frontend (safeher.live) and a web service for the backend; MongoDB Atlas database. Push to GitHub `main` auto-deploys both services.
- **AI:** Google Gemini (`@google/generative-ai`, when `GEMINI_API_KEY` is set) with a built-in rule-based safety fallback.

## Live data sources

| Data | Source | Key needed |
|------|--------|-----------|
| Map tiles | OpenStreetMap | No |
| Safe places | Geoapify + OpenStreetMap Overpass API (backend races public mirrors; first non-empty answer wins) | No |
| Disasters | GDACS (gdacsapi, per-event-type merge) | No |
| Earthquakes | USGS GeoJSON feed | No |
| Weather | Open-Meteo, wttr.in fallback | No |
| Fire detections | NASA FIRMS | **Yes — not configured** |
| Missing women stats | Verified statistics file shipped in the frontend (MHA/NCRB) | n/a (static) |

## Run it locally

```bash
# 1. Clone
git clone https://github.com/iamartya15/SafeHer.git
cd SafeHer

# 2. Install everything (backend + frontend)
npm run install:all

# 3. Configure the backend: create backend/.env (see Environment variables below)

# 4. Run both in dev mode
npm run dev          # backend (nodemon, port 5000) + frontend (Vite)
# or separately:
npm run dev:backend
npm run dev:frontend

# 5. Production build of the frontend
npm run build:frontend
```

## Environment variables

Backend (Render / `backend/.env`): `MONGODB_URI`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `GEMINI_API_KEY` (optional, AI falls back without it), Cloudinary settings for uploads, SMTP settings for mail (delivery unverified), `NASA_FIRMS_KEY` (**missing** — fire layer off).

## Test accounts created during QA

Throwaway QA accounts exist in the production database from live testing (`safeherqa2911@gmail.com` and `safeherqa.deploy2911@gmail.com`). They hold no real user data and can be deleted from the admin panel or database at any time. The screenshots in this README were taken with the second account.

---

## Author

**Amartya Kushwaha** — B.Tech CSE (AI &amp; ML), R.R. Institute of Modern Technology, Lucknow.
GitHub: [@iamartya15](https://github.com/iamartya15) · Live project: [safeher.live](https://safeher.live)

---

*Screenshots, GIFs and the walkthrough video in this README were captured from the live site on 7 December 2026 and are hosted in a [public Google Drive folder](https://drive.google.com/drive/folders/1vBpXhjmf3UOngDF-5WEWxfmetcnwPNBW) because this repository's upload path does not accept image binaries; the files are also kept with the project docs. Feature status was verified against the live site and API; anything not verified is marked ⚠️ or ❌ above instead of being claimed as working.*
