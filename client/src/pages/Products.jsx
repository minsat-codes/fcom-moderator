import { useState } from "react";
import { api, usePoll } from "../api.js";
import { toast } from "../components/Toast.jsx";

const EMPTY = { name: "", price: "", stock: "", sizes: "", keywords: "", image: "🛍️", description: "" };

export default function Products() {
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const load = () => api.products().then(setProducts).catch(() => {});
  usePoll(load, 5000);

  async function add(e) {
    e.preventDefault();
    try { await api.addProduct(form); setForm(EMPTY); load(); toast("Product added – the bot can sell it now ✅"); } catch (err) { toast(err.message, "error"); }
  }
  async function update(p, field, value) {
    if (String(value) === String(Array.isArray(p[field]) ? p[field].join(", ") : p[field])) return;
    try { await api.updateProduct(p.id, { [field]: value }); load(); toast(`${p.name} updated`); } catch (err) { toast(err.message, "error"); }
  }
  async function remove(p) {
    if (!window.confirm(`Delete ${p.name}?`)) return;
    await api.deleteProduct(p.id); load();
  }
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <div>
      <div className="page-head"><h1>Products</h1><span className="muted">ModBot answers customers from this catalog · click a cell to edit</span></div>
      <div className="panel">
        <table>
          <thead><tr><th></th><th>Product</th><th>Price (৳)</th><th>Stock</th><th>Sizes</th><th>Bot understands</th><th></th></tr></thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id} className={p.stock <= 5 ? "low" : ""}>
                <td><input className="cell emoji-cell" defaultValue={p.image} key={"i" + p.image} onBlur={(e) => update(p, "image", e.target.value)} /></td>
                <td><input className="cell wide-cell" defaultValue={p.name} key={"n" + p.name} onBlur={(e) => update(p, "name", e.target.value)} />
                  <input className="cell desc-cell" defaultValue={p.description} key={"d" + p.description} placeholder="Description (AI uses it)" onBlur={(e) => update(p, "description", e.target.value)} /></td>
                <td><input className="cell" type="number" defaultValue={p.price} key={"p" + p.price} onBlur={(e) => update(p, "price", e.target.value)} /></td>
                <td>
                  <input className="cell" type="number" defaultValue={p.stock} key={"s" + p.stock} onBlur={(e) => update(p, "stock", e.target.value)} />
                  {p.stock === 0 ? <span className="tag t-Risky">Out</span> : p.stock <= 5 && <span className="tag t-Needshuman">Low</span>}
                </td>
                <td><input className="cell" defaultValue={p.sizes.join(", ")} key={"z" + p.sizes} placeholder="free size" onBlur={(e) => update(p, "sizes", e.target.value)} /></td>
                <td><input className="cell wide-cell" defaultValue={p.keywords.join(", ")} key={"k" + p.keywords} onBlur={(e) => update(p, "keywords", e.target.value)} /></td>
                <td><button className="ghost small" onClick={() => remove(p)}>Delete</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <form className="panel" onSubmit={add}>
        <h3>Add product</h3>
        <div className="form-row">
          <input style={{ maxWidth: 70 }} value={form.image} onChange={set("image")} title="Emoji or image URL" />
          <input placeholder="Name (e.g. Kurti)" value={form.name} onChange={set("name")} />
          <input placeholder="Price" type="number" value={form.price} onChange={set("price")} />
          <input placeholder="Stock" type="number" value={form.stock} onChange={set("stock")} />
          <input placeholder="Sizes: S,M,L (optional)" value={form.sizes} onChange={set("sizes")} />
          <input placeholder="Other names: kurta, kurti" value={form.keywords} onChange={set("keywords")} />
          <input placeholder="Short description" value={form.description} onChange={set("description")} />
          <button className="primary">Add</button>
        </div>
      </form>
    </div>
  );
}
