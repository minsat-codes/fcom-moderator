import { useEffect, useState } from "react";
import { api, getToken, setToken } from "./api.js";
import Toaster from "./components/Toast.jsx";
import Login from "./pages/Login.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Inbox from "./pages/Inbox.jsx";
import Posts from "./pages/Posts.jsx";
import Orders from "./pages/Orders.jsx";
import Products from "./pages/Products.jsx";
import Fraud from "./pages/Fraud.jsx";
import Settings from "./pages/Settings.jsx";

const PAGES = [
  { key: "dashboard", label: "Dashboard", icon: "📊", el: Dashboard },
  { key: "inbox", label: "Inbox", icon: "💬", el: Inbox },
  { key: "posts", label: "Posts & Comments", icon: "📣", el: Posts },
  { key: "orders", label: "Orders", icon: "📦", el: Orders },
  { key: "products", label: "Products", icon: "🏷️", el: Products },
  { key: "fraud", label: "Fraud Shield", icon: "🛡️", el: Fraud },
  { key: "settings", label: "Settings", icon: "⚙️", el: Settings },
];

export default function App() {
  const [session, setSession] = useState(null);
  const [checking, setChecking] = useState(!!getToken());
  const [page, setPage] = useState("dashboard");

  useEffect(() => {
    if (getToken()) api.me().then(setSession).catch(() => setToken(null)).finally(() => setChecking(false));
    const out = () => { setToken(null); setSession(null); };
    window.addEventListener("modbot-logout", out);
    return () => window.removeEventListener("modbot-logout", out);
  }, []);

  function onLogin(data) {
    setToken(data.token);
    setSession({ user: data.user, shop: data.shop });
    setPage("dashboard");
  }
  async function logout() {
    await api.logout().catch(() => {});
    setToken(null);
    setSession(null);
  }

  if (checking) return <div className="center-screen"><div className="orb" /></div>;
  if (!session) return <><Login onLogin={onLogin} /><Toaster /></>;
  const Page = PAGES.find((p) => p.key === page).el;

  return (
    <div className="layout">
      <div className="aurora" />
      <aside className="sidebar">
        <div className="brand"><div className="logo-orb" /> <span>ModBot</span></div>
        <div className="shop">
          <div className="shop-avatar">{session.shop.name[0]}</div>
          <div className="grow">
            <b className="ellipsis" style={{ display: "block" }}>{session.shop.name}</b>
            <small>{session.user.name}</small>
          </div>
        </div>
        <nav>
          {PAGES.map((p) => (
            <button key={p.key} className={page === p.key ? "active" : ""} onClick={() => setPage(p.key)}>
              <span>{p.icon}</span> {p.label}
            </button>
          ))}
        </nav>
        <button className="logout" onClick={logout}>Log out</button>
      </aside>
      <main className="content">
        <Page go={setPage} session={session} onShopRename={(name) => setSession((s) => ({ ...s, shop: { ...s.shop, name } }))} />
      </main>
      <Toaster />
    </div>
  );
}
