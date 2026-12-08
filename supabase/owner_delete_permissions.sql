-- TimeMate: allow members to withdraw their own companion application
-- and let the verified Owner remove application records.
-- Account deletion is handled by the protected Edge Function, never by browser-side service keys.

BEGIN;

-- Table-level permission is required in addition to an RLS DELETE policy.
GRANT DELETE ON TABLE public.companion_profiles TO authenticated;

DROP POLICY IF EXISTS "timemate_users_delete_own_companion_application"
ON public.companion_profiles;

CREATE POLICY "timemate_users_delete_own_companion_application"
ON public.companion_profiles
FOR DELETE
TO authenticated
USING (user_id = auth.uid());

DROP POLICY IF EXISTS "timemate_admin_delete_companion_applications"
ON public.companion_profiles;

CREATE POLICY "timemate_admin_delete_companion_applications"
ON public.companion_profiles
FOR DELETE
TO authenticated
USING (public.timemate_is_admin());

COMMIT;
