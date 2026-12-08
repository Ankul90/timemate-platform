# TimeMate Project Status

Last reviewed: 2026-12-08
Repository: Ankul90/timemate-platform
Branch: main
Current reviewed App.jsx blob: a8ca82c30bb45d129ef5dd9eb2bb88e199fb86b4

## Product
TimeMate is an 18+ social companion and hourly booking platform. The minimum age is enforced in the signup UI. The platform is intended for customers to discover approved companions, request hourly bookings, and communicate after booking confirmation.

## Technology
- React 18 + Vite 6
- Supabase JS client
- Supabase Auth and Postgres
- Cloudflare Workers static assets via Wrangler
- PWA manifest and service worker
- lucide-react icons

## Repository structure reviewed
- src/App.jsx
- src/main.jsx
- src/style.css
- src/owner-dashboard.css
- src/config/timemate.js
- src/lib/supabase.js
- src/utils/helpers.js
- src/components/Common.jsx
- public/manifest.webmanifest
- public/sw.js
- wrangler.jsonc
- index.html

## Existing frontend workflows found in src/App.jsx
- Email/password signup and login
- Signup collects full name, date of birth and city; UI rejects users under 18
- Profile editing and profile photo upload
- Companion application submission and editing
- Companion application status display
- Public companion discovery limited to status = approved
- Booking creation with start/end time, location, notes and hourly-rate calculation
- Booking status updates
- Companion availability toggle
- Favorites
- Conversations and messages; private chat is gated on confirmed bookings
- Notifications and realtime notification refresh
- Admin access check through Supabase RPC timemate_is_admin
- Admin data loading for profiles, companion_profiles and bookings
- Admin approval/rejection/suspension of companion applications
- Owner dashboard sections for overview, users, companions and bookings
- Finance, payouts, countries/currencies, activities/categories, safety/verification, support and settings currently render as setup-pending placeholders

## Supabase objects referenced by the frontend
- profiles
- companion_profiles
- bookings
- timemate_notifications
- conversations
- messages
- favorites
- Storage bucket used for profile photos (confirm exact bucket in Supabase)
- RPC: timemate_is_admin

The repository currently does not contain a visible Supabase migrations/schema directory. Before changing database workflows, inspect the live Supabase schema, RLS policies, triggers, RPC definitions and storage policies. Never assume a table column or policy based only on frontend code.

## Environment
Frontend expects:
- VITE_SUPABASE_URL
- VITE_SUPABASE_ANON_KEY

Never commit Supabase service-role keys, secret keys, passwords, or other private credentials.

## PWA / deployment
- Service worker registered from src/main.jsx
- public/manifest.webmanifest references public/icons/icon-192.svg and icon-512.svg
- Wrangler assets directory is ./dist
- Wrangler app name: timemate-site
- SPA fallback configured

## Recommended next development sequence
1. Inspect the live Supabase schema and security policies for every table used by the app.
2. Verify admin authorization is enforced by database policies/RPC, not merely by hiding frontend UI.
3. Test signup/profile creation, companion application, owner approval and public listing end-to-end.
4. Test booking constraints and ensure booking participants alone can read/update allowed fields.
5. Test confirmed-booking chat access and notification policies.
6. Implement owner modules one at a time, starting with platform settings and safety/verification only after their schema and business rules are agreed.
7. Connect payment provider only after choosing provider, commission model, payout rules and compliance requirements.
8. Test PWA install, icon assets, offline behavior and production deployment.

## Important safety rules
- TimeMate is 18+ only. Keep age checks on the server/database as well as the UI.
- Companion profiles must not appear publicly until approved and not suspended.
- Do not trust client-supplied booking totals or payment status; calculate/validate them server-side.
- Do not enable private chat before booking confirmation.
- Do not add fake revenue, payment, identity-verification or payout data.
- Do not expose service-role credentials in frontend code.
- Preserve existing records when changing foreign keys or account deletion behavior.

## Current code review notes
- src/App.jsx is approximately 2,857 lines (reviewed on 2026-12-08).
- src/lib/supabase.js throws if either required Vite environment variable is missing.
- Admin dashboard currently labels finance and several operational modules as setup pending; this is intentional and avoids displaying fake metrics.
