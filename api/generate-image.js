/*
 * Magik image generation endpoint.
 * Requires OPENAI_API_KEY in Vercel Environment Variables.
 * Only Google-authenticated Firebase accounts may generate images.
 */

const FIREBASE_API_KEY = "AIzaSyDxuPt0uQagTAba5HJYXlODr1Pa8fbCSSY";
const ALLOWED_ORIGINS = new Set([
  "https://automagika.vercel.app",
  "https://automagika.in",
  "https://www.automagika.in"
]);

// Best-effort per-instance throttle. Configure provider-side spend limits too.
const recentRequests = globalThis.__magikImageRequests ||
  (globalThis.__magikImageRequests = new Map());

module.exports = async function handler(req, res) {

  const origin = req.headers.origin;

  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    return res.status(403).json({ error: "This origin is not allowed." });
  }

  if (origin) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }

  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");

  if (req.method === "OPTIONS") {
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    return res.status(204).end();
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST, OPTIONS");
    return res.status(405).json({ error: "Method not allowed." });
  }

  if (!process.env.OPENAI_API_KEY) {
    return res.status(503).json({
      error: "Image generation is not configured yet. The site owner must add the server-side API key."
    });
  }

  const authorization = req.headers.authorization || "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);

  if (!match) {
    return res.status(401).json({ error: "Sign in to generate images." });
  }

  let body = req.body;

  if (typeof body === "string") {
    try { body = JSON.parse(body); } catch {
      return res.status(400).json({ error: "Invalid request body." });
    }
  }

  const prompt = typeof body?.prompt === "string" ? body.prompt.trim() : "";

  if (!prompt || prompt.length > 2000) {
    return res.status(400).json({
      error: "Enter an image prompt between 1 and 2000 characters."
    });
  }

  // Validate the Firebase ID token with Firebase Auth.
  let account;

  try {
    const verifyResponse = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${FIREBASE_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken: match[1] })
      }
    );

    const verifyData = await verifyResponse.json();
    account = verifyData.users?.[0];

    if (!verifyResponse.ok || !account) {
      return res.status(401).json({ error: "Your sign-in session is invalid. Please sign in again." });
    }
  } catch {
    return res.status(503).json({ error: "Could not verify your sign-in. Please try again." });
  }

  // Anonymous guest sessions are intentionally excluded from billable generation.
  if (!Array.isArray(account.providerUserInfo) || account.providerUserInfo.length === 0) {
    return res.status(403).json({ error: "Sign in with Google to use image generation." });
  }

  const uid = account.localId;
  const now = Date.now();
  const recent = (recentRequests.get(uid) || []).filter(time => now - time < 10 * 60 * 1000);

  if (recent.length >= 3) {
    return res.status(429).json({ error: "You've reached the image limit for now. Please try again in 10 minutes." });
  }

  recent.push(now);
  recentRequests.set(uid, recent);

  try {
    const imageResponse = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${process.env.OPENAI_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "gpt-image-2.6-flare",
        prompt,
        n: 1,
        size: "1024x1024",
        quality: "medium",
        output_format: "png"
      })
    });

    const imageData = await imageResponse.json();

    if (!imageResponse.ok) {
      console.error("Magik image provider error:", imageData.error?.type || imageResponse.status);
      return res.status(502).json({
        error: "The image service couldn't complete that request. Please try again."
      });
    }

    const image = imageData.data?.[0]?.b64_json;

    if (typeof image !== "string" || !image) {
      return res.status(502).json({ error: "The image service returned no image." });
    }

    return res.status(200).json({
      image,
      mimeType: "image/png"
    });

  } catch (error) {
    console.error("Magik image request failed:", error.name || "UnknownError");
    return res.status(502).json({ error: "Image generation failed. Please try again." });
  }
};

// Vercel function duration allowance (subject to the deployment plan).
module.exports.config = { maxDuration: 60 };
