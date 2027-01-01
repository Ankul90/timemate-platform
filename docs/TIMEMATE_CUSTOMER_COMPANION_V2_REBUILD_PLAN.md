# TimeMate Customer & Companion V2 Rebuild Plan

## Goal
Rebuild the Customer and Companion experiences from a clean, modular frontend while preserving the existing Admin/Owner Dashboard and its connection to the shared TimeMate backend.

## Non-negotiable preservation rules
- Do not delete, truncate, rename, or bulk-update production database tables or records.
- Preserve all existing user/auth accounts, profiles, companion applications, bookings, conversations, messages, reviews, notifications, payment records, payout records, commissions, and audit history.
- Preserve the current payment provider integration, webhook endpoints/secrets, payment verification, commission calculations, payout state transitions, and financial history.
- Do not weaken or bypass Supabase RLS, RPC authorization, storage policies, age checks, companion approval gates, or chat/booking access checks.
- Do not redesign, replace, or intentionally change the existing Admin/Owner Dashboard UI or behavior. Keep its existing entry point and data access stable.
- Keep the work on this rebuild branch until build, regression, security, and user acceptance checks pass. Do not deploy or merge to production as part of the rebuild preparation.

## Existing architecture baseline
- Existing React app entry is `src/main.jsx`; the main application is currently concentrated in a very large `src/App.jsx`.
- Existing Supabase client is `src/lib/supabase.js`.
- Existing Admin styling is in `src/owner-dashboard.css`; avoid changes to this file.
- Existing shared database and security migrations remain the source of truth. Do not add migrations until current schema, policies, triggers, and RPCs have been inspected.
- Existing account modes include customer, companion, and both. Keep a single account identity; do not create duplicate accounts when a user has both roles.
- Public signup remains Customer by default. Companion onboarding/application and Admin approval remain authoritative.

## New Customer experience
- Simple mobile-first home and navigation.
- Explore approved, available companions with clear profile, rate, timezone, and availability information.
- Booking flow: choose companion, date/time/timezone/duration, review price and cancellation terms, submit request/pay according to the existing payment flow.
- My Bookings: Pending, Upcoming, Active, Completed, Cancelled with clear status and history.
- Private Chat: authorized conversations only; text, images/files, voice notes, delivered/read receipts, safe upload and playback states.
- Wallet & Payments: payment history, receipts, refund status, and clear currency display.
- Notifications: booking, payment, chat, and voice-message events.
- Profile & Settings: account details, privacy, language (Hindi/English), notification preferences.
- Reviews & Ratings: eligible post-completion reviews and feedback.

## New Companion experience
- Simple mobile-first home and navigation.
- Profile setup and companion application/verification status; only approved companions appear in customer discovery.
- Booking Requests: view details and accept/reject through existing authorized backend rules.
- Schedule: upcoming and active bookings with timezone clarity.
- Private Chat: only authorized booking/connection conversations; text, files, voice notes, and read receipts.
- Earnings & Payments: transparent earnings, commission, payout status/history; no client-side financial authority.
- Reviews & Ratings: feedback and average rating.
- Profile, availability, safety, and notification settings.

## Shared customer-companion lifecycle
1. Customer discovers an approved and available companion.
2. Customer selects schedule, timezone, duration, and sees price/terms before confirming.
3. Booking is created using existing trusted backend/payment rules.
4. Companion receives a notification and accepts or rejects.
5. Both sides see the same server-authoritative booking status.
6. Authorized private chat is available according to existing security rules.
7. Completion is confirmed through the approved workflow.
8. Customer can submit an eligible review.
9. Payment, refund, commission, and payout records remain governed by existing backend logic and are visible in the relevant role views and Admin Dashboard.

## Rebuild architecture direction
- Separate role shells and pages into focused modules (Customer, Companion, shared components, data/service hooks).
- Keep authentication, account identity, Admin authorization, and shared Supabase client stable.
- Keep Admin rendering isolated and reuse the existing Admin implementation rather than recreating it.
- Use existing tables, columns, RPCs, and storage policies only after confirming their current definitions.
- Make loading, empty, error, offline, and permission-denied states explicit.
- Support responsive mobile and desktop layouts, English/Hindi, and accessible controls.
- Do not rely on localStorage as the source of truth for role permissions, booking/payment state, or authorization.

## Validation gates before removing old Customer/Companion UI
- Map current Admin entry point and all Admin dependencies; record a baseline and verify no Admin code/style changes.
- Inventory all existing tables, columns, RLS policies, triggers, RPCs, storage buckets/policies, Edge Functions, and payment/webhook paths used by current screens.
- Map each new screen/action to an existing secure backend operation.
- Build and lint successfully; test role routing for customer, companion, both, and Admin.
- Regression-test login/signup, companion approval, booking lifecycle, chat/media/voice, receipts/read states, notifications, payment/refund/payout views, and Admin Dashboard.
- Confirm no destructive SQL, no lost records, no unauthorized cross-user access, and no client-side financial status mutation.
- Only after parity and security checks pass, remove obsolete Customer/Companion UI modules. Keep shared backend utilities that remain in use.

## Current status
This document records the approved rebuild direction. It does not claim implementation, successful tests, or production readiness.
