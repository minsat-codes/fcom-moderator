// Tiny Express-style router built on Node's http module (no packages needed).
// Usage: router.get("/api/orders/:id", auth, handler)

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

class Router {
  constructor() { this.routes = []; }

  add(method, path, ...handlers) {
    const keys = [];
    const re = new RegExp("^" + path.replace(/:(\w+)/g, (_, k) => { keys.push(k); return "([^/]+)"; }) + "/?$");
    this.routes.push({ method, re, keys, handlers });
  }
  get(p, ...h) { this.add("GET", p, ...h); }
  post(p, ...h) { this.add("POST", p, ...h); }
  put(p, ...h) { this.add("PUT", p, ...h); }
  delete(p, ...h) { this.add("DELETE", p, ...h); }

  async handle(req, res) {
    const url = new URL(req.url, "http://localhost");
    req.path = url.pathname;
    req.query = Object.fromEntries(url.searchParams);
    res.json = (code, data) => send(res, code, JSON.stringify(data), "application/json");
    res.html = (code, html) => send(res, code, html, "text/html; charset=utf-8");
    res.text = (code, text) => send(res, code, String(text), "text/plain; charset=utf-8");

    if (req.method === "OPTIONS") return send(res, 204, "", "text/plain");

    for (const r of this.routes) {
      if (r.method !== req.method) continue;
      const m = req.path.match(r.re);
      if (!m) continue;
      req.params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
      try {
        req.rawBody = await readBody(req);
        try { req.body = req.rawBody ? JSON.parse(req.rawBody) : {}; } catch { req.body = {}; }
        for (const h of r.handlers) {
          const out = await h(req, res);
          if (res.writableEnded) return;
          if (out !== undefined) return res.json(200, out);
        }
        if (!res.writableEnded) res.json(204, {});
      } catch (e) {
        if (e instanceof HttpError) return res.json(e.status, { error: e.message });
        console.error(e);
        return res.json(500, { error: "Server error: " + e.message });
      }
      return;
    }
    res.json(404, { error: "Route not found: " + req.method + " " + req.path });
  }
}

function send(res, code, body, type) {
  if (res.writableEnded) return;
  res.writeHead(code, {
    "Content-Type": type,
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let d = "";
    req.on("data", (c) => { d += c; if (d.length > 5e6) reject(new HttpError(413, "Body too large")); });
    req.on("end", () => resolve(d));
    req.on("error", reject);
  });
}

module.exports = { Router, HttpError };
