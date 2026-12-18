import { createClient } from "npm:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") || "";
const NEWSLETTER_FROM = Deno.env.get("NEWSLETTER_FROM") || "";
const NEWSLETTER_REPLY_TO = Deno.env.get("NEWSLETTER_REPLY_TO") || "";

const adminDb = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" },
  });
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]!);
}

function unsubscribePage(message: string, success = true) {
  return new Response(`<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Désabonnement — KBEM TECHNOLOGY</title><body style="margin:0;background:#f3f7fc;font-family:Arial,sans-serif;color:#14233a;display:grid;min-height:100vh;place-items:center"><main style="max-width:520px;margin:24px;padding:36px;background:#fff;border:1px solid #e4eaf2;border-radius:18px;text-align:center;box-shadow:0 18px 50px #07132612"><h1 style="color:#071326">KBEM TECHNOLOGY</h1><p style="font-size:18px;line-height:1.7">${escapeHtml(message)}</p><p style="color:#637187">Vous pouvez vous réabonner à tout moment depuis notre site.</p><a href="https://kbem-technology.benkumala1.workers.dev/" style="display:inline-block;margin-top:12px;padding:13px 20px;background:#1677ff;color:white;text-decoration:none;border-radius:8px">Retour au site</a></main></body></html>`, {
    status: success ? 200 : 400,
    headers: { ...corsHeaders, "Content-Type": "text/html; charset=utf-8" },
  });
}

async function unsubscribe(token: string) {
  if (!token) return unsubscribePage("Le lien de désabonnement est incomplet.", false);
  const { data, error } = await adminDb
    .from("newsletter_subscribers")
    .update({ status: "unsubscribed", unsubscribed_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq("unsubscribe_token", token)
    .eq("status", "active")
    .select("id")
    .maybeSingle();
  if (error) return unsubscribePage("Une erreur est survenue. Veuillez réessayer plus tard.", false);
  if (!data) {
    const { data: existing } = await adminDb.from("newsletter_subscribers")
      .select("id").eq("unsubscribe_token", token).maybeSingle();
    return unsubscribePage(existing ? "Cette adresse est déjà désabonnée de la newsletter." : "Ce lien de désabonnement n'est pas valide.", !!existing);
  }
  return unsubscribePage("Votre désabonnement a bien été pris en compte.");
}

async function handleSubscribe(payload: Record<string, unknown>) {
  const email = String(payload.email || "").trim().toLowerCase();
  const fullName = String(payload.full_name || "").trim().slice(0, 120);
  if (payload.website) return json({ ok: true, message: "Merci pour votre inscription." });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "Veuillez saisir une adresse e-mail valide." }, 400);
  if (payload.consent !== true) return json({ error: "Votre consentement est nécessaire pour recevoir la newsletter." }, 400);

  const now = new Date().toISOString();
  const { error } = await adminDb.from("newsletter_subscribers").upsert({
    email,
    full_name: fullName || null,
    status: "active",
    unsubscribe_token: crypto.randomUUID(),
    consent_at: now,
    subscribed_at: now,
    unsubscribed_at: null,
    updated_at: now,
  }, { onConflict: "email" });
  if (error) return json({ error: "Impossible d'enregistrer votre abonnement pour le moment." }, 500);
  return json({ ok: true, message: "Votre abonnement à la newsletter KBEM TECHNOLOGY est confirmé. Merci !" });
}

