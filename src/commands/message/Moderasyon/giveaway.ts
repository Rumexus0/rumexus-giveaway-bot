import { EmbedBuilder, PermissionFlagsBits, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
const { getEmojis } = EMOJIS;
import { resolveImageUrl } from '../../../utils/imageResolver';
import giveawayDb = require('../../../handlers/giveawayHandler');
import ms = require('ms');

export = {
    name: 'giveaway',
    description: 'Çekiliş sistemi',
    category: 'Moderasyon',
    aliases: ['gw', 'çekiliş'],
    usage: '<oluştur|bitir|reroll|liste|sil|iptal> [seçenekler]',
    async execute(message: any, args: any) {
        // Yetki kontrolü (ManageGuild veya panelden ayarlanan Oluşturucu/Yönetici rolleri)
        const firstArg = args[0]?.toLowerCase();
        const reqLevel = ['bitir', 'end', 'iptal', 'cancel', 'sil', 'delete', 'log'].includes(firstArg) ? 'manager' : 'creator';
        if (!giveawayDb.hasGiveawayPermission(message.member, message.guild.id, reqLevel)) {
            return message.reply(`${EMOJIS.ERROR} Bu komutu kullanmak için **Sunucuyu Yönet** yetkisine veya ayarlanmış çekiliş rolüne ihtiyacınız var.`);
        }

        const prefix = message.client.prefix || process.env.BOT_PREFIX || '.';

        let sub = args[0]?.toLowerCase();

        // Kısayol kontrolü: Eğer komut alt seçeneklerden biri değilse ama geçerli bir süreyse, 'oluştur' varsay.
        if (sub && !['oluştur', 'olustur', 'start', 'create', 'bitir', 'end', 'reroll', 'liste', 'list', 'sil', 'delete', 'iptal', 'cancel', 'log'].includes(sub)) {
            if ((ms(sub as any) as unknown as number)) {
                args.unshift('oluştur');
                sub = 'oluştur';
            }
        }

        if (!sub) {
            const embed = new EmbedBuilder()
                .setColor('#5865F2')
                .setTitle('Çekiliş Komutları')
                .setDescription([
                    `**\`${prefix}giveaway <süre> <kazanan> <ödül>\`**`,
                    '> Yeni bir çekiliş oluşturur (Hızlı kullanım)',
                    `> Örnek: \`${prefix}giveaway 1h 1 Discord Nitro\``,
                    '> Süre: `10m`, `1h`, `1d`, `7d` vb.',
                    '',
                    `**\`${prefix}giveaway bitir <MesajID>\`**`,
                    '> Çekilişi erken bitirir',
                    '',
                    `**\`${prefix}giveaway reroll <MesajID> [kazanan sayısı]\`**`,
                    '> Yeni kazanan seçer',
                    '',
                    `**\`${prefix}giveaway iptal <MesajID>\`**`,
                    '> Çekilişi iptal eder',
                    '',
                    `**\`${prefix}giveaway liste\`**`,
                    '> Aktif çekilişleri listeler',
                    '',
                    `**\`${prefix}giveaway sil <MesajID>\`**`,
                    '> Çekiliş kaydını siler',
                    '',
                    `**${EMOJIS.INFO} Gelişmiş Özellikler:**`,
                    '> Daha detaylı bir çekiliş (görsel, özel roller, açıklamalar) oluşturmak için lütfen **`/giveaway`** slash (eğik çizgi) komutunu kullanın.'
                ].join('\n'))
                .setTimestamp();
            return message.reply({ embeds: [embed] });
        }

        // ═══════════════════════════════════════════
        // OLUŞTUR
        // ═══════════════════════════════════════════
        if (sub === 'oluştur' || sub === 'olustur' || sub === 'start' || sub === 'create') {
            if (args.length < 4) {
                return message.reply(`${EMOJIS.ERROR} Kullanım: \`${prefix}giveaway <süre> <kazanan sayısı> <ödül>\`\nÖrnek: \`${prefix}giveaway 1h 1 Discord Nitro\``);
            }

            const durationStr = args[1];
            const duration = (ms(durationStr as any) as unknown as number);
            if (!duration || duration < 10000) {
                return message.reply(`${EMOJIS.ERROR} Geçersiz süre. Örnekler: \`10m\`, \`1h\`, \`12h\`, \`1d\`, \`7d\``);
            }
            if (duration > 30 * 24 * 60 * 60 * 1000) {
                return message.reply(`${EMOJIS.ERROR} Çekiliş süresi en fazla 30 gün olabilir.`);
            }

            const winnerCount = parseInt(args[2]);
            if (isNaN(winnerCount) || winnerCount < 1 || winnerCount > 20) {
                return message.reply(`${EMOJIS.ERROR} Kazanan sayısı 1-20 arasında olmalıdır.`);
            }

            // Ödül ve gelişmiş seçenekleri ayır
            const remaining = args.slice(3).join(' ');
            const options = this.parseOptions(remaining, message);
            if (options.imageUrl) {
                options.imageUrl = await resolveImageUrl(options.imageUrl);
            }

            const endTime = Date.now() + duration;

            try {
                const giveawayId = giveawayDb.createGiveaway(
                    message.guild.id, message.channel.id, message.author.id,
                    options.prize, endTime, {
                        winnerCount,
                        description: options.description,
                        requiredRoleId: options.requiredRoleId,
                        bonusRoleId: options.bonusRoleId,
                        bonusEntries: options.bonusEntries,
                        imageUrl: options.imageUrl
                    }
                );

                const giveaway = giveawayDb.getGiveaway(giveawayId);
                const manager = message.client.giveawayManager;

                const embed = manager.buildEmbed(giveaway);
                const components = manager.buildButtons(giveaway);

                const msg = await message.channel.send({ embeds: [embed], components: components });
                giveawayDb.setMessageId(giveawayId, msg.id);

                // Timer kur
                manager.scheduleEnd(giveaway);
                manager.scheduleUpdate(giveaway);

                // Başarı mesajı
                const successEmbed = new EmbedBuilder()
                    .setColor('#57F287')
                    .setDescription(`${EMOJIS.SUCCESS} Çekiliş oluşturuldu! **Mesaj ID:** \`${msg.id}\``)
                    .setTimestamp();

                const confirmMsg = await message.reply({ embeds: [successEmbed] });
                setTimeout(() => confirmMsg.delete().catch(() => {}), 5000);

                // Orijinal komutu sil
                message.delete().catch(() => {});

            } catch (error) {
                console.error('Giveaway oluşturma hatası:', error);
                message.reply(`${EMOJIS.ERROR} Çekiliş oluşturulurken bir hata oluştu.`);
            }
        }

        // ═══════════════════════════════════════════
        // BİTİR (ERKEN)
        // ═══════════════════════════════════════════
        else if (sub === 'bitir' || sub === 'end') {
            const msgId = args[1];
            if (!msgId) return message.reply(`${EMOJIS.ERROR} Çekilişin mesaj ID'sini belirtin. Örnek: \`.giveaway bitir 123456789\``);

            const giveaway = giveawayDb.getGiveawayByMessage(msgId);
            if (!giveaway || giveaway.guild_id !== message.guild.id) {
                return message.reply(`${EMOJIS.ERROR} Bu mesaj ID'si ile bir çekiliş bulunamadı.`);
            }
            if (giveaway.ended) {
                return message.reply(`${EMOJIS.ERROR} Bu çekiliş zaten bitmiş.`);
            }

            await message.client.giveawayManager.endGiveaway(giveaway.id);
            message.reply({ embeds: [new EmbedBuilder().setColor('#57F287').setDescription(`${EMOJIS.SUCCESS} Çekiliş başarıyla bitirildi.`)] });
        }

        // ═══════════════════════════════════════════
        // REROLL
        // ═══════════════════════════════════════════
        else if (sub === 'reroll') {
            const msgId = args[1];
            if (!msgId) return message.reply(`${EMOJIS.ERROR} Çekilişin mesaj ID'sini belirtin. Örnek: \`.giveaway reroll 123456789\``);

            const giveaway = giveawayDb.getGiveawayByMessage(msgId);
            if (!giveaway || giveaway.guild_id !== message.guild.id) {
                return message.reply(`${EMOJIS.ERROR} Bu mesaj ID'si ile bir çekiliş bulunamadı.`);
            }
            if (!giveaway.ended) {
                return message.reply(`${EMOJIS.ERROR} Çekiliş henüz bitmedi. Reroll yapmak için önce bitirin.`);
            }

            const count = parseInt(args[2]) || giveaway.winner_count;
            const newWinners = await message.client.giveawayManager.rerollGiveaway(giveaway.id, count);

            if (!newWinners || newWinners.length === 0) {
                return message.reply(`${EMOJIS.ERROR} Yeterli katılımcı olmadığı için yeni kazanan seçilemedi.`);
            }

            const winnerMentions = newWinners.map((w: any) => `<@${w}>`).join(', ');

            // Çekiliş kanalına mesaj gönder
            const channel = message.guild.channels.cache.get(giveaway.channel_id);
            if (channel) {
                await channel.send({
                    content: `${getEmojis('REFRESH')} **${giveaway.prize}** çekilişi yeniden çekildi!\n${getEmojis('CONFETTI')} Yeni kazanan${newWinners.length > 1 ? 'lar' : ''}: ${winnerMentions}`
                }).catch(() => {});
            }

            message.reply({ embeds: [new EmbedBuilder().setColor('#57F287').setDescription(`${EMOJIS.SUCCESS} Yeni kazanan${newWinners.length > 1 ? 'lar' : ''}: ${winnerMentions}`)] });
        }

        // ═══════════════════════════════════════════
        // İPTAL
        // ═══════════════════════════════════════════
        else if (sub === 'iptal' || sub === 'cancel') {
            const msgId = args[1];
            if (!msgId) return message.reply(`${EMOJIS.ERROR} Çekilişin mesaj ID'sini belirtin.`);

            const giveaway = giveawayDb.getGiveawayByMessage(msgId);
            if (!giveaway || giveaway.guild_id !== message.guild.id) {
                return message.reply(`${EMOJIS.ERROR} Bu mesaj ID'si ile bir çekiliş bulunamadı.`);
            }
            if (giveaway.ended) {
                return message.reply(`${EMOJIS.ERROR} Bu çekiliş zaten bitmiş.`);
            }

            // Timer temizle
            const manager = message.client.giveawayManager;
            if (manager.timers.has(giveaway.id)) { clearTimeout(manager.timers.get(giveaway.id)); manager.timers.delete(giveaway.id); }
            if (manager.updateIntervals.has(giveaway.id)) { clearInterval(manager.updateIntervals.get(giveaway.id)); manager.updateIntervals.delete(giveaway.id); }

            giveawayDb.cancelGiveaway(giveaway.id);

            // Mesajı güncelle
            try {
                const ch = message.guild.channels.cache.get(giveaway.channel_id);
                if (ch && giveaway.message_id) {
                    const msg = await ch.messages.fetch(giveaway.message_id).catch(() => null);
                    if (msg) {
                        const cancelledEmbed = new EmbedBuilder()
                            .setColor('#ED4245')
                            .setTitle('ÇEKİLİŞ İPTAL EDİLDİ')
                            .setDescription(`~~**${giveaway.prize}**~~\n\nBu çekiliş ${message.author} tarafından iptal edildi.`)
                            .setTimestamp();

                        const disabledRow = new ActionRowBuilder().addComponents(
                            new ButtonBuilder().setCustomId(`giveaway_enter_${giveaway.id}`).setLabel('İptal Edildi').setStyle(ButtonStyle.Secondary).setEmoji(getEmojis('PARTY')).setDisabled(true)
                        );

                        await msg.edit({ embeds: [cancelledEmbed], components: [disabledRow] });
                    }
                }
            } catch (e) {}

            message.reply({ embeds: [new EmbedBuilder().setColor('#ED4245').setDescription(`${EMOJIS.SUCCESS} Çekiliş iptal edildi.`)] });
        }

        // ═══════════════════════════════════════════
        // LİSTE
        // ═══════════════════════════════════════════
        else if (sub === 'liste' || sub === 'list') {
            const active = giveawayDb.getActiveGiveaways(message.guild.id);
            if (active.length === 0) {
                return message.reply(`${EMOJIS.LIST} Aktif çekiliş bulunamadı.`);
            }

            const list = active.map((g: any, index: any) => {
                const endTs = Math.floor(g.end_time / 1000);
                const entries = giveawayDb.getEntryCount(g.id);
                return `**#${index + 1}** — ${g.prize} *(ID: ${g.message_id || 'Yükleniyor'})*\n> ${getEmojis('CLOCK')} <t:${endTs}:R> • ${getEmojis('USERS')} ${entries} katılımcı • ${getEmojis('TROPHY')} ${g.winner_count} kazanan`;
            }).join('\n\n');

            const embed = new EmbedBuilder()
                .setColor('#5865F2')
                .setTitle(`Aktif Çekilişler (${active.length})`)
                .setDescription(list)
                .setTimestamp();

            message.reply({ embeds: [embed] });
        }

        // ═══════════════════════════════════════════
        // SİL
        // ═══════════════════════════════════════════
        else if (sub === 'sil' || sub === 'delete') {
            const msgId = args[1];
            if (!msgId) return message.reply(`${EMOJIS.ERROR} Çekilişin mesaj ID'sini belirtin.`);

            const giveaway = giveawayDb.getGiveawayByMessage(msgId);
            if (!giveaway || giveaway.guild_id !== message.guild.id) {
                return message.reply(`${EMOJIS.ERROR} Bu mesaj ID'si ile bir çekiliş bulunamadı.`);
            }

            // Mesajı sil
            try {
                const ch = message.guild.channels.cache.get(giveaway.channel_id);
                if (ch && giveaway.message_id) {
                    const msg = await ch.messages.fetch(giveaway.message_id).catch(() => null);
                    if (msg) await msg.delete().catch(() => {});
                }
            } catch (e) {}

            // Timer temizle
            const manager = message.client.giveawayManager;
            if (manager.timers.has(giveaway.id)) { clearTimeout(manager.timers.get(giveaway.id)); manager.timers.delete(giveaway.id); }
            if (manager.updateIntervals.has(giveaway.id)) { clearInterval(manager.updateIntervals.get(giveaway.id)); manager.updateIntervals.delete(giveaway.id); }

            giveawayDb.deleteGiveaway(giveaway.id);
            message.reply({ embeds: [new EmbedBuilder().setColor('#57F287').setDescription(`${EMOJIS.SUCCESS} Çekiliş silindi.`)] });
        }

        // ═══════════════════════════════════════════
        // LOG KANALI AYARLA (.giveaway log #kanal | kapat)
        // ═══════════════════════════════════════════
        else if (sub === 'log') {
            const arg = args[1]?.toLowerCase();
            const current = giveawayDb.getGuildSettings(message.guild.id);
            if (!arg) {
                const status = current.logger_enabled && current.logger_channel_id
                    ? `<#${current.logger_channel_id}> (Açık)`
                    : 'Kapalı';
                return message.reply({
                    embeds: [new EmbedBuilder().setColor('#5865F2').setDescription(`${EMOJIS.INFO} Mevcut log kanalı: ${status}\nAyarlamak için: \`${prefix}giveaway log #kanal\`\nKapatmak için: \`${prefix}giveaway log kapat\``)],
                });
            }
            if (arg === 'kapat' || arg === 'off' || arg === 'disable') {
                giveawayDb.saveGuildSettings(message.guild.id, { ...current, logger_enabled: false });
                return message.reply({ embeds: [new EmbedBuilder().setColor('#ED4245').setDescription(`${EMOJIS.SUCCESS} Log kanalı kapatıldı.`)] });
            }
            const channel = message.mentions.channels.first() || message.guild.channels.cache.get(args[1]);
            if (!channel || !channel.isTextBased()) {
                return message.reply(`${EMOJIS.ERROR} Geçerli bir metin kanalı etiketleyin. Örnek: \`${prefix}giveaway log #cekilis-log\``);
            }
            giveawayDb.saveGuildSettings(message.guild.id, { ...current, logger_enabled: true, logger_channel_id: channel.id });
            await message.client.giveawayManager.logEvent(
                message.guild.id,
                'Log Kanalı Ayarlandı',
                `**Kanal:** <#${channel.id}>`,
                '#5865F2',
                'settings',
                message.author.id,
                message.author.tag || message.author.username
            );
            return message.reply({ embeds: [new EmbedBuilder().setColor('#57F287').setDescription(`${EMOJIS.SUCCESS} Log kanalı <#${channel.id}> olarak ayarlandı ve aktif edildi.`)] });
        }

        else {
            message.reply(`${EMOJIS.ERROR} Bilinmeyen alt komut. \`.giveaway\` yazarak kullanılabilir komutları görün.`);
        }
    },

    // ═══════════════════════════════════════════
    // GELİŞMİŞ SEÇENEKLERİ AYIKLA
    // ═══════════════════════════════════════════
    parseOptions(text: any, message: any) {
        let prize = text;
        let description = null;
        let requiredRoleId = null;
        let bonusRoleId = null;
        let bonusEntries = 2;
        let imageUrl = null;

        // --açıklama
        const descMatch = text.match(/--açıklama\s+(.+?)(?=\s--|\s*$)/i);
        if (descMatch) {
            description = descMatch[1].trim();
            prize = prize.replace(descMatch[0], '').trim();
        }

        // --rol
        const roleMatch = text.match(/--rol\s+<@&(\d+)>/i);
        if (roleMatch) {
            requiredRoleId = roleMatch[1];
            prize = prize.replace(roleMatch[0], '').trim();
        }

        // --bonus @rol sayı
        const bonusMatch = text.match(/--bonus\s+<@&(\d+)>\s+(\d+)/i);
        if (bonusMatch) {
            bonusRoleId = bonusMatch[1];
            bonusEntries = parseInt(bonusMatch[2]) || 2;
            prize = prize.replace(bonusMatch[0], '').trim();
        }

        // --resim
        const imageMatch = text.match(/--resim\s+(\S+)/i);
        if (imageMatch) {
            imageUrl = imageMatch[1];
            prize = prize.replace(imageMatch[0], '').trim();
        }

        return { prize, description, requiredRoleId, bonusRoleId, bonusEntries, imageUrl };
    }
};
