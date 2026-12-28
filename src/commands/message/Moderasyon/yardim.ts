import { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
const { getEmojis } = EMOJIS;
import giveawayDb = require('../../../handlers/giveawayHandler');

const DASHBOARD_URL = process.env.DASHBOARD_URL || 'https://rumexus-giveaway-bot-production.up.railway.app';

export = {
    name: 'yardım',
    description: 'Tüm çekiliş komutlarını ve web panel bağlantısını gösterir',
    aliases: ['yardim', 'help', 'komutlar'],
    async execute(message: any) {
        const prefix = message.client.prefix || process.env.BOT_PREFIX || '.';
        const isEn = message.guild ? giveawayDb.getGuildSettings(message.guild.id).language === 'en' : false;
        const appId = process.env.DISCORD_CLIENT_ID || process.env.DISCORD_APPLICATION_ID || message.client.user?.id || '';
        const inviteUrl = appId
            ? `https://discord.com/oauth2/authorize?client_id=${appId}&permissions=8&scope=bot%20applications.commands`
            : DASHBOARD_URL;

        const botAvatar = message.client.user?.displayAvatarURL?.({ size: 256 }) || null;

        const embed = new EmbedBuilder()
            .setColor('#5865F2')
            .setTitle(isEn ? '🎉 Rumexus Giveaway — Help Menu' : '🎉 Rumexus Giveaway — Yardım Menüsü')
            .setDescription(
                isEn
                    ? `${getEmojis('PARTY')} Create customizable giveaways with Discord commands or the web dashboard.`
                    : `${getEmojis('PARTY')} Discord komutlarıyla veya web panelden tamamen özelleştirilebilir çekilişler oluşturun.`
            )
            .addFields(
                {
                    name: isEn ? '⚡ Quick Prefix Commands' : '⚡ Hızlı Mesaj Komutları',
                    value: [
                        `\`${prefix}giveaway <süre> <kazanan> <ödül>\` — ${isEn ? 'Quick giveaway' : 'Hızlı çekiliş başlatır'}`,
                        `\`${prefix}giveaway bitir <MesajID>\` — ${isEn ? 'End early' : 'Çekilişi erken bitirir'}`,
                        `\`${prefix}giveaway reroll <MesajID> [sayı]\` — ${isEn ? 'Pick new winners' : 'Yeni kazanan seçer'}`,
                        `\`${prefix}giveaway iptal <MesajID>\` — ${isEn ? 'Cancel giveaway' : 'Çekilişi iptal eder'}`,
                        `\`${prefix}giveaway liste\` — ${isEn ? 'Active giveaways' : 'Aktif çekilişleri listeler'}`,
                        `\`${prefix}giveaway sil <MesajID>\` — ${isEn ? 'Delete giveaway' : 'Çekiliş kaydını siler'}`,
                        `\`${prefix}gw\` / \`${prefix}çekiliş\` — ${isEn ? 'Command aliases' : 'Kısa kullanım'}`,
                    ].join('\n'),
                },
                {
                    name: isEn ? '🛠️ Slash Commands' : '🛠️ Slash Komutları',
                    value: [
                        '`/giveaway create` — ' + (isEn ? 'Advanced giveaway (image, roles, colors, DM)' : 'Gelişmiş çekiliş (görsel, roller, renkler, DM)'),
                        '`/giveaway edit` — ' + (isEn ? 'Edit active giveaway' : 'Aktif çekilişi düzenler'),
                        '`/giveaway end` — ' + (isEn ? 'End early' : 'Erken bitirir'),
                        '`/giveaway reroll` — ' + (isEn ? 'Reroll winners' : 'Yeni kazanan seçer'),
                        '`/giveaway cancel` / `delete` / `list`',
                    ].join('\n'),
                },
                {
                    name: isEn ? '✨ Web Dashboard Features' : '✨ Web Panel Özellikleri',
                    value: [
                        `${getEmojis('SETTINGS')} ${isEn ? 'Scheduled giveaways, templates, logger, TR/EN language' : 'Zamanlanmış çekiliş, şablonlar, log sistemi, TR/EN dil'}`,
                        `${getEmojis('INFO')} ${isEn ? 'Captcha, Drop mode, Secret code, Min/Max entries, Winner thread' : 'Captcha, Drop modu, Gizli kod, Min/Maks katılım, Kazanan konusu'}`,
                        `${getEmojis('LINK')} [Web Paneli Aç](${DASHBOARD_URL})`,
                    ].join('\n'),
                }
            )
            .setFooter({ text: `Rumexus Giveaway • Prefix: ${prefix}` })
            .setTimestamp();

        if (botAvatar) embed.setThumbnail(botAvatar);

        const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder()
                .setLabel(isEn ? 'Web Dashboard' : 'Web Paneli')
                .setStyle(ButtonStyle.Link)
                .setURL(DASHBOARD_URL)
                .setEmoji(getEmojis('LINK')),
            new ButtonBuilder()
                .setLabel(isEn ? 'Invite Bot' : 'Botu Davet Et')
                .setStyle(ButtonStyle.Link)
                .setURL(inviteUrl)
                .setEmoji(getEmojis('PARTY'))
        );

        return message.reply({ embeds: [embed], components: [row] });
    },
};