async function handleSend(request: Request, payload: Record<string, unknown>) {
  const authHeader = request.headers.get("Authorization") || "";
  const jwt = authHeader.replace(/^Bearer\s+/i, "");
  if (!jwt) return json({ error: "Connexion administrateur requise." }, 401);

  const authClient = createClient(SUPABASE_URL, Deno.env.get("SUPABASE_ANON_KEY") || "", {
    global: { headers: { Authorization: `Bearer ${jwt}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: authError } = await authClient.auth.getUser(jwt);
  if (authError || !userData.user) return json({ error: "Session administrateur invalide." }, 401);

  const { data: profile } = await adminDb.from("profiles").select("role")
    .eq("id", userData.user.id).maybeSingle();
  if (profile?.role !== "admin") return json({ error: "Accès réservé aux administrateurs." }, 403);

  const campaignId = String(payload.campaign_id || "");
  if (!campaignId) return json({ error: "Campagne introuvable." }, 400);
  const { data: campaign, error: campaignError } = await adminDb
    .from("newsletter_campaigns").select("*").eq("id", campaignId).maybeSingle();
  if (campaignError || !campaign) return json({ error: "Campagne introuvable." }, 404);
  if (campaign.status === "sent" || campaign.status === "sending") {
    return json({ error: campaign.status === "sent" ? "Cette campagne a déjà été envoyée." : "Cette campagne est déjà en cours d'envoi." }, 409);
  }
  if (!RESEND_API_KEY || !NEWSLETTER_FROM) {
    await adminDb.from("newsletter_campaigns").update({ status: "failed" }).eq("id", campaignId);
    return json({ error: "Configuration e-mail incomplète : ajoutez RESEND_API_KEY et NEWSLETTER_FROM dans les secrets Supabase." }, 503);
  }

  const { data: subscribers, error: subscribersError } = await adminDb
    .from("newsletter_subscribers").select("id,email,full_name,unsubscribe_token")
    .eq("status", "active").order("created_at", { ascending: true });
  if (subscribersError) return json({ error: "Impossible de charger les abonnés." }, 500);
  if (!subscribers?.length) return json({ error: "Aucun abonné actif à contacter." }, 400);

  const { data: alreadySent, error: sentError } = await adminDb
    .from("newsletter_deliveries").select("subscriber_id")
    .eq("campaign_id", campaignId).eq("status", "sent");
  if (sentError) return json({ error: "Impossible de vérifier les envois précédents." }, 500);
  const sentIds = new Set((alreadySent || []).map((row: { subscriber_id: string }) => row.subscriber_id));
  const pendingSubscribers = subscribers.filter((subscriber: { id: string }) => !sentIds.has(subscriber.id));
  if (!pendingSubscribers.length) {
    await adminDb.from("newsletter_campaigns").update({
      status: "sent", total_recipients: subscribers.length, sent_count: subscribers.length,
      failed_count: 0, sent_at: new Date().toISOString(),
    }).eq("id", campaignId);
    return json({ ok: true, sent: subscribers.length, failed: 0 });
  }

  await adminDb.from("newsletter_campaigns").update({
    status: "sending", total_recipients: subscribers.length,
  }).eq("id", campaignId);

  let sentCount = sentIds.size;
  let failedCount = 0;
  const textBody = String(campaign.body || "");
  const htmlBody = escapeHtml(textBody).replace(/\r?\n/g, "<br>");
  const preview = escapeHtml(String(campaign.preview_text || ""));
  const subject = String(campaign.subject || "Actualités KBEM TECHNOLOGY");

  for (let offset = 0; offset < pendingSubscribers.length; offset += 100) {
    const batch = pendingSubscribers.slice(offset, offset + 100);
    const batchPayload = batch.map((subscriber: { id: string; email: string; full_name: string | null; unsubscribe_token: string }) => {
      const unsubscribeUrl = `${SUPABASE_URL}/functions/v1/newsletter?action=unsubscribe&token=${encodeURIComponent(subscriber.unsubscribe_token)}`;
      const greeting = subscriber.full_name ? `Bonjour ${escapeHtml(subscriber.full_name)},` : "Bonjour,";
      const html = `<div style="display:none;max-height:0;overflow:hidden;opacity:0">${preview}</div><div style="max-width:640px;margin:0 auto;padding:32px 22px;font-family:Arial,sans-serif;color:#14233a;line-height:1.7"><div style="padding:22px;background:#071326;color:#fff;border-radius:12px"><strong style="font-size:20px;letter-spacing:1px">KBEM TECHNOLOGY</strong><div style="color:#8fdcff;font-size:11px;letter-spacing:2px;margin-top:4px">IT MULTISERVICES COMPANY</div></div><p>${greeting}</p><h1 style="font-size:24px;color:#071326">${escapeHtml(subject)}</h1><div style="white-space:normal">${htmlBody}</div><hr style="border:0;border-top:1px solid #e4eaf2;margin:30px 0"><p style="font-size:12px;color:#637187">Vous recevez ce message parce que vous vous êtes abonné(e) à la newsletter de KBEM TECHNOLOGY.</p><p style="font-size:12px"><a href="${unsubscribeUrl}" style="color:#1677ff">Se désabonner de la newsletter</a></p></div>`;
      return {
        from: NEWSLETTER_FROM,
        to: [subscriber.email],
        subject,
        html,
        text: `${greeting}\n\n${subject}\n\n${textBody}\n\nSe désabonner : ${unsubscribeUrl}`,
        ...(NEWSLETTER_REPLY_TO ? { reply_to: NEWSLETTER_REPLY_TO } : {}),
        headers: {
          "List-Unsubscribe": `<${unsubscribeUrl}>`,
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        },
      };
    });

    const deliveryRows = batch.map((subscriber: { id: string }) => ({
      campaign_id: campaignId, subscriber_id: subscriber.id, status: "pending",
      provider_email_id: null, error_message: null, sent_at: null,
    }));
    const { error: deliveryError } = await adminDb.from("newsletter_deliveries")
      .upsert(deliveryRows, { onConflict: "campaign_id,subscriber_id" });
    if (deliveryError) {
      failedCount += batch.length;
      continue;
    }

    const response = await fetch("https://api.resend.com/emails/batch", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
        "Idempotency-Key": `newsletter-${campaignId}-chunk-${Math.floor(offset / 100)}`,
      },
      body: JSON.stringify(batchPayload),
    });
    const responseBody = await response.json().catch(() => ({}));
    if (!response.ok) {
      const errorMessage = String(responseBody.message || responseBody.name || `Resend HTTP ${response.status}`).slice(0, 500);
      failedCount += batch.length;
      await adminDb.from("newsletter_deliveries").update({
        status: "failed", error_message: errorMessage,
      }).eq("campaign_id", campaignId).in("subscriber_id", batch.map((subscriber: { id: string }) => subscriber.id));
      continue;
    }

    const emailResults = Array.isArray(responseBody.data) ? responseBody.data : [];
    for (let i = 0; i < batch.length; i++) {
      const subscriber = batch[i];
      const providerId = emailResults[i]?.id || null;
      await adminDb.from("newsletter_deliveries").update({
        status: "sent", provider_email_id: providerId, error_message: null, sent_at: new Date().toISOString(),
      }).eq("campaign_id", campaignId).eq("subscriber_id", subscriber.id);
    }
    sentCount += batch.length;
  }

  const finalStatus = failedCount === 0 ? "sent" : (sentCount > 0 ? "partial" : "failed");
  await adminDb.from("newsletter_campaigns").update({
    status: finalStatus,
    total_recipients: subscribers.length,
    sent_count: sentCount,
    failed_count: failedCount,
    sent_at: finalStatus === "sent" ? new Date().toISOString() : null,
  }).eq("id", campaignId);

  return json({ ok: failedCount === 0, status: finalStatus, sent: sentCount, failed: failedCount });
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const url = new URL(request.url);
  const action = url.searchParams.get("action");

  if (request.method === "GET" && action === "unsubscribe") {
    return await unsubscribe(url.searchParams.get("token") || "");
  }
  if (request.method === "POST" && action === "unsubscribe") {
    let token = url.searchParams.get("token") || "";
    const contentType = request.headers.get("content-type") || "";
    if (!token && contentType.includes("application/x-www-form-urlencoded")) {
      const form = await request.formData();
      token = String(form.get("token") || "");
    }
    const result = await unsubscribe(token);
    return new Response(null, { status: 200, headers: corsHeaders });
  }
  if (request.method !== "POST") return json({ error: "Méthode non autorisée." }, 405);

  let payload: Record<string, unknown>;
  try { payload = await request.json(); } catch { return json({ error: "Requête invalide." }, 400); }
  if (payload.action === "subscribe") return await handleSubscribe(payload);
  if (payload.action === "send") return await handleSend(request, payload);
  return json({ error: "Action inconnue." }, 400);
});
