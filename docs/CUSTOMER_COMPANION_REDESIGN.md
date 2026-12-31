# TimeMate Customer and Companion Experience Redesign

Status: implementation baseline and acceptance criteria
Scope: customer-facing and companion-facing product experience only.
Protected scope: Owner/Admin Dashboard, admin authorization, Supabase schema/data, payment secrets, payment records, payout records, and existing customer/companion records must remain unchanged unless a separately reviewed migration is explicitly approved.

## Product direction
- Keep the existing TimeMate application, repository, authentication, Supabase project, and deployment.
- Build two clearly separated experiences inside the existing application: Customer and Companion. Do not create a second backend or duplicate accounts/tables.
- Preserve the existing account role-switch capability where supported: one person may use Customer and Companion roles from the same account, with a clear role switch and role-specific navigation. Never silently change a user's role.
- Keep the public marketing/home experience intact unless a specific customer-flow improvement is required.
- Keep the Owner/Admin Dashboard visually and functionally untouched.

## Customer experience
1. Home: clear search entry, discovery categories, recommended/nearby approved companions, and concise help text.
2. Search: country/city, availability, language, activity/interests, rating, and price filters; useful empty/loading/error states.
3. Companion profile: approved and active profiles only; photos, introduction, languages, interests, availability, rate and currency, reviews, safety/report controls.
4. Booking: timezone-aware date/time selection, duration, itemized price preview, clear cancellation terms, confirmation before payment/request. Server/database remains authoritative for totals and booking state.
5. Bookings: upcoming, active, completed, cancelled/rejected; clear status, details, next action and support path.
6. Chat: only permitted booking participants; retain current security gates; readable message states, attachments/voice if already supported, report/block and notification preferences.
7. Payments: show verified payment state and receipts/history only from existing trusted payment records; never fabricate balances or success states.
8. Profile/settings: simple profile editing, language, notification/privacy controls, help and logout.

## Companion experience
1. Home/dashboard: actionable pending requests, today's schedule, confirmed bookings, and verified earnings summaries; no invented financial values.
2. Requests: booking details, customer-safe information, accept/reject actions with clear confirmation and status feedback.
3. Schedule: availability and timezone controls, calendar, unavailable dates and online/offline state.
4. Earnings: gross, platform commission, net, pending/paid and payout history only when backed by existing trusted data; do not change payout calculations or payment logic in a visual redesign.
5. Profile: professional introduction, photo, languages, interests/activities, country/city, pricing, verification and approval state.
6. Chat/notifications: secure booking-linked conversations and clear booking/payment notifications.
7. Reviews/safety: read reviews, respond only if existing supported workflow allows, report/block and account support.

## Usability and accessibility
- Mobile-first responsive layouts, with desktop support; thumb-friendly controls and compact bottom navigation on mobile.
- Plain labels, consistent icons, visible primary action, minimal steps, helpful empty/loading/error states, and no hidden critical actions.
- Accessible contrast, keyboard navigation, visible focus, semantic labels, and touch targets around 44px.
- Keep English/Hindi language support and existing language preference behavior; do not claim full translation for languages without reviewed dictionaries.
- Avoid disruptive page jumps; preserve in-progress form input and user navigation where safe.

## Security and data invariants
- 18+ eligibility and server-side enforcement remain mandatory.
- Only approved, non-suspended companions are discoverable.
- Do not weaken RLS, RPC checks, booking participant checks, chat gates, storage policies, or admin authorization.
- Do not expose service-role credentials or payment secrets in the client.
- Do not alter existing payment provider integration, webhook behavior, commission rules, payout state, or financial records.
- Do not run destructive SQL, mass updates, or account/data cleanup as part of this redesign.
- Any schema change requires live-schema inspection, a backward-compatible migration, explicit review, and a separate deployment/test step.

## Admin dashboard protection
- Treat Owner/Admin Dashboard components, styles, routes, RPC calls, and data queries as a protected area.
- Do not modify owner-dashboard.css or admin dashboard sections as part of customer/companion work.
- If shared components are needed, add scoped variants rather than changing admin defaults.
- Compare the protected files/sections before and after each change.

## Delivery sequence
1. Baseline audit: map route/state branches in App.jsx; identify exact customer, companion, shared, and admin sections; inspect current build and deployed behavior.
2. Customer UX implementation in isolated components/styles, preserving existing Supabase calls and contracts.
3. Companion UX implementation in isolated components/styles, preserving existing Supabase calls and contracts.
4. Cross-role, mobile, accessibility, and error-state pass.
5. Regression verification: auth, profile, companion approval visibility, booking lifecycle, chat access, notifications, payment display, and admin dashboard unchanged.
6. Build and deploy only after checks pass; report exact commit, build result, deployment result, and any manual tests still required.

## Acceptance criteria
- Customer can discover an approved companion, inspect details, request a booking, see truthful status, and access permitted chat without confusion.
- Companion can maintain profile/availability, process booking requests, view schedule and truthful earnings/payout information.
- Role switching does not create duplicate profiles or lose data.
- Existing user records, bookings, messages, payment records, and payout records remain intact.
- Admin dashboard and its protected behavior remain unchanged.
- No claims of live-ready until build, security-sensitive regression checks, and live smoke tests have actually passed.
