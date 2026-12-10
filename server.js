
const express = require("express");
const cors = require("cors");

const app = express();

app.use(cors());
app.use(express.json({ limit: "100kb" }));

// ENVIRONMENT
const PORT = process.env.PORT || 3000;
const SUPABASE_URL = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const CHAT_ID = process.env.TELEGRAM_CHAT_ID;
const WEBHOOK_SECRET = process.env.TELEGRAM_WEBHOOK_SECRET;

// HTML xavfsizligi
function escapeHTML(value) {
  return String(value ?? "—")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// Sana
function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (isNaN(date.getTime())) return String(value);

  return date.toLocaleString("uz-UZ", {
    timeZone: "Asia/Tashkent"
  });
}

// ENV tekshirish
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

// TELEGRAM XABAR YUBORISH
async function telegramSend(text) {
  if (!BOT_TOKEN || !CHAT_ID) {
    console.error("Telegram sozlamalari topilmadi");
    return false;
  }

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
          text,
          parse_mode: "HTML"
        })
      }
    );

    const result = await response.json();

    if (!result.ok) {
      console.error("Telegram xatosi:", result);
      return false;
    }

    return true;

  } catch (error) {
    console.error("Telegram:", error.message);
    return false;
  }
}

// BUYURTMA TELEGRAMGA
async function sendOrderToTelegram(order, savedOrder) {
  const message = `
🔧 <b>KOLYA SERVIS — YANGI ZAYAVKA</b>

🆔 <b>ID:</b> ${escapeHTML(order.id || savedOrder?.id)}
👤 <b>Mijoz:</b> ${escapeHTML(order.clientName)}
📞 <b>Telefon:</b> ${escapeHTML(order.phone)}
📞 <b>Qo‘shimcha telefon:</b> ${escapeHTML(order.phone2)}
🏷 <b>Model:</b> ${escapeHTML(order.model)}
📍 <b>Manzil:</b> ${escapeHTML(order.address)}
⚙️ <b>Muammo:</b> ${escapeHTML(order.problem)}
🛠 <b>Usta:</b> ${escapeHTML(order.masterName)}
📅 <b>Sana:</b> ${escapeHTML(formatDate(order.createdAtMs || Date.now()))}
📌 <b>Holat:</b> ${escapeHTML(order.status || "Yangi")}
`;

  return telegramSend(message);
}

// SERVER
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Kolya Servis server ishlayapti!"
  });
});

app.get("/health", (req, res) => {
  res.json({
    success: true,
    status: "online"
  });
});

// TELEGRAM WEBHOOK
app.post("/telegram/webhook", async (req, res) => {
  if (!WEBHOOK_SECRET) {
    return res.sendStatus(503);
  }

  const secret = req.get(
    "X-Telegram-Bot-Api-Secret-Token"
  );

  if (secret !== WEBHOOK_SECRET) {
    return res.sendStatus(401);
  }

  const message = req.body?.message;
  const from = message?.from;
  const command = String(message?.text || "").trim();

  if (!from || from.is_bot) {
    return res.sendStatus(200);
  }

  if (!/^\/start(?:@\w+)?(?:\s|$)/i.test(command)) {
    return res.sendStatus(200);
  }

  const name = [
    from.first_name,
    from.last_name
  ].filter(Boolean).join(" ") || "Noma'lum";

  const username = from.username
    ? "@" + from.username
    : "Username mavjud emas";

  const text = `
👷 <b>KOLYA SERVIS — YANGI USTA</b>

👤 <b>Ism:</b> ${escapeHTML(name)}
🔗 <b>Username:</b> ${escapeHTML(username)}
🆔 <b>Telegram ID:</b> <code>${escapeHTML(from.id)}</code>
📅 <b>Vaqt:</b> ${escapeHTML(formatDate(Date.now()))}
`;

  const sent = await telegramSend(text);

  if (!sent) {
    return res.sendStatus(500);
  }

  console.log("Yangi foydalanuvchi:", from.id);

  res.sendStatus(200);
});

// BUYURTMALARNI OLISH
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

// YANGI BUYURTMA SAQLASH
app.post("/api/orders", async (req, res) => {
  if (!checkSupabase(res)) return;

  try {
    const order = req.body;

    if (
      !order ||
      typeof order !== "object" ||
      Array.isArray(order) ||
      !Object.keys(order).length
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

    const telegramSent = await sendOrderToTelegram(
      order,
      savedOrder
    );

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

// SERVERNI ISHGA TUSHIRISH
app.listen(PORT, "0.0.0.0", () => {
  console.log(
    `Kolya Servis server ${PORT} portda ishlayapti`
  );
});
