// The "AI moderator" brain (demo version: rule-based).
// Later this is replaced by an LLM call that returns the same JSON.

const DELIVERY = { inside: 70, outside: 130 }; // Dhaka / outside Dhaka

// Phone numbers with a bad COD history (later: shared blacklist in the database)
const BAD_PHONES = { "01711111111": 3, "01822222222": 2 };

const PHONE_RE = /(?:\+?88)?(01[3-9]\d{8})/;
const SIZE_RE = /\b(xxl|xl|l|m|s)\b/i;

function findProduct(text, products) {
  const t = text.toLowerCase();
  return products.find((p) => p.keywords.some((k) => k && t.includes(k.toLowerCase())));
}

function priceList(products) {
  return products.map((p) => `• ${p.name} – ৳${p.price}${p.stock < 1 ? " (stock out)" : ""}`).join("\n");
}

function fraudCheck(order, blacklist = {}) {
  let score = 0;
  const reasons = [];
  const returns = (BAD_PHONES[order.phone] || 0) + (blacklist[order.phone] || 0);
  if (returns) { score += 30 * returns; reasons.push(`${returns} past COD returns on this number`); }
  if (!order.address || order.address.length < 15) { score += 25; reasons.push("Address is too short"); }
  if (order.total > 3000) { score += 15; reasons.push("High value COD order"); }
  score = Math.min(score, 100);
  return { score, level: score >= 50 ? "high" : score >= 25 ? "medium" : "low", reasons };
}

// state = what we know so far about this customer's order
function reply(text, state, products) {
  const t = text.toLowerCase().trim();
  const s = { ...state };

  if (/(human|manush|owner|complain|problem|অভিযোগ)/.test(t)) {
    return { s, msg: "Apnar message owner er kache pathano holo, kichukkhon er moddhe reply paben 🙏", handover: true };
  }
  if (/^(hi|hello|salam|assalamu|হাই)/.test(t) && !s.product) {
    return { s, msg: "Assalamu alaikum! 😊 Ki product dekhte chan?\n" + priceList(products) };
  }
  if (/(price|dam|koto|দাম)/.test(t) && !findProduct(t, products)) {
    return { s, msg: "Price list:\n" + priceList(products) + `\nDelivery: Dhaka ৳${DELIVERY.inside}, outside ৳${DELIVERY.outside}` };
  }

  const p = findProduct(t, products);
  if (p) {
    if (p.stock < 1) return { s, msg: `Sorry, ${p.name} ekhon stock e nai 😔 Onno kichu dekhben?` };
    s.productId = p.id; s.product = p.name; s.price = p.price; s.needsSize = p.sizes.length > 0;
  }
  const size = t.match(SIZE_RE); if (size) s.size = size[1].toUpperCase();
  const qty = t.match(/(\d+)\s*(ta|pcs|piece|টা)/); if (qty) s.qty = parseInt(qty[1]);
  const phone = text.match(PHONE_RE); if (phone) s.phone = phone[1];
  const name = text.match(/(?:name|nam|naam)\s*(?:is|:)?\s*([A-Za-z ]{3,30})/i); if (name) s.name = name[1].trim();
  const addr = text.match(/(?:address|thikana|ঠিকানা)\s*[:\-]?\s*(.+)/i); if (addr) s.address = addr[1].trim();

  if (/^(confirm|yes|ha|hya|ok|ji)\b/.test(t) && s.ready) return { s, msg: "CONFIRMED", confirm: true };

  if (p && s.needsSize && !s.size) return { s, msg: `${p.name} ৳${p.price} 👍 Kon size lagbe? (${p.sizes.join("/")})` };
  if (!s.product) return { s, msg: "Bujhte parini 🙂 Product er nam bolun ba 'price' likhun." };
  if (!s.name) return { s, msg: "Order korte apnar nam din (e.g. 'name: Rahim')" };
  if (!s.phone) return { s, msg: "Apnar phone number din 📱" };
  if (!s.address) return { s, msg: "Full address din (e.g. 'address: House 12, Road 5, Agrabad, Chattogram')" };

  s.qty = s.qty || 1;
  const prod = products.find((x) => x.id === s.productId);
  if (prod && s.qty > prod.stock) {
    s.qty = undefined;
    return { s, msg: `Sorry, ${prod.name} ache matro ${prod.stock} ta 😔 Koto ta niben? (e.g. '1 ta')` };
  }
  s.delivery = /dhaka|ঢাকা/i.test(s.address) ? DELIVERY.inside : DELIVERY.outside;
  s.total = s.price * s.qty + s.delivery;
  s.ready = true;
  return {
    s,
    msg: `Order summary 🧾\n${s.qty} x ${s.product}${s.size ? " (" + s.size + ")" : ""} = ৳${s.price * s.qty}\nDelivery: ৳${s.delivery}\nTotal (COD): ৳${s.total}\nName: ${s.name}\nPhone: ${s.phone}\nAddress: ${s.address}\n\n'confirm' likhle order place hobe ✅`,
  };
}

// Facebook comment moderation
const SPAM_RE = /(https?:\/\/|www\.|\.com\b|join my|earn money|whatsapp me|t\.me\/)/i;
const ABUSE_RE = /\b(fake|fraud|chor|batpar|scam|shala)\b/i;

function moderateComment(text, products) {
  const t = text.toLowerCase();
  if (SPAM_RE.test(t)) return { action: "hidden", reason: "Spam / link" };
  if (ABUSE_RE.test(t)) return { action: "hidden", reason: "Negative – sent to owner to check", flag: true };
  if (/(price|dam|koto|দাম|\bpp\b|available|ache|size|order|inbox|\bib\b)/.test(t)) {
    const p = findProduct(t, products);
    return {
      action: "replied",
      publicReply: "Inbox e details dewa holo ✅ Please check your messages 😊",
      privateMsg: (p ? `${p.name} er dam ৳${p.price}.\n` : "Amader price list:\n" + priceList(products) + "\n") + "Order korte chaile product er nam ar size likhun 🙂",
      lead: true,
    };
  }
  return { action: "ignored" };
}

module.exports = { reply, fraudCheck, moderateComment };
