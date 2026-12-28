import 'dotenv/config';
import fs from 'fs';
import path from 'path';

const TOKEN = process.env.DISCORD_TOKEN;
const APP_ID = process.env.DISCORD_APPLICATION_ID || process.env.DISCORD_CLIENT_ID;
const EMOJI_DIR = path.join(process.cwd(), 'assets', 'emojis');

if (!TOKEN || !APP_ID) {
    console.error('❌ .env dosyasında DISCORD_TOKEN ve DISCORD_APPLICATION_ID tanımlı olmalıdır.');
    process.exit(1);
}

const API_BASE = `https://discord.com/api/v10/applications/${APP_ID}/emojis`;
const HEADERS = {
    Authorization: `Bot ${TOKEN}`,
    'Content-Type': 'application/json',
};

function sleep(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchExistingEmojis(): Promise<Map<string, any>> {
    const res = await fetch(API_BASE, { headers: HEADERS });
    if (!res.ok) {
        const text = await res.text();
        throw new Error(`Mevcut emojiler alınamadı (${res.status}): ${text}`);
    }
    const data: any = await res.json();
    const map = new Map<string, any>();
    for (const item of data.items || []) {
        map.set(item.name, item);
    }
    return map;
}

async function uploadEmoji(name: string, filePath: string): Promise<any> {
    const buf = fs.readFileSync(filePath);
    const dataUri = `data:image/png;base64,${buf.toString('base64')}`;

    while (true) {
        const res = await fetch(API_BASE, {
            method: 'POST',
            headers: HEADERS,
            body: JSON.stringify({ name, image: dataUri }),
        });

        if (res.status === 429) {
            const retryData: any = await res.json().catch(() => ({}));
            const waitMs = Math.ceil((retryData.retry_after || 2) * 1000) + 250;
            console.log(`⏳ Rate limit, ${waitMs}ms bekleniyor...`);
            await sleep(waitMs);
            continue;
        }

        if (!res.ok) {
            const text = await res.text();
            throw new Error(`${name} yüklenemedi (${res.status}): ${text}`);
        }

        return await res.json();
    }
}

async function main() {
    if (!fs.existsSync(EMOJI_DIR)) {
        console.error(`❌ Emoji klasörü bulunamadı: ${EMOJI_DIR}`);
        process.exit(1);
    }

    const files = fs.readdirSync(EMOJI_DIR).filter((f) => f.endsWith('.png')).sort();
    console.log(`🔍 Discord Developer Portal mevcut emojileri kontrol ediliyor (App ID: ${APP_ID})...`);
    const existing = await fetchExistingEmojis();
    console.log(`📦 Portalda mevcut emoji sayısı: ${existing.size}`);

    let uploaded = 0;
    let skipped = 0;

    for (const file of files) {
        const name = path.basename(file, '.png');
        if (existing.has(name)) {
            console.log(`⏭️  Zaten var: ${name} -> <:${name}:${existing.get(name).id}>`);
            skipped++;
            continue;
        }

        const created = await uploadEmoji(name, path.join(EMOJI_DIR, file));
        existing.set(name, created);
        console.log(`✅ Yüklendi: ${name} -> <:${created.name}:${created.id}>`);
        uploaded++;
        await sleep(300);
    }

    console.log(`\n🎉 Tamamlandı! Yüklenen: ${uploaded}, Zaten mevcut: ${skipped}, Toplam: ${existing.size}`);
}

main().catch((err) => {
    console.error('❌ Hata:', err.message);
    process.exit(1);
});
