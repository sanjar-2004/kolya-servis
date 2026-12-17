const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const BOT_TOKEN = (process.env.BOT_TOKEN || "").trim();
const GROUP_ID = (process.env.GROUP_ID || "").trim();

const DATA_DIR = path.join(__dirname, "data");
const DB_FILE = path.join(DATA_DIR, "db.json");

app.use(cors());
app.use(express.json({ limit: "25mb" }));

function ensureDb() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    const initial = {
      masters: [
        {
          id: "m_sanjar",
          tgId: 111222333,
          name: "Sanjar Neyatullayev",
          spec: "Maishiy texnika ustasi",
          phone: "+998 77-055-55-20",
          tg: "@sanjar_usta",
          avatar: "",
          ready: true,
          blocked: false
        }
      ],
      orders: []
    };
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), "utf8");
  }
}

function readDb() {
  ensureDb();
  try {
    const raw = fs.readFileSync(DB_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return {
      masters: Array.isArray(parsed.masters) ? parsed.masters : [],
      orders: Array.isArray(parsed.orders) ? parsed.orders : []
    };
  } catch (_) {
    return { masters: [], orders: [] };
  }
}

function writeDb(data) {
  ensureDb();
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), "utf8");
}

function escapeHtml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatNewOrderMessage(order) {
  const phones = [order.phone, order.phone2].filter(Boolean).join(" / ") || "Kiritilmagan";
  return [
    "🆕 <b>YANGI ZAYAVKA</b>",
    `🆔 <b>ID:</b> #${escapeHtml(order.id)}`,
    `👤 <b>Mijoz:</b> ${escapeHtml(order.clientName || "Kiritilmagan")}`,
    `📞 <b>Tel:</b> ${escapeHtml(phones)}`,
    `🛠 <b>Model:</b> ${escapeHtml(order.model || "Kiritilmagan")}`,
    `📍 <b>Adres:</b> ${escapeHtml(order.address || "Kiritilmagan")}`,
    order.problem ? `⚠️ <b>Muammo:</b> ${escapeHtml(order.problem)}` : null,
    `👨‍🔧 <b>Usta:</b> ${escapeHtml(order.masterName || "Biriktirilmagan")}`,
    `📌 <b>Holat:</b> ${escapeHtml(order.status || "Yangi")}`
  ]
    .filter(Boolean)
    .join("\n");
}

function formatUpdatedOrderMessage(order) {
  const phones = [order.phone, order.phone2].filter(Boolean).join(" / ") || "Kiritilmagan";
  const latestHistory = Array.isArray(order.history) && order.history.length ? order.history[0] : null;
  const priceText = Number(order.price || 0) > 0 ? `${Number(order.price).toLocaleString()} so'm` : null;

  return [
    "🔄 <b>ZAYAVKA HOLATI YANGILANDI</b>",
    `🆔 <b>ID:</b> #${escapeHtml(order.id)}`,
    `👤 <b>Mijoz:</b> ${escapeHtml(order.clientName || "Kiritilmagan")}`,
    `📞 <b>Tel:</b> ${escapeHtml(phones)}`,
    `🛠 <b>Model:</b> ${escapeHtml(order.model || "Kiritilmagan")}`,
    `👨‍🔧 <b>Usta:</b> ${escapeHtml(order.closedByMaster || order.masterName || "Biriktirilmagan")}`,
    `📌 <b>Yangi holat:</b> <b>${escapeHtml(order.status || "Yangilandi")}</b>`,
    order.workDone ? `🔧 <b>Bajarilgan ish:</b> ${escapeHtml(order.workDone)}` : null,
    priceText ? `💰 <b>Narx:</b> ${escapeHtml(priceText)}` : null,
    latestHistory?.note ? `📝 <b>Izoh:</b> ${escapeHtml(latestHistory.note)}` : null
  ]
    .filter(Boolean)
    .join("\n");
}

