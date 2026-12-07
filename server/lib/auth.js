// Password hashing (scrypt) and token sessions – built-in crypto, no packages.
const crypto = require("crypto");
const { db, getShop } = require("../db");
const { HttpError } = require("./router");

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

function checkPassword(password, stored) {
  const [salt, hash] = stored.split(":");
  const test = crypto.scryptSync(password, salt, 64);
  return crypto.timingSafeEqual(test, Buffer.from(hash, "hex"));
}

function createSession(userId) {
  const token = crypto.randomBytes(24).toString("hex");
  db.prepare("INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)").run(token, userId, Date.now());
  return token;
}

// Middleware: needs "Authorization: Bearer <token>"
function auth(req) {
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "") || req.query.token;
  if (!token) throw new HttpError(401, "Please log in");
  const row = db.prepare(
    "SELECT u.id, u.name, u.email, u.shop_id FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?"
  ).get(token);
  if (!row) throw new HttpError(401, "Session expired, please log in again");
  req.user = row;
  req.shop = getShop(row.shop_id);
  req.token = token;
}

module.exports = { hashPassword, checkPassword, createSession, auth };
