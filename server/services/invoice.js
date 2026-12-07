// Printable invoice + parcel label (open in browser → Print / Save as PDF)
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function render(shop, o) {
  const date = new Date(o.created_at).toLocaleDateString("en-GB");
  const cod = o.advance_paid ? o.total - o.delivery : o.total;
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(o.code)} – Invoice</title>
<style>
  body{font-family:Arial,sans-serif;margin:0;padding:24px;color:#111}
  .sheet{max-width:720px;margin:auto}
  h1{margin:0;font-size:26px} .muted{color:#666}
  .row{display:flex;justify-content:space-between;gap:20px;margin:18px 0}
  table{width:100%;border-collapse:collapse;margin-top:10px} th,td{border-bottom:1px solid #ddd;padding:10px;text-align:left}
  .tot td{font-weight:bold;border:0} .label{border:2px dashed #111;border-radius:8px;padding:18px;margin-top:40px;page-break-inside:avoid}
  .big{font-size:22px;font-weight:bold} .code{font-family:monospace;font-size:20px;letter-spacing:2px}
  button{padding:10px 18px;font-size:15px;margin-bottom:16px;cursor:pointer} @media print{button{display:none}}
</style></head><body><div class="sheet">
<button onclick="window.print()">🖨️ Print / Save as PDF</button>
<div class="row"><div><h1>${esc(shop.name)}</h1><div class="muted">Facebook Shop · Invoice</div></div>
<div style="text-align:right"><div class="big">${esc(o.code)}</div><div class="muted">${date}</div></div></div>
<div class="row"><div><b>Bill to</b><br>${esc(o.name)}<br>${esc(o.phone)}<br>${esc(o.address)}</div>
<div style="text-align:right"><b>Status</b><br>${esc(o.status)}<br>${o.tracking ? "Tracking: " + esc(o.tracking) : ""}</div></div>
<table><tr><th>Item</th><th>Size</th><th>Qty</th><th>Price</th><th>Amount</th></tr>
<tr><td>${esc(o.product)}</td><td>${esc(o.size)}</td><td>${o.qty}</td><td>৳${o.unit_price}</td><td>৳${o.unit_price * o.qty}</td></tr>
<tr class="tot"><td colspan="4">Delivery</td><td>৳${o.delivery}</td></tr>
<tr class="tot"><td colspan="4">Total</td><td>৳${o.total}</td></tr>
${o.advance_paid ? `<tr class="tot"><td colspan="4">Advance paid (bKash)</td><td>-৳${o.delivery}</td></tr>` : ""}
<tr class="tot"><td colspan="4">Cash to collect</td><td>৳${cod}</td></tr></table>
<div class="label"><div class="muted">PARCEL LABEL · ${esc(o.courier || "Courier")}</div>
<div class="row"><div><div class="muted">TO</div><div class="big">${esc(o.name)}</div><div>${esc(o.phone)}</div><div>${esc(o.address)}</div></div>
<div style="text-align:right"><div class="muted">COD</div><div class="big">৳${cod}</div></div></div>
<div class="row"><div><div class="muted">FROM</div>${esc(shop.name)}</div><div class="code">${esc(o.tracking || o.code)}</div></div>
<div class="muted">${o.qty} x ${esc(o.product)} ${o.size !== "-" ? "(" + esc(o.size) + ")" : ""}</div></div>
</div></body></html>`;
}

module.exports = { render };
