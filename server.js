const express = require('express');
const multer = require('multer');
const axios = require('axios');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

// O'z ma'lumotlaringizni kiriting
const TELEGRAM_BOT_TOKEN = 'TOKENINGIZNI_SHU_YERGA_YAZING';
const TELEGRAM_CHANNEL_ID = 'KANAL_ID_YOKI_CHAT_ID';

// Xotirada vaqtincha saqlash uchun Multer sozlamasi
const storage = multer.memoryStorage();
const upload = multer({ storage: storage });

app.use(express.static('public')); // Frontend fayllaringiz joylashgan papka
app.use(express.json());

// ASOSIY API: Buyurtmani qabul qilish va Telegramga yuborish
app.post('/api/orders', upload.single('media'), async (req, res) => {
    try {
        const { serviceName, serviceType, description } = req.body;
        const file = req.file;

        if (!serviceName || !file) {
            return res.status(400).json({ message: 'Xizmat nomi va rasm/video majburiy.' });
        }

        // Xabar matnini shakllantirish
        const messageText = `
📦 <b>Yangi buyurtma kelib tushdi!</b>

<b>Xizmat nomi:</b> ${serviceName}
<b>Turi:</b> ${serviceType}
<b>Tavsif:</b> ${description || 'Yo\'q'}
        `.trim();

        // Faylni Telegramga yuborish
        const formData = new FormData();
        formData.append('chat_id', TELEGRAM_CHANNEL_ID);
        formData.append('caption', messageText);
        formData.append('parse_mode', 'HTML');

        const isVideo = file.mimetype.startsWith('video');
        const endpoint = isVideo 
            ? `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendVideo` 
            : `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendPhoto`;

        // Buffer-ni Blob ko'rinishida yuborish
        formData.append('document', new Blob([file.buffer], { type: file.mimetype }), file.originalname);

        const response = await axios.post(endpoint, formData, {
            headers: {
                ...formData.getHeaders()
            }
        });

        if (response.data.ok) {
            return res.status(200).json({ message: 'Buyurtma muvaffaqiyatli qabul qilindi va kanallga yuborildi!' });
        } else {
            throw new Error(response.data.description || 'Telegramga yuborishda xato');
        }

    } catch (error) {
        console.error('Xatolik:', error.message);
        return res.status(500).json({ message: 'Serverda xatolik yuz berdi. Iltimos, keyinroq urinib ko\'ring.' });
    }
});

app.listen(PORT, () => {
    console.log(`Server ${PORT}-portda ishga tushdi.`);
});
