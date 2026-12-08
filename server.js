
const express = require("express");
const cors = require("cors");

const app = express();

app.use(cors());
app.use(express.json());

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

app.post("/api/orders", (req, res) => {
  const order = req.body;

  console.log("Yangi buyurtma:", order);

  res.json({
    success: true,
    message: "Buyurtma qabul qilindi"
  });
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Kolya Servis ${PORT} portda ishlayapti`);
});
