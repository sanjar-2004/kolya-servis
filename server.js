
const express = require("express");
const cors = require("cors");

const app = express();

app.use(cors());
app.use(express.json({ limit: "100kb" }));

const SUPABASE_URL = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const CHAT_ID = process.env.TELEGRAM_CHAT_ID;

const PORT = process.env.PORT || 3000;

function checkSupabase(res) {
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    res.status(500).json({
      success: false,
      message: "Supabase sozlamalari topilmadi"
    });
    return false;
  }
  return true;
}

function getField(data, aliases) {
  if (!data || typeof data !== "object") return "";

  for (const alias of aliases) {
    const key = Object.keys(data).find(
      k => k.toLowerCase().replace(/[\s_-]/g, "") ===
           alias.toLowerCase().replace(/[\s_-]/g, "")
    );

    if (key && data[key] !== null && data[key] !== "") {
      return data[key];
    }
  }

  return "";
}

function escapeHTML(value) {
  return String(value ?? "—")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);
  if (isNaN(date.getTime())) return String(value);

  return date.toLocaleString("uz-UZ", {
    timeZone: "Asia/Tashkent",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

async function sendTelegram(order, savedOrder) {
  if (!BOT_TOKEN || !CHAT_ID) {
    console.error("Telegram sozlamalari topilmadi");
    return false;
  }

  const id = savedOrder?.id || getField(order, ["id"]) || "—";

  const name = getField(order, [
    "ism", "name", "client_name"
  ]);

  const tel1 = getField(order, [
    "tel", "telefon", "phone", "tel1", "phone1"
  ]);

  const tel2 = getField(order, [
    "tel2", "phone2", "telefon2", "ikkinchi_tel"
  ]);

  const model = getField(order, [
    "mahsulot_madel",
    "mahsulot_modeli",
    "maxsulot_madel",
    "model",
    "product_model"
  ]);

  const problem = getField(order, [
    "muammosi", "muammo", "problem"
  ]);

  const work = getField(order, [
    "qilingan_ish", "qilingan_ishlar", "work"
  ]);

  const orderDate =
    getField(order, [
      "buyurtma_sanasi", "buyurtma_sana", "sana", "created_at"
    ]) || savedOrder?.created_at;

  const closedDate = getField(order, [
    "yopilgan_sanasi",
    "yopilgan_sana",
    "closed_at",
    "closed_date"
  ]);

  const history = getField(order, [
    "istorya", "history", "tarix", "order_history"
  ]);

  let cancelled = getField(order, [
    "bekor_bolgani",
    "bekor_qilingan",
    "cancelled",
    "is_cancelled"
  ]);

  const status = String(
    getField(order, ["status", "holat"]) || ""
  ).toLowerCase();

  if (!cancelled) {
    cancelled = ["bekor", "bekor qilindi", "cancelled", "canceled"]
      .includes(status) ? "Ha" : "Yo'q";
  } else if (
    cancelled === true || cancelled === 1 ||
    ["true", "1", "ha", "yes"].includes(String(cancelled).toLowerCase())
  ) {
    cancelled = "Ha";
  } else {
    cancelled = "Yo'q";
  }

  let message =
    "🔧 <b>KOLYA SERVIS — BUYURTMA</b>\n\n" +
    "🆔 <b>ID:</b> " + escapeHTML(id) + "\n" +
    "👤 <b>Ism:</b> " + escapeHTML(name || "—") + "\n" +
    "📞 <b>Tel 1:</b> " + escapeHTML(tel1 || "—") + "\n";

  if (tel2) {
    message += "📞 <b>Tel 2:</b> " + escapeHTML(tel2) + "\n";
  }

  message +=
    "🏷 <b>Mahsulot modeli:</b> " + escapeHTML(model || "—") + "\n" +
    "⚙️ <b>Muammosi:</b> " + escapeHTML(problem || "—") + "\n" +
    "🛠 <b>Qilingan ish:</b> " + escapeHTML(work || "—") + "\n" +
    "📅 <b>Buyurtma sanasi:</b> " + escapeHTML(formatDate(orderDate)) + "\n" +
    "✅ <b>Yopilgan sanasi:</b> " + escapeHTML(formatDate(closedDate)) + "\n" +
    "📋 <b>Istorya:</b> " + escapeHTML(history || "—") + "\n" +
    "❌ <b>Bekor bo'lgani:</b> " + escapeHTML(cancelled);

  try {
    const response = await fetch(
      `https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          chat_id: CHAT_ID,
          text: message,
          parse_mode: "HTML"
        })
      }
    );

    const result = await response.json();

    if (!response.ok || !result.ok) {
      console.error("Telegram xatosi:", result);
      return false;
    }

    console.log("Telegram kanaliga xabar yuborildi!");
    return true;

  } catch (error) {
    console.error("Telegram xatosi:", error.message);
    return false;
  }
}

// Asosiy sahifa
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Kolya Servis server ishlayapti!"
  });
});

// Server holati
app.get("/health", (req, res) => {
  res.json({
    success: true,
    status: "online"
  });
});

// Buyurtmalarni olish
app.get("/api/orders", async (req, res) => {
  if (!checkSupabase(res)) return;

  try {
    const response = await fetch(
      `${SUPABASE_URL}/rest/v1/orders?select=id,order_data,created_at&order=created_at.desc&limit=100`,
      {
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`
        }
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Supabase:", data);
      return res.status(response.status).json({
        success: false,
        message: "Buyurtmalarni olishda xatolik"
      });
    }

    res.json({
      success: true,
      orders: data
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: "Server xatosi"
    });
  }
});

// Yangi buyurtma qo'shish
app.post("/api/orders", async (req, res) => {
  if (!checkSupabase(res)) return;

  try {
    const order = req.body;

    if (
      !order ||
      typeof order !== "object" ||
      Array.isArray(order) ||
      Object.keys(order).length === 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Buyurtma ma'lumotlari bo'sh"
      });
    }

    const response = await fetch(
      `${SUPABASE_URL}/rest/v1/orders`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
          Prefer: "return=representation"
        },
        body: JSON.stringify({
          order_data: order
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Supabase:", data);
      return res.status(response.status).json({
        success: false,
        message: "Buyurtmani saqlashda xatolik"
      });
    }

    const savedOrder = data[0];
    const telegramSent = await sendTelegram(order, savedOrder);

    res.status(201).json({
      success: true,
      message: "Buyurtma saqlandi",
      telegram_sent: telegramSent,
      order: savedOrder
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: "Server xatosi"
    });
  }
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Kolya Servis ${PORT} portda ishlayapti`);
});
