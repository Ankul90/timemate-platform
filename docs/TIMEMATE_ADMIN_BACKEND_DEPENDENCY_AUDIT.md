# TimeMate Customer & Companion V2 — Admin and Backend Dependency Audit

Audit date: 2027-01-01
Repository: Ankul90/timemate-platform
Branch: rebuild/customer-companion-v2
Supabase project: timemate-platform (qtiacarwhwhyjimynzol)

## Scope and safety
Read-only audit. No database rows, schemas, RLS policies, Storage objects, secrets, Edge Functions, production branch, or live deployment were changed. No old Customer/Companion code was deleted.

## Repository architecture
- React 18 / Vite 6 app using @supabase/supabase-js.
- src/App.jsx is 7,892 lines and currently contains authentication, shared data loading, customer/companion screens, chat, bookings, payments, staff workspace and Owner Dashboard.
- Supabase client is centralized in src/lib/supabase.js and requires VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.
- src/owner-dashboard.css is imported in App.jsx and styles the existing Owner Dashboard.
- RoleExperienceHome.jsx is only a role-specific landing/navigation component, not a complete separated Customer/Companion app.
- Owner Dashboard is rendered under activeTab === 'admin' and gated by isAdmin; staff workspace is separately rendered under activeTab === 'my-work' && isStaff.
- Owner Dashboard depends on the shared session/user, checkAdminAccess() calling timemate_is_admin, admin data loaders, platform settings/staff state and owner-dashboard.css.

## Supabase inventory
Project status ACTIVE_HEALTHY; PostgreSQL 17.12. 44 public tables were reported and all 44 have RLS enabled. Observed row counts:
- Identity: profiles 5; companion_profiles 1; companion_verification_submissions 5; timemate_admins 1.
- Bookings/reviews: bookings 3; reviews 0; favorites 0.
- Chat: conversations 2; messages 16; message_receipts 16; message_reactions 2; message_hidden_for_me 1; chat_typing_status 4; chat_user_preferences 1; chat_user_blocks 0; chat_reports 0.
- Social/connections: timemate_social_profiles 1; timemate_posts 0; timemate_post_likes 0; timemate_post_comments 0; timemate_connection_requests 2; timemate_connections 2; timemate_profile_access_requests 2.
- Finance: timemate_payment_orders 2; timemate_payment_events 1; timemate_booking_financials 1; timemate_wallet_ledger 3; timemate_wallet_payout_requests 1; timemate_companion_payouts 0; timemate_commission_settings 1; timemate_payout_fx_quotes 0; timemate_payout_provider_events 0.
- Platform/admin: timemate_platform_settings 1; timemate_notifications 24; timemate_admin_staff 1; timemate_admin_staff_permissions 17; timemate_admin_tasks 0; timemate_support_tickets 0; timemate_safety_reports 0; timemate_push_tokens 1; timemate_push_delivery_logs 3; timemate_auth_rate_limits 40.
- Reference data: timemate_country_catalog 251; timemate_country_timezones 424.
- 65 migrations are recorded in database history (2026-12-10 through 2026-12-25). Migration source folder needs reconciliation against this history before schema work.

## Backend and security contracts
- Booking INSERT policy checks customer ownership, initial pending status, future start, valid positive amount, and approved/available companion.
- Chat policies support confirmed-booking conversations and connected-user conversations; messages are restricted to active participants; receipts are recipient-scoped.
- Admin access uses timemate_is_admin(); staff access is permission-scoped.
- Financial visibility is restricted to booking participants/admin and authorized staff. Payment and payout RPCs remain authoritative.
- Existing security-definer RPC families cover admin checks, staff permissions, booking validation/completion, payment processing, wallet/payout requests, profile previews, chat search and push operations. Do not replace or weaken them during UI work.

## Storage and Edge Functions
Storage buckets: avatars (public), timemate-chat-media (private), timemate-companion-verification (private), timemate-social-media (public).
Active Edge Functions: timemate-ai, timemate-owner-delete, timemate-sms, timemate-create-payment-order, timemate-login-id-auth, timemate-send-push, timemate-verify-payment, timemate-razorpay-webhook, timemate-link-phone.
Do not rename, redeploy, disable or delete these as part of a front-end-only rebuild. Preserve Razorpay order creation, verification and webhook processing.

## Findings / risks
1. High coupling: Owner Dashboard and user experiences share a very large App.jsx. Rewriting it wholesale risks admin/auth/loaders.
2. RoleExperienceHome is not a full rebuild.
3. Supabase advisors reported 5 security findings and 2 performance findings; health advisor returned 0. Performance output includes multiple permissive RLS policy warnings across bookings, companion profiles, conversations, messages, profiles, finance, payouts and settings. This is not permission to delete policies; review separately.
4. Migration source reconciliation is needed before any schema change.
5. Build workflow push triggers include main, ui-final-review, quality-gate-20261218 and feature/customer-companion-experience, but not rebuild/customer-companion-v2. Add the new branch to CI before relying on push-triggered validation.
6. A successful build run was found for commit a8bde8cbfd15d2baa091f9301225ce9cd8c95f96. This does not establish that the current rebuild branch is covered or that production smoke tests passed.

## Safe implementation sequence
1. Keep rebuild isolated from production.
2. Add rebuild/customer-companion-v2 to CI and run a clean build.
3. Extract shared services/hooks from App.jsx without changing Supabase query behavior.
4. Isolate the existing Owner Dashboard by moving its exact JSX/dependencies with minimal changes; compare screenshots and run admin smoke tests.
5. Build new Customer and Companion modules on existing table/RPC contracts: discovery, bookings, chat/media/receipts, wallet/payment history, notifications, profile, verification and reviews.
6. Test the complete Customer↔Companion lifecycle and role switching with non-production accounts.
7. Only after parity/regression tests pass, remove obsolete Customer/Companion UI code. Keep shared backend services and all data.
8. No migrations, RLS edits, payment function changes or production deployment without separate review and verification.

## Conclusion
The Admin Dashboard can be preserved, but it is not currently independent: it is embedded in App.jsx and relies on shared state/services. Safest approach is minimal verified Admin isolation followed by modular Customer/Companion front ends on the existing backend. No destructive changes were made during this audit.
