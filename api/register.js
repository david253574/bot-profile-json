// POST /api/register
// Receives { user_token, username, password, phone, fullName, auth_token, ct0 } from phone userscript

export default async function handler(req, res) {
  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const supabaseUrl = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_KEY || "";
  if (!supabaseUrl || !serviceKey) {
    return res.status(500).json({ error: "Relay server missing SUPABASE_URL or SUPABASE_SERVICE_KEY" });
  }

  let body = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ error: "Invalid JSON body" });
    }
  }
  if (!body || typeof body !== "object") {
    return res.status(400).json({ error: "Missing JSON body" });
  }

  // Ignore non-registration telemetry pings if sent to this endpoint
  if (body.action && body.action !== "REGISTER_PROFILE") {
    return res.status(200).json({ ok: true, ignored: true });
  }

  const userToken = String(body.user_token || req.query.token || "").trim();
  const username = String(body.username || "").trim().replace(/^@/, "");
  if (!userToken) {
    return res.status(400).json({ error: "Missing user_token" });
  }
  if (!username) {
    return res.status(400).json({ error: "Missing username" });
  }

  const row = {
    user_token: userToken,
    username,
    password: String(body.password || ""),
    phone: String(body.phone || ""),
    full_name: String(body.fullName || body.full_name || ""),
    auth_token: String(body.auth_token || ""),
    ct0: String(body.ct0 || ""),
    synced: false
  };

  try {
    const resp = await fetch(`${supabaseUrl}/rest/v1/pending_accounts`, {
      method: "POST",
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
        Prefer: "return=representation"
      },
      body: JSON.stringify(row)
    });

    const text = await resp.text();
    if (!resp.ok) {
      return res.status(resp.status).json({ error: "Supabase insert failed", detail: text });
    }
    const inserted = JSON.parse(text);
    return res.status(201).json({ ok: true, id: inserted?.[0]?.id ?? null });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Internal error" });
  }
}
