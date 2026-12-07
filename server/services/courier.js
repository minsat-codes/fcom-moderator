// Courier booking. Steadfast (Packzy) API when keys are set, otherwise a realistic mock.

async function book(settings, order) {
  if (settings.courierProvider === "steadfast" && settings.steadfastApiKey && settings.steadfastSecretKey) {
    const r = await fetch("https://portal.packzy.com/api/v1/create_order", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Api-Key": settings.steadfastApiKey, "Secret-Key": settings.steadfastSecretKey },
      body: JSON.stringify({
        invoice: order.code,
        recipient_name: order.name,
        recipient_phone: order.phone,
        recipient_address: order.address,
        cod_amount: order.advance_paid ? order.total - order.delivery : order.total,
        note: `${order.qty} x ${order.product} ${order.size !== "-" ? "(" + order.size + ")" : ""}`,
      }),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok || data.status !== 200) throw new Error(data.message || "Steadfast booking failed");
    return { courier: "Steadfast", tracking: data.consignment.tracking_code, consignment_id: String(data.consignment.consignment_id) };
  }
  // Demo mode
  return { courier: "Steadfast (demo)", tracking: "SF" + Math.floor(10000000 + Math.random() * 89999999), consignment_id: "DEMO-" + Date.now() };
}

module.exports = { book };
