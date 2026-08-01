// Vercel serverless proxy to Open Food Facts.
//
// WHY THIS EXISTS: OFF's edge 503-blocks generic *browser* User-Agents on
// /cgi/search.pl (verified 2026-07-14: browser UA -> 503, identified app UA -> 200),
// and a browser cannot override its own User-Agent. The Vite dev server proxies
// /api/off/* in development; this function is the production equivalent.
// (The Android app doesn't need either — Capacitor sets an app UA natively.)
//
// A plain Vercel rewrite would NOT work: rewrites forward the caller's headers,
// so OFF would still see a browser UA and 503.

const OFF_ORIGIN = "https://world.openfoodfacts.org";
const APP_UA = "JamesFitness/1.0 (jrwalker502@gmail.com)";

export default async function handler(req, res) {
  try {
    // /api/off/cgi/search.pl -> ['cgi','search.pl']
    const parts = Array.isArray(req.query.path) ? req.query.path : [req.query.path];
    const path = parts.filter(Boolean).join("/");

    // Only allow the two endpoints the app actually uses.
    const allowed = path.startsWith("cgi/search.pl") || path.startsWith("api/v3/product/");
    if (!allowed) {
      res.status(404).json({ error: "Not a proxied Open Food Facts path" });
      return;
    }

    // Rebuild the query string, dropping Vercel's injected catch-all param.
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(req.query)) {
      if (k === "path") continue;
      if (Array.isArray(v)) v.forEach((one) => qs.append(k, one));
      else if (v != null) qs.append(k, v);
    }
    const target = `${OFF_ORIGIN}/${path}${qs.toString() ? `?${qs}` : ""}`;

    const upstream = await fetch(target, {
      headers: { "User-Agent": APP_UA, Accept: "application/json" },
    });

    const body = await upstream.text();
    res.status(upstream.status);
    res.setHeader(
      "Content-Type",
      upstream.headers.get("content-type") || "application/json",
    );
    // Cache successful lookups briefly at the edge — OFF rate-limits (~10/min).
    if (upstream.ok) {
      res.setHeader("Cache-Control", "public, s-maxage=600, stale-while-revalidate=3600");
    }
    res.send(body);
  } catch (err) {
    res.status(502).json({ error: "Open Food Facts proxy failed", detail: String(err) });
  }
}
