
const express = require("express");
const cors = require("cors");

const app = express();

app.use(cors());
app.use(express.json({ limit: "100kb" }));

// Supabase sozlamalari
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SECRET_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY;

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

// Supabase ulanishini tekshirish
app.get("/api/orders", async (req, res) => {
  try {
    if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) {
      return res.status(500).json({
        success: false,
        message: "Supabase sozlamalari topilmadi"
      });
    }

    const response = await fetch(
      `${SUPABASE_URL}/rest/v1/orders?select=id,order_data,created_at&order=created_at.desc&limit=20`,
      {
        headers: {
          apikey: SUPABASE_SECRET_KEY,
          Authorization: `Bearer ${SUPABASE_SECRET_KEY}`
        }
      }
    );

    const result = await response.json();

    if (!response.ok) {
      console.error("Supabase xatosi:", result);
      return res.status(500).json({
        success: false,
        message: "Buyurtmalarni olishda xatolik"
      });
    }

    res.json({
      success: true,
      orders: result
    });

  } catch (error) {
    console.error("Server xatosi:", error);

    res.status(500).json({
      success: false,
      message: "Serverda xatolik"
    });
  }
});

// Yangi buyurtma saqlash
app.post("/api/orders", async (req, res) => {
  try {
    if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) {
      return res.status(500).json({
        success: false,
        message: "Supabase sozlamalari topilmadi"
      });
    }

    const order = req.body;

    if (
      !order ||
      typeof order !== "object" ||
      Array.isArray(order) ||
      Object.keys(order).length === 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Buyurtma ma'lumotlari noto'g'ri"
      });
    }

    const response = await fetch(
      `${SUPABASE_URL}/rest/v1/orders`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: SUPABASE_SECRET_KEY,
          Authorization: `Bearer ${SUPABASE_SECRET_KEY}`,
          Prefer: "return=representation"
        },
        body: JSON.stringify({
          order_data: order
        })
      }
    );

    const result = await response.json();

    if (!response.ok) {
      console.error("Supabase xatosi:", result);

      return res.status(500).json({
        success: false,
        message: "Buyurtmani saqlashda xatolik"
      });
    }

    return res.status(201).json({
      success: true,
      message: "Buyurtma Supabase bazasiga saqlandi",
      order: result[0]
    });

  } catch (error) {
    console.error("Server xatosi:", error);

    res.status(500).json({
      success: false,
      message: "Serverda xatolik yuz berdi"
    });
  }
});

// Serverni ishga tushirish
const PORT = process.env.PORT || 3000;

app.listen(PORT, "0.0.0.0", () => {
  console.log(
    `Kolya Servis ${PORT} portda ishlayapti`
  );
});
