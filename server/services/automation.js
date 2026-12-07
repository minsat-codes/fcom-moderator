// Background jobs (run every 30 seconds):
// 1. Abandoned-order follow-up (only inside Meta's 24-hour window)
// 2. Thank-you + rating request after delivery
// 3. Publish scheduled posts
const { db, now, getShop, customerRow, logActivity } = require("../db");
const conv = require("./conversation");
const meta = require("./meta");

const WINDOW = 24 * 3600 * 1000;

async function followups(shop, force = false) {
  const s = shop.settings;
  if (!s.followupEnabled && !force) return 0;
  const after = force ? 0 : s.followupAfterMinutes * 60000;
  const rows = db.prepare(`SELECT * FROM customers WHERE shop_id = ? AND followup_sent = 0 AND bot_paused = 0
    AND last_customer_msg_at IS NOT NULL AND last_customer_msg_at < ? AND last_customer_msg_at > ?`)
    .all(shop.id, now() - after, now() - WINDOW).map(customerRow);
  let sent = 0;
  for (const c of rows) {
    if (!c.state.product) continue;                       // never started an order
    const ordered = db.prepare("SELECT COUNT(*) n FROM orders WHERE customer_id = ? AND created_at > ?").get(c.id, c.last_customer_msg_at).n;
    if (ordered) continue;
    await conv.sendToCustomer(shop, c, "bot", `Assalamu alaikum ${c.name} 😊 Apni ${c.state.product} niye jiggesh korechilen. Order ta complete korte chan? Ami help korbo 🙂`);
    db.prepare("UPDATE customers SET followup_sent = 1 WHERE id = ?").run(c.id);
    logActivity(shop.id, "followup", `Follow-up sent to ${c.name} (${c.state.product})`);
    sent++;
  }
  return sent;
}

async function reviewRequests(shop) {
  if (!shop.settings.reviewRequestEnabled) return 0;
  const rows = db.prepare(`SELECT * FROM orders WHERE shop_id = ? AND status = 'Delivered' AND review_requested = 0 AND customer_id IS NOT NULL`).all(shop.id);
  for (const o of rows) {
    const c = customerRow(db.prepare("SELECT * FROM customers WHERE id = ?").get(o.customer_id));
    if (!c) continue;
    await conv.sendToCustomer(shop, c, "bot", `Apnar order ${o.code} deliver hoyeche ✅ Dhonnobad ${c.name}! ❤️\nProduct kemon laglo? 1 theke 5 er moddhe rating din ⭐`, "POST_PURCHASE_UPDATE");
    c.state.awaitRatingOrderId = o.id;
    conv.saveCustomer(c);
    db.prepare("UPDATE orders SET review_requested = 1 WHERE id = ?").run(o.id);
    logActivity(shop.id, "review", `Thank-you + rating request sent for ${o.code}`);
  }
  return rows.length;
}

async function publishDuePosts(shop) {
  const due = db.prepare("SELECT * FROM posts WHERE shop_id = ? AND status = 'scheduled' AND scheduled_at <= ?").all(shop.id, now());
  for (const p of due) {
    try {
      let fbId = null;
      if (meta.connected(shop.settings)) fbId = (await meta.publishPost(shop.settings, p.text)).id;
      db.prepare("UPDATE posts SET status='published', published_at=?, fb_post_id=? WHERE id=?").run(now(), fbId, p.id);
      logActivity(shop.id, "post", `Scheduled post published: "${p.text.slice(0, 40)}…"`);
    } catch (e) {
      db.prepare("UPDATE posts SET status='failed', error=? WHERE id=?").run(e.message, p.id);
      logActivity(shop.id, "error", `Post publish failed: ${e.message}`);
    }
  }
  return due.length;
}

async function runForShop(shopId, force = false) {
  const shop = getShop(shopId);
  return { followups: await followups(shop, force), reviews: await reviewRequests(shop), posts: await publishDuePosts(shop) };
}

function start() {
  const tick = async () => {
    for (const { id } of db.prepare("SELECT id FROM shops").all()) {
      try { await runForShop(id); } catch (e) { console.error("automation:", e.message); }
    }
  };
  setInterval(tick, 30000);
  setTimeout(tick, 3000);
}

module.exports = { start, runForShop };
