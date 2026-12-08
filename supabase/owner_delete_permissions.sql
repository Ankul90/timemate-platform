-- TimeMate: complete permissions for secure application and account deletion.
-- The Edge Function uses service_role only on the server. Never expose this key in the browser.

BEGIN;

-- Authenticated members may withdraw only their own companion application;
-- the Owner may delete any application through the owner dashboard.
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

-- The protected Edge Function checks admin membership and booking history
-- before deleting. Explicit table grants are required even when RLS is bypassed.
GRANT SELECT ON TABLE public.timemate_admins TO service_role;
GRANT SELECT, DELETE ON TABLE public.companion_profiles TO service_role;
GRANT SELECT ON TABLE public.bookings TO service_role;

COMMIT;
