// Loads server/.env into process.env (simple replacement for the dotenv package).
const fs = require("fs");
const path = require("path");

const file = path.join(__dirname, "..", ".env");
if (fs.existsSync(file)) {
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !line.trim().startsWith("#") && process.env[m[1]] === undefined) {
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
}

module.exports = {
  PORT: Number(process.env.PORT || 5000),
  META_VERIFY_TOKEN: process.env.META_VERIFY_TOKEN || "modbot-verify-123",
  META_APP_SECRET: process.env.META_APP_SECRET || "",
  GRAPH_VERSION: process.env.GRAPH_VERSION || "v21.0",
  DB_FILE: process.env.DB_FILE || path.join(__dirname, "..", "modbot.db"),
};
