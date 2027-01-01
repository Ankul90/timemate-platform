import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
function reply(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply({ error: "Method not allowed." }, 405);
  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) return reply({ error: "Sign in first." }, 401);
    const url = Deno.env.get("SUPABASE_URL");
    const anon = Deno.env.get("SUPABASE_ANON_KEY");
    if (!url || !anon) return reply({ error: "Supabase function configuration is incomplete." }, 500);
    const client = createClient(url, anon, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: authData, error: authError } = await client.auth.getUser();
    if (authError || !authData.user) return reply({ error: "Your session is invalid. Sign in again." }, 401);
    const { data: admin, error: adminError } = await client.rpc("timemate_is_admin");
    if (adminError || admin !== true) return reply({ error: "Admin permission required." }, 403);

    const body = await req.json();
    const action = body?.action;
    const recordId = body?.recordId;
    if (typeof recordId !== "string" || !recordId.trim()) return reply({ error: "A valid record ID is required." }, 400);

    if (action === "delete_user") {
      const { data, error } = await client.rpc("timemate_management_archive_account", { p_user_id: recordId });
      if (error) throw error;
      return reply({ success: true, recycle_bin_id: data, message: "Account moved to Management Recycle Bin. Its Auth identity and history remain recoverable." });
    }

    if (action === "delete_application") {
      const { data, error } = await client.rpc("timemate_management_archive_companion", { p_companion_id: recordId });
      if (error) throw error;
      return reply({ success: true, recycle_bin_id: data, message: "Companion application moved to Management Recycle Bin." });
    }

    if (action === "set_user_status") {
      if (recordId === authData.user.id) return reply({ error: "You cannot disable the Owner account currently in use." }, 400);
      const enabled = body?.enabled === true;
      const { data: targetAdmin, error: targetError } = await client.from("timemate_admins").select("user_id").eq("user_id", recordId).maybeSingle();
      if (targetError) throw targetError;
      if (targetAdmin) return reply({ error: "Protected admin accounts cannot be disabled here." }, 403);
      const patch = enabled
        ? { is_active: true, disabled_at: null, disabled_by: null, disabled_reason: null, updated_at: new Date().toISOString() }
        : { is_active: false, disabled_at: new Date().toISOString(), disabled_by: authData.user.id, disabled_reason: "Disabled by authorized admin", updated_at: new Date().toISOString() };
      const { error } = await client.from("profiles").update(patch).eq("id", recordId);
      if (error) throw error;
      return reply({ success: true, message: enabled ? "User account re-enabled." : "User account disabled." });
    }

    return reply({ error: "Unsupported action." }, 400);
  } catch (error) {
    console.error("timemate-owner-delete:", error);
    return reply({ error: error instanceof Error ? error.message : "Request failed." }, 500);
  }
});
