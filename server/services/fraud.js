// Fake-order protection. Uses the SHARED blacklist: a return reported by any shop raises the risk for all shops.
const { db } = require("../db");

function phoneReports(phone) {
  if (!phone) return 0;
  return db.prepare("SELECT COUNT(*) c FROM blacklist WHERE phone = ?").get(phone).c;
}

function check(order, settings, customer) {
  let score = 0;
  const reasons = [];
  const reports = phoneReports(order.phone);
  if (reports) { score += Math.min(60, 25 * reports); reasons.push(`${reports} fraud/return report(s) on this number across ModBot shops`); }
  if (!order.address || order.address.length < 15) { score += 25; reasons.push("Address is too short / incomplete"); }
  if (order.total > 3000) { score += 15; reasons.push("High value COD order"); }
  if (customer && Date.now() - customer.created_at < 3 * 60000 && order.total > 2000) { score += 10; reasons.push("Brand-new chat placing a big order"); }
  const recent = db.prepare("SELECT COUNT(*) c FROM orders WHERE phone = ? AND created_at > ?").get(order.phone, Date.now() - 86400000).c;
  if (recent >= 2) { score += 20; reasons.push(`${recent} orders from this number in the last 24h`); }
  score = Math.min(score, 100);
  const level = score >= settings.highRiskScore ? "high" : score >= 25 ? "medium" : "low";
  return { score, level, reasons };
}

module.exports = { check, phoneReports };
