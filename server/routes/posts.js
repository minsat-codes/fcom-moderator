// Posts (scheduler + insights) and comments
const { db, now, logActivity } = require("../db");
const { HttpError } = require("../lib/router");
const { auth } = require("../lib/auth");
const meta = require("../services/meta");
const comments = require("../services/comments");

function insights(postId) {
  const q = (sql) => db.prepare(sql).get(postId);
  const ord = q("SELECT COUNT(*) n, COALESCE(SUM(CASE WHEN status NOT IN ('Returned','Cancelled') THEN total ELSE 0 END),0) rev FROM orders WHERE source_post_id = ?");
  return {
    comments: q("SELECT COUNT(*) n FROM comments WHERE post_id = ?").n,
    leads: q("SELECT COUNT(*) n FROM comments WHERE post_id = ? AND action = 'replied'").n,
    hidden: q("SELECT COUNT(*) n FROM comments WHERE post_id = ? AND action = 'hidden'").n,
    orders: ord.n, revenue: ord.rev,
  };
}

module.exports = (r) => {
  r.get("/api/posts", auth, (req) => {
    const posts = db.prepare("SELECT * FROM posts WHERE shop_id = ? ORDER BY COALESCE(published_at, scheduled_at, created_at) DESC").all(req.shop.id);
    const cm = db.prepare("SELECT * FROM comments WHERE post_id = ? ORDER BY id");
    return posts.map((p) => ({ ...p, sponsored: !!p.sponsored, comments: cm.all(p.id), insights: insights(p.id) }));
  });

  r.post("/api/posts", auth, async (req) => {
    const { text, image = "🛍️", sponsored = false, scheduledAt = null } = req.body;
    if (!text || !text.trim()) throw new HttpError(400, "Write something for the post");
    const when = scheduledAt ? new Date(scheduledAt).getTime() : null;
    if (when && isNaN(when)) throw new HttpError(400, "Invalid schedule time");
    const scheduled = when && when > now();
    let fbId = null;
    if (!scheduled && meta.connected(req.shop.settings)) fbId = (await meta.publishPost(req.shop.settings, text)).id;
    const info = db.prepare("INSERT INTO posts (shop_id, text, image, sponsored, status, scheduled_at, published_at, fb_post_id, created_at) VALUES (?,?,?,?,?,?,?,?,?)")
      .run(req.shop.id, text.trim(), image, sponsored ? 1 : 0, scheduled ? "scheduled" : "published", scheduled ? when : null, scheduled ? null : now(), fbId, now());
    logActivity(req.shop.id, "post", scheduled ? `Post scheduled for ${new Date(when).toLocaleString()}` : "Post published");
    return db.prepare("SELECT * FROM posts WHERE id = ?").get(info.lastInsertRowid);
  });

  r.put("/api/posts/:id", auth, (req) => {
    const p = db.prepare("SELECT * FROM posts WHERE id = ? AND shop_id = ?").get(req.params.id, req.shop.id);
    if (!p) throw new HttpError(404, "Post not found");
    if (req.body.sponsored !== undefined) db.prepare("UPDATE posts SET sponsored = ? WHERE id = ?").run(req.body.sponsored ? 1 : 0, p.id);
    if (req.body.publishNow && p.status === "scheduled") db.prepare("UPDATE posts SET scheduled_at = ? WHERE id = ?").run(now() - 1, p.id);
    return { ok: true };
  });

  r.delete("/api/posts/:id", auth, (req) => {
    db.prepare("DELETE FROM posts WHERE id = ? AND shop_id = ?").run(req.params.id, req.shop.id);
    return { ok: true };
  });

  // Simulated comment (demo). Real comments come in through /webhook.
  r.post("/api/posts/:id/comments", auth, async (req) => {
    const p = db.prepare("SELECT * FROM posts WHERE id = ? AND shop_id = ?").get(req.params.id, req.shop.id);
    if (!p) throw new HttpError(404, "Post not found");
    if (p.status !== "published") throw new HttpError(400, "This post is not published yet");
    const { author = "Facebook User", text = "" } = req.body;
    if (!text.trim()) throw new HttpError(400, "Comment is empty");
    return comments.handleComment(req.shop, { postId: p.id, author: author.trim() || "Facebook User", text: text.trim() });
  });
};
