import { useEffect, useState } from "react";

// Usage: toast("Saved ✅") or toast("Something failed", "error") from anywhere
export function toast(text, type = "ok") {
  window.dispatchEvent(new CustomEvent("modbot-toast", { detail: { text, type } }));
}

export default function Toaster() {
  const [items, setItems] = useState([]);
  useEffect(() => {
    const on = (e) => {
      const id = Math.random();
      setItems((x) => [...x, { id, ...e.detail }]);
      setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 3500);
    };
    window.addEventListener("modbot-toast", on);
    return () => window.removeEventListener("modbot-toast", on);
  }, []);
  return (
    <div className="toasts">
      {items.map((t) => <div key={t.id} className={`toast ${t.type}`}>{t.text}</div>)}
    </div>
  );
}
