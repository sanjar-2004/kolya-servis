const express = require("express");
const cors = require("cors");

const app = express();

app.use(cors());
app.use(express.json({ limit: "100kb" }));

const SUPABASE_URL = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

const PORT = process.env.PORT || 3000;

// Supabase sozlamalarini tekshirish
function checkSupabase(res) {
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    res.status(500).json({
      success: false,
      message: "SUPABASE_URL yoki SUPABASE_SERVICE_ROLE_KEY topilmadi"
    });
    return false;
  }
  return true;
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

    res.status(201).json({
      success: true,
      message: "Buyurtma muvaffaqiyatli saqlandi",
      order: data[0]
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: "Server xatosi"
    });
  }
});

// Serverni ishga tushirish
app.listen(PORT, "0.0.0.0", () => {
  console.log(`Kolya Servis ${PORT} portda ishlayapti`);
});
