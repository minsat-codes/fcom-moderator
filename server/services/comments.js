// Facebook comment moderation: reply + move buyers to Messenger, hide spam and abuse.
const { db, now, products: listProducts, logActivity } = require("../db");
const llm = require("./llm");
const meta = require("./meta");
const nlu = require("./nlu");
const conv = require("./conversation");

const SPAM_RE = /(https?:\/\/|www\.|\.com\b|\.xyz\b|join my|earn money|income|whatsapp me|t\.me\/|crypto|bitcoin)/i;
const ABUSE_RE = /\b(fake|fraud|chor|batpar|scam|shala|faltu|thug|প্রতারক|ভুয়া)\b/i;
const BUY_RE = /(price|dam|koto|দাম|\bpp\b|available|ache\??|size|order|inbox|\bib\b|lagbe|nibo|details|দাম কত)/i;

function ruleClassify(text) {
  if (SPAM_RE.test(text)) return "spam";
  if (ABUSE_RE.test(text)) return "negative";
  if (BUY_RE.test(text)) return "buying";
  return "other";
}

async function handleComment(shop, { postId, fbCommentId = null, author, authorPsid = null, text }) {
  const s = shop.settings;
  let type = ruleClassify(text);
  if (llm.enabled(s)) {
    try { type = (await llm.classifyComment(s, text)).type || type; }
    catch (e) { logActivity(shop.id, "error", `AI comment check failed: ${e.message}`); }
  }
  const real = meta.connected(s) && fbCommentId;
  let action = "ignored", reason = null, publicReply = null, customerId = null;

  if (type === "spam" && s.hideSpam) { action = "hidden"; reason = "Spam / link"; }
  if (type === "negative" && s.hideNegative) { action = "hidden"; reason = "Negative – owner should check"; }
  if (action === "hidden") {
    if (real) await meta.hideComment(s, fbCommentId).catch((e) => logActivity(shop.id, "error", `Hide failed: ${e.message}`));
    logActivity(shop.id, "comment", `Hidden comment from ${author}: "${text}" (${reason})`);
  }

  if (type === "buying") {
    action = "replied";
    publicReply = s.commentReply;
    const products = listProducts(shop.id);
    const p = nlu.findProduct(text, products) ||
      nlu.findProduct(db.prepare("SELECT text FROM posts WHERE id = ?").get(postId)?.text || "", products);
    const privateMsg = (p ? `${p.name} er dam ৳${p.price} 😊 ${p.sizes.length ? "Size: " + p.sizes.join("/") : ""}\n`
      : "Amader price list:\n" + conv.priceList(products) + "\n") + "Order korte chaile size ar quantity likhun 🙂";

    const customer = conv.getOrCreateCustomer(shop.id, {
      psid: authorPsid || "sim-fb-" + author.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      name: author, channel: "messenger", sourcePostId: postId,
    });
    if (!customer.source_post_id) customer.source_post_id = postId;
    if (p) Object.assign(customer.state, { productId: p.id, product: p.name, price: p.price, needsSize: p.sizes.length > 0, sizes: p.sizes });
    if (!customer.tags.includes("Lead")) customer.tags.push("Lead");
    customer.last_customer_msg_at = now(); // a comment opens a private-reply window
    conv.saveCustomer(customer);
    customerId = customer.id;
    conv.addMessage(shop.id, customer.id, "system", `💬 Commented on a post: "${text}"`);
    conv.addMessage(shop.id, customer.id, "bot", privateMsg);

    if (real) {
      await meta.replyToComment(s, fbCommentId, publicReply).catch((e) => logActivity(shop.id, "error", `Comment reply failed: ${e.message}`));
      await meta.privateReply(s, fbCommentId, privateMsg).catch((e) => logActivity(shop.id, "error", `Private reply failed: ${e.message}`));
    }
    logActivity(shop.id, "lead", `New lead from comment: ${author} – "${text}"`);
  }

  const info = db.prepare(`INSERT INTO comments (shop_id, post_id, fb_comment_id, author, author_psid, text, action, reason, public_reply, customer_id, created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(shop.id, postId, fbCommentId, author, authorPsid, text, action, reason, publicReply, customerId, now());
  return db.prepare("SELECT * FROM comments WHERE id = ?").get(info.lastInsertRowid);
}

module.exports = { handleComment, ruleClassify };
