import 'dotenv/config';
import {
    Client,
    GatewayIntentBits,
    Events,
    REST,
    Routes,
} from 'discord.js';
import GiveawayManager = require('./handlers/giveawayManager');
import giveawaySlashCommand = require('./commands/slash/Moderasyon/giveaway');
import giveawayMessageCommand = require('./commands/message/Moderasyon/giveaway');
import helpMessageCommand = require('./commands/message/Moderasyon/yardim');
import EMOJIS = require('./utils/emojis');
import { startDashboardServer } from './dashboard/server';

const TOKEN = process.env.DISCORD_TOKEN;
const CLIENT_ID = process.env.DISCORD_CLIENT_ID || process.env.DISCORD_APPLICATION_ID;
const PREFIX = process.env.BOT_PREFIX || '.';

if (!TOKEN) {
    console.error('❌ DISCORD_TOKEN bulunamadı! .env dosyasını kontrol edin.');
    process.exit(1);
}

const client: any = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers,
    ],
});

client.prefix = PREFIX;
client.giveawayManager = new GiveawayManager(client);

function printBanner() {
    console.log('');
    console.log('  ╔══════════════════════════════════════════════╗');
    console.log('  ║         🎉  GIVEAWAY DISCORD BOT  🎉         ║');
    console.log('  ║            SQLite • Standalone               ║');
    console.log('  ╚══════════════════════════════════════════════╝');
    console.log('');
}

function log(emoji: string, tag: string, message: string) {
    const time = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    console.log(`  [${time}] ${emoji} ${tag.padEnd(9)} │ ${message}`);
}

printBanner();

async function registerSlashCommands() {
    if (!CLIENT_ID) {
        log('⚠️', 'KOMUT', 'DISCORD_CLIENT_ID tanımlı değil, slash komutları kaydedilmedi.');
        return;
    }

    const rest = new REST({ version: '10' }).setToken(TOKEN!);
    const body = [giveawaySlashCommand.data.toJSON()];

    try {
        log('🔄', 'KOMUT', 'Slash komutları Discord API\'ye kaydediliyor...');
        await rest.put(Routes.applicationCommands(CLIENT_ID), { body });
        log('✅', 'KOMUT', '/giveaway slash komutu başarıyla kaydedildi.');
    } catch (error) {
        log('❌', 'KOMUT', `Slash komut kayıt hatası: ${error}`);
    }
}

client.once(Events.ClientReady, async (readyClient: any) => {
    console.log('');
    log('🤖', 'BOT', `Giriş yapıldı: ${readyClient.user.tag} (ID: ${readyClient.user.id})`);
    log('🌐', 'SUNUCU', `Aktif sunucu sayısı: ${readyClient.guilds.cache.size} | Prefix: ${PREFIX}`);
    await EMOJIS.loadApplicationEmojis(readyClient);
    await registerSlashCommands();
    await client.giveawayManager.initialize();
    startDashboardServer(client);
    console.log('');
    log('🚀', 'DURUM', 'Giveaway botu tamamen hazır ve çalışıyor!');
    console.log('');
});

// ═══════════════════════════════════════════
// INTERACTION HANDLER (Slash, Buton, Modal)
// ═══════════════════════════════════════════
client.on(Events.InteractionCreate, async (interaction: any) => {
    try {
        // Slash komutlar
        if (interaction.isChatInputCommand()) {
            if (interaction.commandName === giveawaySlashCommand.data.name) {
                await giveawaySlashCommand.execute(interaction);
            }
            return;
        }

        // Buton etkileşimleri
        if (interaction.isButton()) {
            const id: string = interaction.customId;
            if (id.startsWith('giveaway_enter_')) {
                await client.giveawayManager.handleEntry(interaction);
            } else if (id.startsWith('giveaway_captcha_')) {
                await client.giveawayManager.handleCaptchaButton(interaction);
            } else if (id.startsWith('giveaway_leave_')) {
                await client.giveawayManager.handleLeaveButton(interaction);
            } else if (id.startsWith('giveaway_participants_')) {
                await client.giveawayManager.handleParticipants(interaction);
            } else if (id.startsWith('giveaway_remove_')) {
                await client.giveawayManager.handleRemoveButton(interaction);
            }
            return;
        }

        // Modal etkileşimleri
        if (interaction.isModalSubmit()) {
            const id: string = interaction.customId;
            if (id.startsWith('giveaway_remove_modal_')) {
                await client.giveawayManager.handleRemoveModal(interaction);
            } else if (id.startsWith('giveaway_secret_modal_')) {
                await client.giveawayManager.handleSecretCodeModal(interaction);
            }
            return;
        }
    } catch (error) {
        console.error('Interaction hatası:', error);
        const replyPayload = {
            content: `${EMOJIS.ERROR} Bu işlem sırasında beklenmeyen bir hata oluştu.`,
            flags: 64,
        };
        if (interaction.replied || interaction.deferred) {
            await interaction.followUp(replyPayload).catch(() => {});
        } else {
            await interaction.reply(replyPayload).catch(() => {});
        }
    }
});

// ═══════════════════════════════════════════
// MESSAGE COMMAND HANDLER (.giveaway, .gw, .çekiliş)
// ═══════════════════════════════════════════
client.on(Events.MessageCreate, async (message: any) => {
    if (message.author.bot || !message.guild) return;
    if (!message.content.startsWith(PREFIX)) return;

    const args = message.content.slice(PREFIX.length).trim().split(/\s+/);
    const commandName = args.shift()?.toLowerCase();
    if (!commandName) return;

    const isHelpCmd =
        commandName === helpMessageCommand.name ||
        helpMessageCommand.aliases.includes(commandName);

    if (isHelpCmd) {
        try {
            await helpMessageCommand.execute(message);
        } catch (error) {
            console.error('Yardım komutu hatası:', error);
        }
        return;
    }

    const isGiveawayCmd =
        commandName === giveawayMessageCommand.name ||
        giveawayMessageCommand.aliases.includes(commandName);

    if (!isGiveawayCmd) return;

    try {
        await giveawayMessageCommand.execute(message, args);
    } catch (error) {
        console.error('Mesaj komutu hatası:', error);
        await message.reply(`${EMOJIS.ERROR} Komut çalıştırılırken bir hata oluştu.`).catch(() => {});
    }
});

// Temiz kapanış
function shutdown() {
    console.log('');
    log('🛑', 'KAPANIŞ', 'Bot kapatılıyor, timerlar temizleniyor...');
    client.giveawayManager.cleanup();
    client.destroy();
    process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

client.login(TOKEN).catch((err: any) => {
    log('❌', 'GİRİŞ', `Bot giriş hatası: ${err.message}`);
    process.exit(1);
});
