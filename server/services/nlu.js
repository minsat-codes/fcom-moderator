// Rule-based brain: understands Bangla / English / Banglish order messages without any AI key.

const PHONE_RE = /(?:\+?88)?(01[3-9]\d{8})/;
const SIZE_RE = /\b(xxl|xl|l|m|s)\b/i;

function findProduct(text, products) {
  if (!text) return null;
  const t = text.toLowerCase();
  return products.find((p) => t.includes(p.name.toLowerCase()) || p.keywords.some((k) => k && t.includes(k.toLowerCase()))) || null;
}

function understand(text, products) {
  const t = text.toLowerCase().trim();
  const u = { intent: "other" };
  const p = findProduct(t, products);
  if (p) u.product = p.name;
  const size = t.match(SIZE_RE); if (size) u.size = size[1].toUpperCase();
  const qty = t.match(/(\d+)\s*(ta|ti|pcs|piece|pis|টা|টি)\b/); if (qty) u.qty = parseInt(qty[1]);
  const phone = text.match(PHONE_RE); if (phone) u.phone = phone[1];
  const name = text.match(/(?:my name|amar nam|name|nam|naam)\s*(?:is|:|holo)?\s*([A-Za-z][A-Za-z .]{2,30})/i);
  if (name) u.name = name[1].trim();
  const addr = text.match(/(?:address|thikana|ঠিকানা)\s*(?:is|:|holo|-)?\s*(.+)/i); if (addr) u.address = addr[1].trim();

  if (/(human|manush|owner|complain|problem|অভিযোগ|baje|kharap)/.test(t)) u.intent = "handover";
  else if (/^(cancel|na thak|lagbe na|bad dao)/.test(t)) u.intent = "cancel";
  else if (/^(confirm|yes|ha|hya|haa|ok|okay|ji|জি|হ্যাঁ)\b/.test(t)) u.intent = "confirm";
  else if (/(delivery|kotodin|koy din|payment|bkash|cod\b|exchange|return|fabric|kapor)/.test(t) && !p && !u.phone) u.intent = "question";
  else if (/(price|dam|koto|দাম|\bpp\b)/.test(t) && !p) u.intent = "price";
  else if (/^(hi|hello|hey|salam|assalamu|হাই)/.test(t) && !p) u.intent = "greet";
  else if (p || u.size || u.qty || u.phone || u.name || u.address || /(lagbe|chai|order|nibo|kinbo)/.test(t)) u.intent = "order";
  else if (/(delivery|kotodin|koy din|payment|bkash|cod|exchange|return|fabric|kapor)/.test(t)) u.intent = "question";
  return u;
}

// Fixed answers for common questions when no AI is connected
function faq(text, settings) {
  const t = text.toLowerCase();
  if (/(delivery|kotodin|koy din)/.test(t)) return `Dhaka er moddhe 1-2 din (৳${settings.deliveryInside}), Dhaka er baire 2-3 din (৳${settings.deliveryOutside}) 🚚`;
  if (/(payment|bkash|cod)/.test(t)) return "Cash on delivery available ✅ Advance korte chaile bKash o kora jabe.";
  if (/(exchange|return)/.test(t)) return "Size na mille 3 diner moddhe exchange kora jabe 🙂";
  if (/(fabric|kapor)/.test(t)) return "Amader shob product premium cotton 👌 Kon product er kotha jante chan?";
  return null;
}

module.exports = { understand, findProduct, faq, PHONE_RE };
