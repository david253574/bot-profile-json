// GET /api/pull?token=USER_TOKEN  -> fetches unsynced accounts for that user_token
// POST /api/pull { token, ids }    -> marks those account IDs as synced=true

export default async function handler(req, res) {
  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  const supabaseUrl = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_KEY || "";
  if (!supabaseUrl || !serviceKey) {
    return res.status(500).json({ error: "Relay server missing SUPABASE_URL or SUPABASE_SERVICE_KEY" });
  }

  const headers = {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    "Content-Type": "application/json"
  };

  if (req.method === "GET") {
    const userToken = String(req.query.token || "").trim();
    if (!userToken) {
      return res.status(400).json({ error: "Missing token query parameter" });
    }

    try {
      const url = `${supabaseUrl}/rest/v1/pending_accounts?user_token=eq.${encodeURIComponent(userToken)}&synced=eq.false&order=created_at.asc`;
      const resp = await fetch(url, { headers });
      const text = await resp.text();
      if (!resp.ok) {
        return res.status(resp.status).json({ error: "Supabase query failed", detail: text });
      }
      const accounts = JSON.parse(text);
      return res.status(200).json({ ok: true, accounts });
    } catch (err) {
      return res.status(500).json({ error: err.message || "Internal error" });
    }
  }

  if (req.method === "POST") {
    let body = req.body;
    if (typeof body === "string") {
      try {
        body = JSON.parse(body);
      } catch {
        return res.status(400).json({ error: "Invalid JSON body" });
      }
    }
    const userToken = String(body?.token || "").trim();
    const ids = Array.isArray(body?.ids) ? body.ids.filter(id => Number.isInteger(Number(id))) : [];
    if (!userToken || ids.length === 0) {
      return res.status(400).json({ error: "Missing token or ids" });
    }

    try {
      const idList = ids.map(id => Number(id)).join(",");
      const url = `${supabaseUrl}/rest/v1/pending_accounts?user_token=eq.${encodeURIComponent(userToken)}&id=in.(${idList})`;
      const resp = await fetch(url, {
        method: "PATCH",
        headers,
        body: JSON.stringify({ synced: true })
      });
      if (!resp.ok) {
        const text = await resp.text();
        return res.status(resp.status).json({ error: "Supabase update failed", detail: text });
      }
      return res.status(200).json({ ok: true, acked: ids.length });
    } catch (err) {
      return res.status(500).json({ error: err.message || "Internal error" });
    }
  }

  return res.status(405).json({ error: "Method not allowed" });
}
