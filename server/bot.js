// The "AI moderator" brain (demo version: rule-based).
// Later this is replaced by an LLM call that returns the same JSON.

const PRODUCTS = [
  { id: "p1", name: "Panjabi", keywords: ["panjabi", "punjabi", "পাঞ্জাবি"], price: 1200, stock: 15 },
  { id: "p2", name: "T-Shirt", keywords: ["tshirt", "t-shirt", "t shirt", "গেঞ্জি"], price: 450, stock: 40 },
  { id: "p3", name: "Hoodie", keywords: ["hoodie", "hudi"], price: 950, stock: 8 },
];
const DELIVERY = { inside: 70, outside: 130 }; // Dhaka / outside Dhaka

// Phone numbers with a bad COD history (would come from the database later)
const BAD_PHONES = { "01711111111": 3, "01822222222": 2 };

const PHONE_RE = /(?:\+?88)?(01[3-9]\d{8})/;
const SIZE_RE = /\b(xxl|xl|l|m|s)\b/i;

function findProduct(text) {
  const t = text.toLowerCase();
  return PRODUCTS.find((p) => p.keywords.some((k) => t.includes(k)));
}

function fraudCheck(order) {
  let score = 0;
  const reasons = [];
  const returns = BAD_PHONES[order.phone] || 0;
  if (returns) { score += 30 * returns; reasons.push(`${returns} past COD returns on this number`); }
  if (!order.address || order.address.length < 15) { score += 25; reasons.push("Address is too short"); }
  if (order.total > 3000) { score += 15; reasons.push("High value COD order"); }
  score = Math.min(score, 100);
  return { score, level: score >= 50 ? "high" : score >= 25 ? "medium" : "low", reasons };
}

// state = what we know so far about this customer's order
function reply(text, state) {
  const t = text.toLowerCase().trim();
  const s = { ...state };

  if (/^(hi|hello|salam|assalamu|হাই)/.test(t) && !s.product) {
    return { s, msg: "Assalamu alaikum! 😊 Ki product dekhte chan? Amader ache: " + PRODUCTS.map((p) => `${p.name} ৳${p.price}`).join(", ") };
  }
  if (/(price|dam|koto|দাম)/.test(t) && !findProduct(t)) {
    return { s, msg: "Price list:\n" + PRODUCTS.map((p) => `• ${p.name} – ৳${p.price}`).join("\n") + `\nDelivery: Dhaka ৳${DELIVERY.inside}, outside ৳${DELIVERY.outside}` };
  }
  if (/(human|manush|owner|complain|problem)/.test(t)) {
    return { s: { ...s, handover: true }, msg: "Apnar message owner er kache pathano holo, kichukkhon er moddhe reply paben 🙏" };
  }

  const p = findProduct(t);
  if (p) { s.product = p.name; s.price = p.price; if (p.stock < 1) return { s, msg: `Sorry, ${p.name} stock e nai 😔` }; }
  const size = t.match(SIZE_RE); if (size) s.size = size[1].toUpperCase();
  const qty = t.match(/(\d+)\s*(ta|pcs|piece|টা)/); if (qty) s.qty = parseInt(qty[1]);
  const phone = text.match(PHONE_RE); if (phone) s.phone = phone[1];
  const name = text.match(/(?:name|nam|naam)\s*(?:is|:)?\s*([A-Za-z ]{3,30})/i); if (name) s.name = name[1].trim();
  const addr = text.match(/(?:address|thikana|ঠিকানা)\s*[:\-]?\s*(.+)/i); if (addr) s.address = addr[1].trim();

  if (/^(confirm|yes|ha|hya|ok|ji)\b/.test(t) && s.ready) return { s, msg: "CONFIRMED", confirm: true };

  if (p && !s.size && p.name !== "Hoodie") return { s, msg: `${p.name} ৳${p.price} 👍 Kon size lagbe? (S/M/L/XL/XXL)` };
  if (!s.product) return { s, msg: "Bujhte parini 🙂 Product er nam bolun (Panjabi / T-Shirt / Hoodie) ba 'price' likhun." };
  if (!s.name) return { s, msg: "Order korte apnar nam din (e.g. 'name: Rahim')" };
  if (!s.phone) return { s, msg: "Apnar phone number din 📱" };
  if (!s.address) return { s, msg: "Full address din (e.g. 'address: House 12, Road 5, Agrabad, Chattogram')" };

  s.qty = s.qty || 1;
  const inDhaka = /dhaka|ঢাকা/i.test(s.address);
  s.delivery = inDhaka ? DELIVERY.inside : DELIVERY.outside;
  s.total = s.price * s.qty + s.delivery;
  s.ready = true;
  return {
    s,
    msg: `Order summary 🧾\n${s.qty} x ${s.product}${s.size ? " (" + s.size + ")" : ""} = ৳${s.price * s.qty}\nDelivery: ৳${s.delivery}\nTotal (COD): ৳${s.total}\nName: ${s.name}\nPhone: ${s.phone}\nAddress: ${s.address}\n\n'confirm' likhle order place hobe ✅`,
  };
}

module.exports = { PRODUCTS, reply, fraudCheck };
