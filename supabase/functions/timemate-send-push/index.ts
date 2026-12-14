import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";

const encoder = new TextEncoder();
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-timemate-dispatch-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" }
  });
}

function constantTimeEqual(a: string, b: string) {
  if (!a || !b || a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return mismatch === 0;
}

function base64Url(bytes: Uint8Array) {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function encodeJson(value: unknown) {
  return base64Url(encoder.encode(JSON.stringify(value)));
}

function privateKeyBytes(pem: string) {
  const body = pem
    .replace(/-----BEGIN PRIVATE KEY-----/g, "")
    .replace(/-----END PRIVATE KEY-----/g, "")
    .replace(/\s+/g, "");
  const binary = atob(body);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

async function getGoogleAccessToken(serviceAccount: Record<string, string>) {
  const tokenUrl = "https://oauth2.googleapis.com/token";
  const now = Math.floor(Date.now() / 1000);
  const header: Record<string, string> = { alg: "RS256", typ: "JWT" };
  if (serviceAccount.private_key_id) header.kid = serviceAccount.private_key_id;

  const claims = {
    iss: serviceAccount.client_email,
    scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: tokenUrl,
    iat: now,
    exp: now + 3600
  };
  const unsigned = encodeJson(header) + "." + encodeJson(claims);
  const key = await crypto.subtle.importKey(
    "pkcs8",
    privateKeyBytes(serviceAccount.private_key),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = new Uint8Array(await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    key,
    encoder.encode(unsigned)
  ));
  const assertion = unsigned + "." + base64Url(signature);

  const response = await fetch(tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion
    })
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.access_token) {
    throw new Error("Google OAuth token request failed: " + JSON.stringify(result).slice(0, 900));
  }
  return String(result.access_token);
}

async function recordDelivery(supabase: any, values: Record<string, unknown>) {
  const { error } = await supabase
    .from("timemate_push_delivery_logs")
    .upsert(values, { onConflict: "notification_id,push_token_id" });
  if (error) console.error("Could not save push delivery log:", error.message);
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  const expectedSecret = Deno.env.get("TIMEMATE_PUSH_DISPATCH_SECRET") || "";
  const providedSecret = request.headers.get("x-timemate-dispatch-secret") || "";
  if (!constantTimeEqual(expectedSecret, providedSecret)) {
    return jsonResponse({ error: "Unauthorized push dispatch" }, 401);
  }

  const serviceAccountText = Deno.env.get("FIREBASE_SERVICE_ACCOUNT_JSON") || "";
  if (!serviceAccountText) {
    return jsonResponse({ error: "FIREBASE_SERVICE_ACCOUNT_JSON secret is not configured" }, 503);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ error: "Supabase service environment is incomplete" }, 503);
  }

  let payload: { notification_id?: string };
  try {
    payload = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON body" }, 400);
  }
  const notificationId = String(payload.notification_id || "");
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(notificationId)) {
    return jsonResponse({ error: "A valid notification_id is required" }, 400);
  }

  let serviceAccount: Record<string, string>;
  try {
    serviceAccount = JSON.parse(serviceAccountText);
  } catch {
    return jsonResponse({ error: "FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON" }, 503);
  }
  if (!serviceAccount.project_id || !serviceAccount.client_email || !serviceAccount.private_key) {
    return jsonResponse({ error: "Firebase service account is missing project_id, client_email or private_key" }, 503);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });

  const { data: notification, error: notificationError } = await supabase
    .from("timemate_notifications")
    .select("id,user_id,title,message,type")
    .eq("id", notificationId)
    .maybeSingle();
  if (notificationError) return jsonResponse({ error: notificationError.message }, 500);
  if (!notification) return jsonResponse({ error: "Notification not found" }, 404);

  const { data: tokens, error: tokenError } = await supabase
    .from("timemate_push_tokens")
    .select("id,token,platform")
    .eq("user_id", notification.user_id)
    .eq("is_active", true)
    .limit(100);
  if (tokenError) return jsonResponse({ error: tokenError.message }, 500);
  if (!tokens?.length) return jsonResponse({ sent: 0, failed: 0, skipped: 0, reason: "No active devices" });

  const { data: previousLogs, error: logError } = await supabase
    .from("timemate_push_delivery_logs")
    .select("push_token_id,status")
    .eq("notification_id", notificationId);
  if (logError) return jsonResponse({ error: logError.message }, 500);

  const alreadySent = new Set((previousLogs || [])
    .filter((item: any) => item.status === "sent")
    .map((item: any) => item.push_token_id));
  const pendingTokens = tokens.filter((item: any) => !alreadySent.has(item.id));
  if (!pendingTokens.length) {
    return jsonResponse({ sent: 0, failed: 0, skipped: tokens.length, reason: "Already delivered" });
  }

  let accessToken: string;
  try {
    accessToken = await getGoogleAccessToken(serviceAccount);
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : "Google authentication failed" }, 502);
  }

  const publicUrl = (Deno.env.get("TIMEMATE_PUBLIC_URL") || "https://timemate-site.ravat0035.workers.dev").replace(/\/+$/g, "");
  let sent = 0;
  let failed = 0;

  for (const device of pendingTokens) {
    const fcmResponse = await fetch(
      "https://fcm.googleapis.com/v1/projects/" + encodeURIComponent(serviceAccount.project_id) + "/messages:send",
      {
        method: "POST",
        headers: {
          Authorization: "Bearer " + accessToken,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          message: {
            token: device.token,
            notification: {
              title: notification.title || "TimeMate",
              body: notification.message || "You have a new update."
            },
            data: {
              notification_id: String(notification.id),
              type: String(notification.type || "general"),
              url: "/"
            },
            webpush: {
              fcm_options: { link: publicUrl + "/" },
              notification: {
                icon: "/icons/icon-192.svg",
                badge: "/icons/icon-192.svg",
                tag: "timemate-" + notification.id,
                renotify: false
              }
            }
          }
        })
      }
    );

    const fcmResult = await fcmResponse.json().catch(() => ({}));
    if (fcmResponse.ok) {
      sent++;
      await recordDelivery(supabase, {
        notification_id: notificationId,
        push_token_id: device.id,
        status: "sent",
        response_status: fcmResponse.status,
        sent_at: new Date().toISOString(),
        error_message: null
      });
    } else {
      failed++;
      const errorText = JSON.stringify(fcmResult).slice(0, 1200);
      const isInvalidToken = errorText.includes("UNREGISTERED") || errorText.includes("INVALID_ARGUMENT") || fcmResponse.status === 404;
      await recordDelivery(supabase, {
        notification_id: notificationId,
        push_token_id: device.id,
        status: "failed",
        response_status: fcmResponse.status,
        error_message: errorText
      });
      if (isInvalidToken) {
        await supabase.from("timemate_push_tokens")
          .update({ is_active: false, updated_at: new Date().toISOString() })
          .eq("id", device.id);
      }
    }
  }

  return jsonResponse({ sent, failed, skipped: alreadySent.size });
});
