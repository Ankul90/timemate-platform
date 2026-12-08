-- TimeMate booking and conversation security hardening
-- Review this migration before running it in Supabase SQL Editor.
-- This script replaces permissive INSERT/UPDATE policies for these flows.
-- It does not alter existing booking or conversation rows.

BEGIN;

-- Remove duplicate/permissive booking INSERT policies.
DROP POLICY IF EXISTS "Customers can create bookings" ON public.bookings;
DROP POLICY IF EXISTS "timemate_users_create_own_bookings" ON public.bookings;

CREATE POLICY "timemate_create_valid_booking"
ON public.bookings
FOR INSERT
TO authenticated
WITH CHECK (
  customer_id = auth.uid()
  AND status = 'pending'
  AND start_time > now()
  AND end_time > start_time
  AND total_amount > 0
  AND EXISTS (
    SELECT 1
    FROM public.companion_profiles cp
    WHERE cp.id = bookings.companion_id
      AND cp.status = 'approved'
      AND cp.is_available = true
      AND cp.user_id <> auth.uid()
  )
);

-- Remove duplicate SELECT policy that compares a profile ID to auth.uid().
DROP POLICY IF EXISTS "timemate_users_view_own_bookings" ON public.bookings;

-- Replace booking UPDATE policy with participant-only access.
DROP POLICY IF EXISTS "timemate_booking_participants_update" ON public.bookings;

CREATE POLICY "timemate_booking_participants_update"
ON public.bookings
FOR UPDATE
TO authenticated
USING (
  customer_id = auth.uid()
  OR EXISTS (
    SELECT 1
    FROM public.companion_profiles cp
    WHERE cp.id = bookings.companion_id
      AND cp.user_id = auth.uid()
  )
)
WITH CHECK (
  customer_id = auth.uid()
  OR EXISTS (
    SELECT 1
    FROM public.companion_profiles cp
    WHERE cp.id = bookings.companion_id
      AND cp.user_id = auth.uid()
  )
);

-- Enforce exact allowed status transitions and prevent changing booking details.
CREATE OR REPLACE FUNCTION public.timemate_guard_booking_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $function$
DECLARE
  is_assigned_companion boolean;
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.customer_id IS DISTINCT FROM OLD.customer_id
     OR NEW.companion_id IS DISTINCT FROM OLD.companion_id
     OR NEW.start_time IS DISTINCT FROM OLD.start_time
     OR NEW.end_time IS DISTINCT FROM OLD.end_time
     OR NEW.total_amount IS DISTINCT FROM OLD.total_amount
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Booking details cannot be changed after creation';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.companion_profiles cp
    WHERE cp.id = OLD.companion_id
      AND cp.user_id = auth.uid()
  ) INTO is_assigned_companion;

  IF auth.uid() = OLD.customer_id THEN
    IF NEW.status <> 'cancelled'
       OR OLD.status NOT IN ('pending', 'confirmed') THEN
      RAISE EXCEPTION 'Customers may only cancel pending or confirmed bookings';
    END IF;
  ELSIF is_assigned_companion THEN
    IF NOT (
      (OLD.status = 'pending' AND NEW.status IN ('confirmed', 'rejected'))
      OR (OLD.status = 'confirmed' AND NEW.status = 'completed')
    ) THEN
      RAISE EXCEPTION 'Invalid companion booking status transition';
    END IF;
  ELSE
    RAISE EXCEPTION 'You are not a participant in this booking';
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS timemate_guard_booking_update ON public.bookings;
CREATE TRIGGER timemate_guard_booking_update
BEFORE UPDATE ON public.bookings
FOR EACH ROW
EXECUTE FUNCTION public.timemate_guard_booking_update();

-- Remove the broad conversation INSERT policy.
DROP POLICY IF EXISTS "Users can start conversations" ON public.conversations;
DROP POLICY IF EXISTS "timemate_create_confirmed_booking_conversation" ON public.conversations;

CREATE POLICY "timemate_create_confirmed_booking_conversation"
ON public.conversations
FOR INSERT
TO authenticated
WITH CHECK (
  booking_id IS NOT NULL
  AND participant_a = customer_id
  AND participant_b = companion_id
  AND participant_a <> participant_b
  AND (
    auth.uid() = customer_id
    OR auth.uid() = companion_id
  )
  AND EXISTS (
    SELECT 1
    FROM public.bookings b
    JOIN public.companion_profiles cp
      ON cp.id = b.companion_id
    WHERE b.id = conversations.booking_id
      AND b.status = 'confirmed'
      AND b.customer_id = conversations.customer_id
      AND cp.user_id = conversations.companion_id
  )
);

COMMIT;
