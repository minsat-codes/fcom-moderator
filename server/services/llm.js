// Optional real AI (Gemini or OpenAI). Used when a shop adds an API key in Settings.
// If it is not configured or fails, ModBot falls back to its rule-based brain.

const DEFAULT_MODELS = { gemini: "gemini-2.5-flash", openai: "gpt-4o-mini" };

function enabled(settings) {
  return settings.llmProvider !== "none" && !!settings.llmApiKey;
}

async function callJSON(settings, prompt, imageUrl) {
  const model = settings.llmModel || DEFAULT_MODELS[settings.llmProvider];
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  try {
    if (settings.llmProvider === "gemini") {
      const parts = [{ text: prompt }];
      if (imageUrl) {
        const img = await fetch(imageUrl, { signal: ctrl.signal });
        const buf = Buffer.from(await img.arrayBuffer());
        parts.push({ inline_data: { mime_type: img.headers.get("content-type") || "image/jpeg", data: buf.toString("base64") } });
      }
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(settings.llmApiKey)}`,
        {
          method: "POST", signal: ctrl.signal, headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseMimeType: "application/json", temperature: 0.2 } }),
        }
      );
      const data = await r.json();
      if (!r.ok) throw new Error(data.error?.message || "Gemini error " + r.status);
      return JSON.parse(data.candidates[0].content.parts[0].text);
    }
    if (settings.llmProvider === "openai") {
      const content = imageUrl
        ? [{ type: "text", text: prompt }, { type: "image_url", image_url: { url: imageUrl } }]
        : prompt;
      const r = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST", signal: ctrl.signal,
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + settings.llmApiKey },
        body: JSON.stringify({ model, temperature: 0.2, response_format: { type: "json_object" }, messages: [{ role: "user", content }] }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error?.message || "OpenAI error " + r.status);
      return JSON.parse(data.choices[0].message.content);
    }
    throw new Error("Unknown AI provider");
  } finally {
    clearTimeout(timer);
  }
}

// Understand one customer message → same shape as the rule-based NLU
async function understand(settings, { text, state, products, history, shopName }) {
  const catalog = products.map((p) => `- ${p.name}: ৳${p.price}, stock ${p.stock}, sizes ${p.sizes.join("/") || "free size"}. ${p.description || ""}`).join("\n");
  const prompt = `You are the order-taking assistant of "${shopName}", a Facebook clothing shop in Bangladesh.
Customers write in Bangla, English or Banglish (Bangla in English letters).
Catalog:
${catalog}
Delivery: inside Dhaka ৳${settings.deliveryInside}, outside ৳${settings.deliveryOutside}. Cash on delivery.
Order details collected so far: ${JSON.stringify(state)}
Recent chat:
${history.map((m) => `${m.sender}: ${m.text}`).join("\n")}
New customer message: "${text}"

Return ONLY JSON with these keys:
{"intent": one of "greet","price","order","confirm","cancel","handover","question","other",
 "product": exact catalog product name or null,
 "size": "S|M|L|XL|XXL" or null, "qty": number or null,
 "name": customer name or null, "phone": Bangladeshi mobile 01XXXXXXXXX or null, "address": full address or null,
 "answer": if intent is "question", a short friendly reply in the customer's language using ONLY catalog/delivery facts above, else null}
Use "handover" if the customer is angry, complains, or asks for a human. Use "confirm" only if they clearly agree to place the order.`;
  return callJSON(settings, prompt);
}

async function classifyComment(settings, text) {
  const prompt = `Classify this Facebook comment on a Bangladeshi clothing shop's post.
Comment: "${text}"
Return ONLY JSON: {"type": "buying" (asks price/size/availability or wants to order), "spam" (links, ads, scams), "negative" (abuse, calls page fake/fraud), or "other"}`;
  return callJSON(settings, prompt);
}

async function identifyProductFromImage(settings, imageUrl, products) {
  const prompt = `This is a photo or screenshot a customer sent to a clothing shop. Which of these products is it?
${products.map((p) => `- ${p.name}: ${p.description || ""}`).join("\n")}
Return ONLY JSON: {"product": exact product name or null}`;
  return callJSON(settings, prompt, imageUrl);
}

async function test(settings) {
  return callJSON(settings, 'Return ONLY this JSON: {"ok": true}');
}

module.exports = { enabled, understand, classifyComment, identifyProductFromImage, test };
