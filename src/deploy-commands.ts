import 'dotenv/config';
import { REST, Routes } from 'discord.js';
import giveawaySlashCommand = require('./commands/slash/Moderasyon/giveaway');

const TOKEN = process.env.DISCORD_TOKEN;
const CLIENT_ID = process.env.DISCORD_CLIENT_ID || process.env.DISCORD_APPLICATION_ID;

if (!TOKEN || !CLIENT_ID) {
    console.error('❌ .env dosyasında DISCORD_TOKEN ve DISCORD_CLIENT_ID tanımlı olmalıdır.');
    process.exit(1);
}

const rest = new REST({ version: '10' }).setToken(TOKEN);

(async () => {
    try {
        console.log('🔄 Slash komutları kaydediliyor...');
        await rest.put(Routes.applicationCommands(CLIENT_ID), {
            body: [giveawaySlashCommand.data.toJSON()],
        });
        console.log('✅ /giveaway komutu başarıyla kaydedildi.');
    } catch (error) {
        console.error('❌ Slash komut kayıt hatası:', error);
        process.exit(1);
    }
})();
