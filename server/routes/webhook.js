// Real Facebook / Instagram webhook. Meta calls this URL when a customer messages or comments.
// Setup: see SETUP.md → "Connect a real Facebook Page".
const { db, getShop, now, logActivity } = require("../db");
const { META_VERIFY_TOKEN } = require("../lib/env");
const meta = require("../services/meta");
const conv = require("../services/conversation");
const comments = require("../services/comments");

function shopByPage(pageId) {
  const row = db.prepare("SELECT id FROM shops WHERE page_id = ?").get(String(pageId));
  return row ? getShop(row.id) : null;
}

module.exports = (r) => {
  // Step 1: Meta verifies the URL
  r.get("/webhook", (req, res) => {
    if (req.query["hub.mode"] === "subscribe" && req.query["hub.verify_token"] === META_VERIFY_TOKEN)
      return res.text(200, req.query["hub.challenge"]);
    return res.text(403, "Verification failed");
  });

  // Step 2: events
  r.post("/webhook", async (req, res) => {
    if (!meta.validSignature(req)) return res.text(401, "Bad signature");
    const body = req.body;
    for (const entry of body.entry || []) {
      const shop = shopByPage(entry.id);
      if (!shop) continue;
      const channel = body.object === "instagram" ? "instagram" : "messenger";

      for (const ev of entry.messaging || []) {
        if (!ev.message || ev.message.is_echo) continue;
        const img = (ev.message.attachments || []).find((a) => a.type === "image")?.payload?.url || null;
        try {
          await conv.handleCustomerMessage(shop, { psid: ev.sender.id, name: "Facebook user", channel, text: ev.message.text || "", image: img });
        } catch (e) { logActivity(shop.id, "error", `Webhook message failed: ${e.message}`); }
      }

      for (const ch of entry.changes || []) {
        const v = ch.value || {};
        if (ch.field !== "feed" || v.item !== "comment" || v.verb !== "add" || v.from?.id === entry.id) continue;
        let post = db.prepare("SELECT id FROM posts WHERE shop_id = ? AND fb_post_id = ?").get(shop.id, v.post_id);
        if (!post) {
          const info = db.prepare("INSERT INTO posts (shop_id, text, image, status, published_at, fb_post_id, created_at) VALUES (?,?,?,?,?,?,?)")
            .run(shop.id, "(Facebook post)", "📄", "published", now(), v.post_id, now());
          post = { id: info.lastInsertRowid };
        }
        try {
          await comments.handleComment(shop, { postId: post.id, fbCommentId: v.comment_id, author: v.from?.name || "Facebook user", authorPsid: v.from?.id, text: v.message || "" });
        } catch (e) { logActivity(shop.id, "error", `Webhook comment failed: ${e.message}`); }
      }
    }
    return res.text(200, "EVENT_RECEIVED");
  });
};
