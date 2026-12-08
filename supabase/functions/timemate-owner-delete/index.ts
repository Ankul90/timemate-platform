import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function reply(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply({ error: "Method not allowed." }, 405);

  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) {
      return reply({ error: "Sign in as the Owner first." }, 401);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !anonKey || !serviceRoleKey) {
      return reply({ error: "Server configuration is incomplete. Set Supabase URL, anon key and service role key as Edge Function secrets." }, 500);
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: userData, error: userError } = await userClient.auth.getUser();
    if (userError || !userData.user) return reply({ error: "Your session is invalid. Sign in again." }, 401);

    const { data: allowed, error: adminError } = await userClient.rpc("timemate_is_admin");
    if (adminError || allowed !== true) return reply({ error: "Owner permission required." }, 403);

    const body = await req.json();
    const action = body?.action;
    const recordId = body?.recordId;
    if (typeof recordId !== "string" || !recordId.trim()) {
      return reply({ error: "A valid record ID is required." }, 400);
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    if (action === "delete_application") {
      const { data: application, error: appError } = await admin
        .from("companion_profiles")
        .select("id")
        .eq("id", recordId)
        .maybeSingle();
      if (appError) throw appError;
      if (!application) return reply({ error: "Companion application not found." }, 404);

      const { count, error: bookingError } = await admin
        .from("bookings")
        .select("id", { count: "exact", head: true })
        .eq("companion_id", recordId);
      if (bookingError) throw bookingError;
      if ((count || 0) > 0) {
        return reply({ error: "This companion has booking history. The application cannot be deleted without damaging booking records." }, 409);
      }

      const { error: deleteError } = await admin
        .from("companion_profiles")
        .delete()
        .eq("id", recordId);
      if (deleteError) throw deleteError;
      return reply({ success: true, message: "Companion application deleted." });
    }

    if (action === "delete_user") {
      if (recordId === userData.user.id) {
        return reply({ error: "You cannot delete the Owner account currently in use." }, 400);
      }

      const { data: targetAdmin, error: targetAdminError } = await admin
        .from("timemate_admins")
        .select("user_id")
        .eq("user_id", recordId)
        .maybeSingle();
      if (targetAdminError) throw targetAdminError;
      if (targetAdmin) return reply({ error: "Another Owner/admin account cannot be deleted from this screen." }, 403);

      const { data: companion, error: companionError } = await admin
        .from("companion_profiles")
        .select("id")
        .eq("user_id", recordId)
        .maybeSingle();
      if (companionError) throw companionError;

      const { count: customerBookings, error: customerBookingError } = await admin
        .from("bookings")
        .select("id", { count: "exact", head: true })
        .eq("customer_id", recordId);
      if (customerBookingError) throw customerBookingError;

      let companionBookings = 0;
      if (companion?.id) {
        const result = await admin
          .from("bookings")
          .select("id", { count: "exact", head: true })
          .eq("companion_id", companion.id);
        if (result.error) throw result.error;
        companionBookings = result.count || 0;
      }
      if ((customerBookings || 0) + companionBookings > 0) {
        return reply({ error: "This account has booking history. It cannot be permanently deleted until its booking records are safely handled." }, 409);
      }

      const { error: deleteUserError } = await admin.auth.admin.deleteUser(recordId);
      if (deleteUserError) throw deleteUserError;
      return reply({ success: true, message: "User account permanently deleted." });
    }

    return reply({ error: "Unsupported delete action." }, 400);
  } catch (error) {
    console.error("timemate-owner-delete:", error);
    return reply({ error: error instanceof Error ? error.message : "Delete request failed." }, 500);
  }
});
