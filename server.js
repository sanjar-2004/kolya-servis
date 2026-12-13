const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 10000;

const BOT_TOKEN = process.env.BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN || '';
const CHAT_ID = process.env.CHAT_ID || process.env.TELEGRAM_CHAT_ID || '';

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(__dirname));

// Asosiy sahifa (index.html)
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// Tekshiruv (health check)
app.get('/health', (req, res) => {
  res.status(200).json({ ok: true, status: 'running' });
});

// Buyurtma yuborish endpointi
app.post('/api/order', async (req, res) => {
  try {
    const data = req.body || {};

    if (!BOT_TOKEN || !CHAT_ID) {
      return res.status(500).json({
        ok: false,
        error: 'Environment variables BOT_TOKEN yoki CHAT_ID kiritilmagan'
      });
    }

    const lines = [
      '🛠 *Yangi servis buyurtmasi*',
      data.name ? `👤 *Ism:* ${escapeMarkdown(String(data.name))}` : null,
      data.phone ? `📞 *Telefon:* ${escapeMarkdown(String(data.phone))}` : null,
      data.service ? `⚙️ *Xizmat:* ${escapeMarkdown(String(data.service))}` : null,
      data.model ? `📦 *Model:* ${escapeMarkdown(String(data.model))}` : null,
      data.address ? `📍 *Manzil:* ${escapeMarkdown(String(data.address))}` : null,
      data.comment ? `📝 *Izoh:* ${escapeMarkdown(String(data.comment))}` : null
    ].filter(Boolean);

    const text = lines.length > 1
      ? lines.join('\n')
      : `🛠 *Yangi so'rov:*\n\`\`\`\n${JSON.stringify(data, null, 2)}\n\`\`\``;

    const tgUrl = `https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`;
    const response = await fetch(tgUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: CHAT_ID,
        text,
        parse_mode: 'Markdown'
      })
    });

    const result = await response.json();

    if (!response.ok || !result.ok) {
      return res.status(502).json({
        ok: false,
        error: 'Telegram API xatosi',
        details: result
      });
    }

    return res.status(200).json({ ok: true, message: 'Yuborildi' });
  } catch (err) {
    console.error('Buyurtma yuborishda xato:', err);
    return res.status(500).json({
      ok: false,
      error: 'Server ichki xatosi'
    });
  }
});

function escapeMarkdown(str) {
  return str.replace(/([_*`\[])/g, '\\$1');
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server http://0.0.0.0:${PORT} da ishga tushdi`);
});
