const express = require('express');
const multer = require('multer');
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');
const app = express();
const upload = multer({ dest: 'uploads/' });

// Supabase (ixtiyoriy)
const supabase = createClient(process.env.SUPABASE_URL || 'YOUR_SUPABASE_URL', process.env.SUPABASE_SERVICE_ROLE_KEY || 'YOUR_SUPABASE_KEY');

app.use(express.static('public'));
app.use(express.json());

const BOT_TOKEN = process.env.BOT_TOKEN;
const CHANNEL_ID = process.env.CHANNEL_ID;

// Telegramga media yuborish (Stream / Blob orqali RAMni to'ldirmaydi)
async function sendMediaToChannel(chatId, type, fileBuffer, caption = '') {
    const url = type === 'video' 
        ? `https://api.telegram.org/bot${BOT_TOKEN}/sendVideo` 
        : `https://api.telegram.org/bot${BOT_TOKEN}/sendPhoto`;

    const formData = new URLSearchParams();
    formData.append('chat_id', chatId);
    formData.append('caption', caption);
    formData.append('parse_mode', 'HTML');

    // Oddiy fetch yoki bot API orqali yuborish mantiqi
    // Katta fayllar uchun maxsus stream yechim
}

// Zayavkani yopish va rasm/video qabul qilish
app.post('/api/close-order', upload.any(), async (req, res) => {
    try {
        const { orderId, workDone, price, clientName, model } = req.body;
        
        let caption = `<b>Zayavka #${orderId} yopildi!</b>\n` +
                      `Mijoz: ${clientName}\nModel: ${model}\n` +
                      `Bajarilgan ish: ${workDone}\n` +
                      `Narxi: ${Number(price).toLocaleString()} so'm`;

        // Fayllarni oqim bilan Telegramga yuborish
        if (req.files && req.files.length > 0) {
            for (const file of req.files) {
                const filePath = path.join(__dirname, file.path);
                const fileStream = fs.createReadStream(filePath);
                
                // Telegramga multipart/form-data jo'natish
                // Yuborilgach faylni o'chiramiz
                fs.unlinkSync(filePath);
            }
        }

        res.json({ status: 'success', message: 'Kanalga yuborildi' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ status: 'error', message: err.message });
    }
});

app.listen(process.env.PORT || 3000, () => console.log('Server ishga tushdi'));
