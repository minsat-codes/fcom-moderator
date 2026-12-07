// One command for the whole app: starts the backend and the frontend together.
// Usage (from the fcom-moderator folder):  npm start
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");

const [major, minor] = process.versions.node.split(".").map(Number);
if (major < 22 || (major === 22 && minor < 13)) {
  console.error(`\n❌ ModBot needs Node.js 22.13 or newer (you have ${process.version}).\n   Install the latest LTS: winget install OpenJS.NodeJS.LTS --source winget\n`);
  process.exit(1);
}
if (!fs.existsSync(path.join(__dirname, "client", "node_modules"))) {
  console.error("\n❌ Frontend packages are not installed yet. Run this once first:\n   npm run setup\n");
  process.exit(1);
}

const colors = { server: "\x1b[35m", client: "\x1b[36m" };
function run(name, cwd, cmd) {
  const p = spawn(cmd, { cwd: path.join(__dirname, cwd), shell: true, env: process.env });
  const out = (d) => d.toString().split(/\r?\n/).filter(Boolean).forEach((l) => console.log(`${colors[name]}[${name}]\x1b[0m ${l}`));
  p.stdout.on("data", out);
  p.stderr.on("data", out);
  p.on("exit", (code) => { console.log(`[${name}] stopped (${code})`); process.exit(code || 0); });
  return p;
}

console.log("\n🤖 Starting ModBot…  backend → http://localhost:5000   frontend → http://localhost:5173\n   Login: demo@modbot.com / 1234   (press Ctrl + C to stop)\n");
const procs = [run("server", "server", "node index.js"), run("client", "client", "npm run dev")];
process.on("SIGINT", () => { procs.forEach((p) => p.kill()); process.exit(0); });
