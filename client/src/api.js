// All calls to the ModBot backend.
import { useEffect } from "react";

export const API = "http://localhost:5000/api";

export function getToken() {
  try { return localStorage.getItem("modbot-token"); } catch { return null; }
}
export function setToken(t) {
  try { t ? localStorage.setItem("modbot-token", t) : localStorage.removeItem("modbot-token"); } catch { /* storage blocked */ }
}

async function request(path, { method = "GET", body } = {}) {
  let res;
  try {
    res = await fetch(API + path, {
      method,
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + (getToken() || "") },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error("Can't reach the backend. Is it running? (cd server → npm start)");
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && !path.startsWith("/auth/")) window.dispatchEvent(new Event("modbot-logout"));
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

const get = (p) => request(p);
const post = (p, body) => request(p, { method: "POST", body });
const put = (p, body) => request(p, { method: "PUT", body });
const del = (p) => request(p, { method: "DELETE" });

export const api = {
  signup: (b) => post("/auth/signup", b),
  login: (email, password) => post("/auth/login", { email, password }),
  me: () => get("/auth/me"),
  logout: () => post("/auth/logout"),

  stats: (days = 7) => get(`/stats?days=${days}`),
  activity: (limit = 15) => get(`/activity?limit=${limit}`),
  runAutomation: () => post("/automation/run"),
  reset: () => post("/reset"),
  settings: () => get("/settings"),
  saveSettings: (b) => put("/settings", b),
  testIntegration: (what) => post(`/settings/test/${what}`),

  products: () => get("/products"),
  addProduct: (p) => post("/products", p),
  updateProduct: (id, p) => put(`/products/${id}`, p),
  deleteProduct: (id) => del(`/products/${id}`),
  quickReplies: () => get("/quick-replies"),
  addQuickReply: (b) => post("/quick-replies", b),
  deleteQuickReply: (id) => del(`/quick-replies/${id}`),

  chats: (filter = "all") => get(`/chats?filter=${encodeURIComponent(filter)}`),
  chat: (id) => get(`/chats/${id}`),
  ownerReply: (id, text) => post(`/chats/${id}/reply`, { text }),
  toggleBot: (id) => post(`/chats/${id}/toggle-bot`),
  setTags: (id, tags) => post(`/chats/${id}/tags`, { tags }),
  simulate: (customerKey, name, text, image) => post("/simulate/message", { customerKey, name, text, image }),
  simulatedThread: (key) => get(`/simulate/${key}`),

  posts: () => get("/posts"),
  addPost: (b) => post("/posts", b),
  updatePost: (id, b) => put(`/posts/${id}`, b),
  deletePost: (id) => del(`/posts/${id}`),
  comment: (postId, author, text) => post(`/posts/${postId}/comments`, { author, text }),

  orders: (q = "") => get(`/orders?q=${encodeURIComponent(q)}`),
  setStatus: (id, status) => post(`/orders/${id}/status`, { status }),
  book: (id) => post(`/orders/${id}/book`),
  advance: (id) => post(`/orders/${id}/advance`),
  invoiceUrl: (id) => `${API}/orders/${id}/invoice?token=${getToken()}`,

  blacklist: () => get("/blacklist"),
  checkPhone: (phone) => get(`/blacklist/check/${phone}`),
  report: (phone, reason) => post("/blacklist", { phone, reason }),
  unreport: (phone) => del(`/blacklist/${phone}`),
};

// Re-run a loader every few seconds so pages stay live
export function usePoll(fn, ms = 2500, deps = []) {
  useEffect(() => {
    let alive = true;
    const run = () => alive && fn();
    run();
    const t = setInterval(run, ms);
    return () => { alive = false; clearInterval(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

export const timeAgo = (t) => {
  if (!t) return "";
  const s = Math.floor((Date.now() - t) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return Math.floor(s / 60) + "m ago";
  if (s < 86400) return Math.floor(s / 3600) + "h ago";
  return Math.floor(s / 86400) + "d ago";
};
export const taka = (n) => "৳" + Number(n || 0).toLocaleString("en-IN");
export const tagClass = (t) => "t-" + t.replace(/\s+/g, "");