async function sendGroupMessage(htmlText) {
  if (!BOT_TOKEN || !GROUP_ID) {
    console.warn("BOT_TOKEN yoki GROUP_ID sozlanmagan, guruhga xabar yuborilmadi.");
    return;
  }
  if (typeof fetch !== "function") {
    console.warn("Node.js versiyasida global fetch mavjud emas (Node 18+ tavsiya etiladi).");
    return;
  }

  try {
    const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: GROUP_ID,
        text: htmlText,
        parse_mode: "HTML",
        disable_web_page_preview: true
      })
    });
    const json = await res.json();
    if (!json.ok) {
      console.error("Telegram sendMessage xatosi:", json.description || json);
    }
  } catch (err) {
    console.error("Telegram API ga ulanishda xato:", err.message || err);
  }
}

app.get("/", (_req, res) => {
  res.json({ ok: true, service: "Beruniy Kolya Servis API" });
});

app.get("/api/bootstrap", (_req, res) => {
  const db = readDb();
  res.json(db);
});

app.post("/api/orders", async (req, res) => {
  const incoming = req.body || {};
  if (!incoming.id) {
    return res.status(400).json({ ok: false, error: "Zayavka ID majburiy" });
  }

  const db = readDb();
  const orderId = Number(incoming.id);
  const existingIndex = db.orders.findIndex((o) => Number(o.id) === orderId);

  const orderData = {
    ...incoming,
    id: orderId,
    updatedAt: new Date().toISOString()
  };

  if (existingIndex >= 0) {
    db.orders[existingIndex] = { ...db.orders[existingIndex], ...orderData };
  } else {
    db.orders.unshift(orderData);
  }

  writeDb(db);
  await sendGroupMessage(formatNewOrderMessage(orderData));

  res.status(201).json({ ok: true, order: orderData });
});

app.patch("/api/orders/:id", async (req, res) => {
  const orderId = Number(req.params.id);
  const patch = req.body || {};
  const db = readDb();
  const idx = db.orders.findIndex((o) => Number(o.id) === orderId);

  if (idx === -1) {
    return res.status(404).json({ ok: false, error: "Zayavka topilmadi" });
  }

  const prevStatus = db.orders[idx].status;
  const updatedOrder = {
    ...db.orders[idx],
    ...patch,
    id: orderId,
    updatedAt: new Date().toISOString()
  };

  db.orders[idx] = updatedOrder;
  writeDb(db);

  if (patch.status || patch.workDone || patch.price !== undefined || prevStatus !== updatedOrder.status) {
    await sendGroupMessage(formatUpdatedOrderMessage(updatedOrder));
  }

  res.json({ ok: true, order: updatedOrder });
});

app.post("/api/masters", (req, res) => {
  const m = req.body || {};
  if (!m.name) {
    return res.status(400).json({ ok: false, error: "Usta ismi majburiy" });
  }

  const db = readDb();
  const idx = db.masters.findIndex(
    (item) => (m.id && item.id === m.id) || item.name.toLowerCase() === String(m.name).toLowerCase()
  );

  const masterRecord = {
    id: m.id || `m_${Date.now()}`,
    tgId: Number(m.tgId || 0),
    name: String(m.name).trim(),
    spec: m.spec || "Maishiy texnika ustasi",
    phone: m.phone || "",
    tg: m.tg || "@usta",
    avatar: m.avatar || "",
    ready: m.ready !== false,
    blocked: Boolean(m.blocked)
  };

  if (idx >= 0) {
    db.masters[idx] = { ...db.masters[idx], ...masterRecord };
  } else {
    db.masters.push(masterRecord);
  }

  writeDb(db);
  res.json({ ok: true, master: masterRecord });
});

app.delete("/api/masters/:id", (req, res) => {
  const targetId = req.params.id;
  const db = readDb();
  db.masters = db.masters.filter((m) => m.id !== targetId);
  writeDb(db);
  res.json({ ok: true });
});

app.listen(PORT, () => {
  ensureDb();
  console.log(`Server ${PORT} portda ishga tushdi`);
});
