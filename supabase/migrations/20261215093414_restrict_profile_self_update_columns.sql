-- Restrict signed-in users to safe, self-service profile columns.
-- Row ownership remains enforced by the existing profiles RLS policies.
BEGIN;

REVOKE UPDATE ON TABLE public.profiles FROM authenticated;

GRANT UPDATE (
  full_name,
  date_of_birth,
  city,
  avatar_url,
  updated_at,
  gender,
  bio,
  interests,
  looking_for,
  account_mode,
  country_code,
  region,
  timezone,
  preferred_currency,
  preferred_language
) ON TABLE public.profiles TO authenticated;

COMMIT;
