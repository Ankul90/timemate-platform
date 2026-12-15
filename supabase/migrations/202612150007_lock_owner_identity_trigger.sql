-- Trigger-only owner identity guard must not be callable through PostgREST RPC.
revoke all on function public.timemate_protect_owner_identity() from public, anon, authenticated;