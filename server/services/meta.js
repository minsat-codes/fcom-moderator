// Real Facebook Page connection through the Meta Graph API.
// Only used when the shop saved a Page ID + Page Access Token in Settings. Otherwise demo mode.
const crypto = require("crypto");
const { GRAPH_VERSION, META_APP_SECRET } = require("../lib/env");

const connected = (settings) => !!(settings.metaPageId && settings.metaPageToken);

async function graph(settings, path, body, method = "POST") {
  const url = `https://graph.facebook.com/${GRAPH_VERSION}/${path}${path.includes("?") ? "&" : "?"}access_token=${encodeURIComponent(settings.metaPageToken)}`;
  const r = await fetch(url, {
    method, headers: { "Content-Type": "application/json" },
    body: method === "GET" ? undefined : JSON.stringify(body || {}),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error?.message || "Graph API error " + r.status);
  return data;
}

// Send a Messenger message. Outside the 24h window Meta only allows tagged updates (e.g. order status).
function sendMessage(settings, psid, text, tag) {
  const body = { recipient: { id: psid }, message: { text } };
  if (tag) { body.messaging_type = "MESSAGE_TAG"; body.tag = tag; } else body.messaging_type = "RESPONSE";
  return graph(settings, "me/messages", body);
}
const replyToComment = (settings, commentId, text) => graph(settings, `${commentId}/comments`, { message: text });
const privateReply = (settings, commentId, text) => graph(settings, "me/messages", { recipient: { comment_id: commentId }, message: { text } });
const hideComment = (settings, commentId) => graph(settings, commentId, { is_hidden: true });
const publishPost = (settings, text) => graph(settings, `${settings.metaPageId}/feed`, { message: text });
const testConnection = (settings) => graph(settings, `${settings.metaPageId}?fields=name,id`, null, "GET");

// Check the X-Hub-Signature-256 header so only Facebook can call our webhook
function validSignature(req) {
  if (!META_APP_SECRET) return true; // not configured (local demo)
  const sig = req.headers["x-hub-signature-256"] || "";
  const expected = "sha256=" + crypto.createHmac("sha256", META_APP_SECRET).update(req.rawBody || "").digest("hex");
  return sig.length === expected.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
}

module.exports = { connected, sendMessage, replyToComment, privateReply, hideComment, publishPost, testConnection, validSignature };
