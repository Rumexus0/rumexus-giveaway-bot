import crypto = require('crypto');
import fs = require('fs');
import path = require('path');
import {
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    PermissionFlagsBits,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
    ChannelType,
    AttachmentBuilder,
} from 'discord.js';
import EMOJIS = require('../utils/emojis');
const { getEmojis } = EMOJIS;
import { isValidHttpUrl } from '../utils/imageResolver';
import giveawayDb = require('./giveawayHandler');

class GiveawayManager {
    client!: any;
    timers!: any;
    updateIntervals!: any;
    scheduleTimers!: Map<number, any>;
    pendingCaptchas!: Map<string, { answer: number; expiresAt: number }>;
    sweepInterval!: any;
    constructor(client: any) {
        this.client = client;
        this.timers = new Map();
        this.updateIntervals = new Map();
        this.scheduleTimers = new Map();
        this.pendingCaptchas = new Map();
    }

    async initialize() {
        const activeGiveaways = giveawayDb.getAllActiveGiveaways();
        const ts = () => new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        console.log(`  [${ts()}] 🎉 ÇEKİLİŞ   │ ${activeGiveaways.length} aktif çekiliş bulundu, timerlar kuruluyor...`);
        for (const gw of activeGiveaways) {
            this.scheduleEnd(gw);
            this.scheduleUpdate(gw);
        }
        const pendingSchedules = giveawayDb.getAllPendingSchedules();
        for (const sc of pendingSchedules) {
            this.scheduleStart(sc);
        }
        // Periodic sweep for persistent winner role removals & expired captcha entries
        this.sweepInterval = setInterval(() => this.runHousekeeping(), 60_000);
        await this.runHousekeeping();
        console.log(`  [${ts()}] ✅ ÇEKİLİŞ   │ ${activeGiveaways.length} aktif + ${pendingSchedules.length} zamanlanmış timer kuruldu.`);
    }

    async runHousekeeping() {
        const now = Date.now();
        for (const [key, val] of this.pendingCaptchas) {
            if (now > val.expiresAt) this.pendingCaptchas.delete(key);
        }
        try { giveawayDb.cleanupExpiredSessions(now); } catch {}
        const due = giveawayDb.getDueRoleRemovals(now);
        for (const item of due) {
            try {
                const guild = await this.client.guilds?.fetch?.(item.guild_id).catch(() => null);
                if (guild) {
                    const member = await guild.members.fetch(item.user_id).catch(() => null);
                    if (member) await member.roles.remove(item.role_id).catch(() => {});
                }
            } catch {}
            giveawayDb.deleteRoleRemoval(item.id);
        }
    }

    scheduleStart(sched: any) {
        const timeLeft = sched.start_at - Date.now();
        if (this.scheduleTimers.has(sched.id)) {
            clearTimeout(this.scheduleTimers.get(sched.id));
            this.scheduleTimers.delete(sched.id);
        }
        if (timeLeft <= 0) {
            this.launchScheduledGiveaway(sched.id);
            return;
        }
        const MAX_TIMEOUT = 2147483647;
        if (timeLeft > MAX_TIMEOUT) {
            this.scheduleTimers.set(sched.id, setTimeout(() => {
                const latest = giveawayDb.getScheduledGiveaway(sched.id);
                if (latest && latest.status === 'pending') this.scheduleStart(latest);
            }, MAX_TIMEOUT));
            return;
        }
        this.scheduleTimers.set(sched.id, setTimeout(() => this.launchScheduledGiveaway(sched.id), timeLeft));
    }

    async launchScheduledGiveaway(scheduleId: number) {
        try {
            if (this.scheduleTimers.has(scheduleId)) {
                clearTimeout(this.scheduleTimers.get(scheduleId));
                this.scheduleTimers.delete(scheduleId);
            }
            const sc = giveawayDb.getScheduledGiveaway(scheduleId);
            if (!sc || sc.status !== 'pending') return;

            const channel: any = await this.client.channels.fetch(sc.channel_id).catch(() => null);
            if (!channel || typeof channel.send !== 'function') return;

            let opts: any = {};
            try { opts = JSON.parse(sc.options_json || '{}'); } catch {}

            const endTime = Date.now() + Math.max(10_000, sc.duration_ms);
            const giveawayId = giveawayDb.createGiveaway(
                sc.guild_id, sc.channel_id, sc.host_id, sc.prize, endTime,
                {
                    ...opts,
                    description: sc.description || opts.description || null,
                    winnerCount: sc.winner_count || opts.winnerCount || 1,
                }
            );

            const gw = giveawayDb.getGiveaway(giveawayId);
            const embed = this.buildEmbed(gw);
            const files: AttachmentBuilder[] = [];
            const uploadsDir = path.join(process.cwd(), 'data', 'uploads');
            for (const u of [gw.image_url, gw.thumbnail_url]) {
                if (u && String(u).startsWith('/api/uploads/')) {
                    const name = path.basename(u);
                    const full = path.join(uploadsDir, name);
                    if (fs.existsSync(full)) files.push(new AttachmentBuilder(full, { name }));
                }
            }
            const payload: any = { embeds: [embed], components: this.buildButtons(gw) };
            if (files.length) payload.files = files;
            if (gw.create_message) payload.content = gw.create_message;

            const msg = await channel.send(payload);
            giveawayDb.setMessageId(giveawayId, msg.id);
            giveawayDb.markScheduledLaunched(scheduleId, Number(giveawayId));

            const saved = giveawayDb.getGiveaway(giveawayId);
            this.scheduleEnd(saved);
            this.scheduleUpdate(saved);
            await this.logEvent(
                sc.guild_id,
                'Zamanlanmış Çekiliş Başladı',
                `**Ödül:** ${saved.prize}\n**Kanal:** <#${saved.channel_id}>\n**Kazanan:** ${saved.winner_count}`,
                '#5865F2',
                'create',
                sc.host_id,
                'Scheduler'
            );
        } catch (err) {
            console.error('Zamanlanmış çekiliş başlatma hatası:', err);
        }
    }

    scheduleEnd(giveaway: any) {
        const timeLeft = giveaway.end_time - Date.now();
        if (timeLeft <= 0) { this.endGiveaway(giveaway.id); return; }
        if (this.timers.has(giveaway.id)) clearTimeout(this.timers.get(giveaway.id));
        const MAX_TIMEOUT = 2147483647;
        if (timeLeft > MAX_TIMEOUT) {
            this.timers.set(giveaway.id, setTimeout(() => {
                const latest = giveawayDb.getGiveaway(giveaway.id);
                if (latest && !latest.ended) this.scheduleEnd(latest);
            }, MAX_TIMEOUT));
            return;
        }
        this.timers.set(giveaway.id, setTimeout(() => this.endGiveaway(giveaway.id), timeLeft));
    }

    scheduleUpdate(giveaway: any) {
        if (this.updateIntervals.has(giveaway.id)) clearInterval(this.updateIntervals.get(giveaway.id));
        this.updateIntervals.set(giveaway.id, setInterval(() => this.updateGiveawayEmbed(giveaway.id), 30000));
    }

    async updateGiveawayEmbed(giveawayId: any) {
        try {
            const gw = giveawayDb.getGiveaway(giveawayId);
            if (!gw || gw.ended) {
                if (this.updateIntervals.has(giveawayId)) { clearInterval(this.updateIntervals.get(giveawayId)); this.updateIntervals.delete(giveawayId); }
                return;
            }
            const channel = await this.client.channels.fetch(gw.channel_id).catch(() => null);
            if (!channel || !gw.message_id) return;
            const message = await channel.messages.fetch(gw.message_id).catch(() => null);
            if (!message || typeof message.edit !== 'function') return;
            await message.edit({ embeds: [this.buildEmbed(gw)], components: this.buildButtons(gw) }).catch(() => {});
        } catch (e: any) {}
    }

    // ═══════════════════════════════════════════
    // ÇEKİLİŞİ BİTİR
    // ═══════════════════════════════════════════
    async logEvent(
        guildId: string,
        title: string,
        description: string,
        color = '#5865F2',
        eventType = 'info',
        actorId?: string | null,
        actorName?: string | null
    ) {
        try {
            giveawayDb.addLog(guildId, eventType, title, description, actorId, actorName);
        } catch {}
        try {
            const gSettings = giveawayDb.getGuildSettings(guildId);
            if (!gSettings.logger_enabled || !gSettings.logger_channel_id) return;
            const logCh: any = await this.client.channels.fetch(gSettings.logger_channel_id).catch(() => null);
            if (!logCh || typeof logCh.send !== 'function') return;
            const logEmbed = new EmbedBuilder()
                .setColor(color as any)
                .setTitle(title)
                .setDescription(`${getEmojis('INFO')} ${description}`)
                .setTimestamp();
            if (actorName) {
                logEmbed.setFooter({ text: `${actorName}` });
            }
            await logCh.send({ embeds: [logEmbed] }).catch(() => {});
        } catch {}
    }

    toDiscordImageUrl(url?: string | null): string | null {
        if (!url) return null;
        if (url.startsWith('/api/uploads/')) {
            const name = url.split('/').pop();
            return name ? `attachment://${name}` : null;
        }
        return isValidHttpUrl(url) ? url : null;
    }

    async endGiveaway(giveawayId: any) {
        try {
            const gw = giveawayDb.getGiveaway(giveawayId);
            if (!gw || gw.ended) return;

            if (this.timers.has(giveawayId)) { clearTimeout(this.timers.get(giveawayId)); this.timers.delete(giveawayId); }
            if (this.updateIntervals.has(giveawayId)) { clearInterval(this.updateIntervals.get(giveawayId)); this.updateIntervals.delete(giveawayId); }

            const entryCount = giveawayDb.getEntryCount(giveawayId);
            const winners = (gw.min_participants > 0 && entryCount < gw.min_participants)
                ? []
                : giveawayDb.selectWinners(giveawayId, gw.winner_count);
            giveawayDb.endGiveaway(giveawayId, winners);

            const channel = await this.client.channels.fetch(gw.channel_id).catch(() => null);
            if (!channel) return;
            const message = gw.message_id ? await channel.messages.fetch(gw.message_id).catch(() => null) : null;

            const endDate = new Date(gw.end_time);
            const now = new Date();
            const isToday = endDate.toDateString() === now.toDateString();
            const timeStr = endDate.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
            const footerText = `Sona erdi • ${isToday ? 'bugün' : endDate.toLocaleDateString('tr-TR')} saat ${timeStr}`;

            // Bitmiş embed — SS'teki gibi
            const endEmbed = new EmbedBuilder()
                .setColor(gw.end_color || '#2B2D31')
                .setTitle(gw.prize);

            const endThumb = this.toDiscordImageUrl(gw.thumbnail_url);
            const endImage = this.toDiscordImageUrl(gw.image_url);
            if (endThumb) { try { endEmbed.setThumbnail(endThumb); } catch {} }
            if (endImage) { try { endEmbed.setImage(endImage); } catch {} }

            const disabledRow = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId(`giveaway_enter_${giveawayId}`).setLabel(`${entryCount}`).setStyle(ButtonStyle.Secondary).setEmoji(getEmojis('PARTY')).setDisabled(true),
                new ButtonBuilder().setCustomId(`giveaway_participants_${giveawayId}`).setLabel('Katılımcılar').setStyle(ButtonStyle.Secondary).setEmoji(getEmojis('USER')).setDisabled(true)
            );

            if (winners.length === 0) {
                const isEn = giveawayDb.getGuildSettings(gw.guild_id).language === 'en';
                const minMsg = gw.min_participants > 0 && entryCount < gw.min_participants
                    ? (isEn ? `Not enough participants (minimum ${gw.min_participants}).` : `Minimum katılımcı sayısına (${gw.min_participants}) ulaşılamadığı için çekiliş iptal edildi.`)
                    : (isEn ? 'Not enough participants to determine a winner.' : 'Yeterli katılımcı olmadığı için kazanan belirlenemedi.');
                endEmbed.setDescription([
                    minMsg,
                    '',
                    footerText
                ].join('\n'));
                if (message && typeof message.edit === 'function') await message.edit({ content: `${getEmojis('CONFETTI')} **${isEn ? 'GIVEAWAY ENDED' : 'ÇEKİLİŞ BİTTİ'}** ${getEmojis('CONFETTI')}`, embeds: [endEmbed], components: [disabledRow] }).catch(() => {});
                await channel.send({ content: `${getEmojis('PARTY')} **${gw.prize}** ${isEn ? 'has ended!' : 'çekilişi sona erdi!'}\n${getEmojis('SAD')} ${minMsg}` }).catch(() => {});
            } else {
                const isEn = giveawayDb.getGuildSettings(gw.guild_id).language === 'en';
                const winnerMentions = winners.map(w => `<@${w}>`).join(', ');
                endEmbed.setDescription([
                    `${isEn ? (winners.length > 1 ? 'Winners' : 'Winner') : (`Kazanan${winners.length > 1 ? 'lar' : ''}`)}: ${winnerMentions}`,
                    '',
                    footerText
                ].join('\n'));

                if (message && typeof message.edit === 'function') await message.edit({ content: `${getEmojis('CONFETTI')} **${isEn ? 'GIVEAWAY ENDED' : 'ÇEKİLİŞ BİTTİ'}** ${getEmojis('CONFETTI')}`, embeds: [endEmbed], components: [disabledRow] }).catch(() => {});

                // ═══ Kanala embed bildirim mesajı ═══
                const messageLink = gw.message_id ? `https://discord.com/channels/${gw.guild_id}/${gw.channel_id}/${gw.message_id}` : null;

                const announceDesc = [
                    `${winnerMentions}, **${gw.prize}** çekilişini kazandı!`,
                    ``,
                    `• Çekiliş Sahibi: <@${gw.host_id}>`
                ];
                if (gw.message_id) announceDesc.push(`• Yeniden Çekme Komutu: \`/giveaway reroll ${gw.message_id}\``);

                const channelAnnounceEmbed = new EmbedBuilder()
                    .setColor('#2B2D31')
                    .setDescription(announceDesc.join('\n'));

                const sendPayload: any = {
                    content: `Tebrikler! ${getEmojis('PARTY')}`,
                    embeds: [channelAnnounceEmbed],
                };

                if (messageLink) {
                    const channelLinkRow = new ActionRowBuilder().addComponents(
                        new ButtonBuilder()
                            .setLabel('Çekiliş Mesajı')
                            .setStyle(ButtonStyle.Link)
                            .setURL(messageLink)
                            .setEmoji(getEmojis('LINK'))
                    );
                    sendPayload.components = [channelLinkRow];
                }

                await channel.send(sendPayload).catch(() => {});

                // ═══ Kazananlara rol ver (+ opsiyonel süre sonunda geri al) ═══
                if (gw.winners_role_id) {
                    const guild = await this.client.guilds.fetch(gw.guild_id).catch(() => null);
                    if (guild) {
                        for (const winnerId of winners) {
                            try {
                                const member = await guild.members.fetch(winnerId).catch(() => null);
                                if (member) {
                                    await member.roles.add(gw.winners_role_id).catch(() => {});
                                    if (gw.winner_role_remove_ms > 0) {
                                        giveawayDb.addRoleRemoval(gw.guild_id, winnerId, gw.winners_role_id, Date.now() + gw.winner_role_remove_ms);
                                    }
                                }
                            } catch (e: any) {}
                        }
                    }
                }

                // ═══ Kazanan Thread Oluştur ═══
                if (gw.create_winner_thread && message && typeof message.startThread === 'function') {
                    try {
                        const threadType = gw.winner_thread_type === 'public'
                            ? ChannelType.PublicThread
                            : ChannelType.PrivateThread;
                        const thread = await message.startThread({
                            name: `Kazananlar — ${String(gw.prize).slice(0, 75)}`,
                            autoArchiveDuration: 1440,
                            type: threadType,
                        }).catch(() => null);
                        if (thread) {
                            const customMsg = gw.winner_thread_message ? `\n\n${gw.winner_thread_message}` : '';
                            await thread.send({
                                content: `${getEmojis('CONFETTI')} **${gw.prize}** kazananları: ${winnerMentions} (Çekiliş sahibi: <@${gw.host_id}>)${customMsg}`,
                            }).catch(() => {});
                            for (const wId of winners) {
                                await thread.members.add(wId).catch(() => {});
                            }
                            if (gw.host_id) await thread.members.add(gw.host_id).catch(() => {});
                        }
                    } catch {}
                }

                // ═══ Sunucu ayarlarını oku (DM / Logger) ═══
                const gSettings = giveawayDb.getGuildSettings(gw.guild_id);

                // ═══ Kazananlara DM embed gönder ═══
                const serverName = channel.guild?.name || 'Sunucu';
                const dmEndDate = new Date(gw.end_time);
                const dateStr = dmEndDate.toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric' });
                const dmTimeStr = dmEndDate.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });

                if (gSettings.dm_winners) {
                    for (const winnerId of winners) {
                        try {
                            const user = await this.client.users.fetch(winnerId).catch(() => null);
                            if (user) {
                                const dmEmbed = new EmbedBuilder()
                                    .setColor('#2B2D31')
                                    .setAuthor({ name: 'Tebrikler!', iconURL: 'https://cdn.discordapp.com/emojis/1088541689487212614.webp' })
                                    .setDescription([
                                        `Tebrikler! **${serverName}** sunucusunda **${gw.prize}** çekilişini kazandınız!`,
                                        gw.winners_dm_message ? `\n${gw.winners_dm_message.replace(/{prize}/g, gw.prize).replace(/{server}/g, serverName)}` : ''
                                    ].filter(Boolean).join('\n'))
                                    .setFooter({ text: `${dateStr} ${dmTimeStr}` });

                                const dmPayload: any = { embeds: [dmEmbed] };

                                if (messageLink) {
                                    const dmLinkRow = new ActionRowBuilder().addComponents(
                                        new ButtonBuilder()
                                            .setLabel('Çekiliş Mesajı')
                                            .setStyle(ButtonStyle.Link)
                                            .setURL(messageLink)
                                            .setEmoji(getEmojis('LINK'))
                                    );
                                    dmPayload.components = [dmLinkRow];
                                }

                                await user.send(dmPayload).catch(() => {});
                            }
                        } catch (e: any) {}
                    }
                }

                // ═══ Çekiliş sahibine (Host) DM gönder ═══
                if (gSettings.dm_host && gw.host_id) {
                    try {
                        const hostUser = await this.client.users.fetch(gw.host_id).catch(() => null);
                        if (hostUser) {
                            const hostEmbed = new EmbedBuilder()
                                .setColor('#5865F2')
                                .setTitle('Çekilişiniz Sona Erdi')
                                .setDescription([
                                    `**${serverName}** sunucusundaki **${gw.prize}** çekilişiniz sona erdi.`,
                                    `Kazanan${winners.length > 1 ? 'lar' : ''}: ${winnerMentions}`,
                                    `Toplam Katılım: **${entryCount}**`,
                                ].join('\n'))
                                .setTimestamp();
                            await hostUser.send({ embeds: [hostEmbed] }).catch(() => {});
                        }
                    } catch (e: any) {}
                }

                // ═══ Logger kanalına kayıt düş ═══
                await this.logEvent(
                    gw.guild_id,
                    gSettings.language === 'en' ? 'Giveaway Ended' : 'Çekiliş Sona Erdi',
                    [
                        `**${gSettings.language === 'en' ? 'Prize' : 'Ödül'}:** ${gw.prize}`,
                        `**${gSettings.language === 'en' ? 'Channel' : 'Kanal'}:** <#${gw.channel_id}>`,
                        `**${gSettings.language === 'en' ? 'Participants' : 'Katılımcı'}:** ${entryCount}`,
                        `**${gSettings.language === 'en' ? 'Winners' : 'Kazananlar'}:** ${winnerMentions}`,
                    ].join('\n'),
                    '#3BA55D',
                    'end',
                    null,
                    'System'
                );
            }
        } catch (error: any) {
            console.error('Giveaway bitirme hatası:', error);
        }
    }

    async rerollGiveaway(giveawayId: any, count = null) {
        const gw = giveawayDb.getGiveaway(giveawayId);
        if (!gw || !gw.ended) return null;
        const newWinners = giveawayDb.selectWinners(giveawayId, count || gw.winner_count);
        giveawayDb.updateWinners(giveawayId, newWinners);
        return newWinners;
    }

    // ═══════════════════════════════════════════
    // KATILIM İŞLEMİ (Buton)
    // ═══════════════════════════════════════════
    async handleEntry(interaction: any) {
        const giveawayId = parseInt(interaction.customId.split('_')[2]);
        const gw = giveawayDb.getGiveaway(giveawayId);

        if (!gw || gw.ended) return interaction.reply({ content: `${EMOJIS.ERROR} Bu çekiliş sona erdi.`, flags: 64 });

        const isEn = giveawayDb.getGuildSettings(gw.guild_id).language === 'en';
        const userId = interaction.user.id;

        // Zaten katılmışsa — ayrılma butonu göster
        if (giveawayDb.hasEntered(giveawayId, userId)) {
            const leaveRow = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId(`giveaway_leave_${giveawayId}`)
                    .setLabel(isEn ? 'Leave Giveaway' : 'Çekilişten Ayrıl')
                    .setStyle(ButtonStyle.Danger)
            );
            return interaction.reply({
                content: isEn ? 'You already entered this giveaway! Click below to leave.' : 'Bu çekilişe zaten katıldınız! Ayrılmak istiyorsanız "Çekilişten Ayrıl" butonuna tıklayın!',
                components: [leaveRow],
                flags: 64
            });
        }

        const member = interaction.member;
        const denyMsg = (fallback: string) =>
            gw.entry_deny_message ? `${EMOJIS.ERROR} ${gw.entry_deny_message}` : `${EMOJIS.ERROR} ${fallback}`;

        // Kara liste rolü (her zaman engeller)
        if (gw.blacklist_role_id && member.roles.cache.has(gw.blacklist_role_id)) {
            return interaction.reply({ content: denyMsg('Kara listede olduğunuz için bu çekilişe katılamazsınız.'), flags: 64 });
        }

        // Maksimum katılımcı kontrolü
        const currentCount = giveawayDb.getEntryCount(giveawayId);
        if (gw.max_participants > 0 && currentCount >= gw.max_participants) {
            return interaction.reply({ content: denyMsg('Bu çekiliş maksimum katılımcı sayısına ulaştı.'), flags: 64 });
        }

        // Bypass kontrolü
        const canBypass = gw.bypass_role_id && member.roles.cache.has(gw.bypass_role_id);

        if (!canBypass) {
            // Rol gereksinimi
            if (gw.required_role_id && !member.roles.cache.has(gw.required_role_id)) {
                return interaction.reply({ content: denyMsg(`Bu çekilişe katılmak için <@&${gw.required_role_id}> rolüne sahip olmalısınız.`), flags: 64 });
            }
            // Sunucuda minimum bulunma süresi (gün)
            if (gw.required_server_age_days > 0 && member.joinedTimestamp) {
                const daysInServer = (Date.now() - member.joinedTimestamp) / (24 * 60 * 60 * 1000);
                if (daysInServer < gw.required_server_age_days) {
                    return interaction.reply({
                        content: denyMsg(`Bu çekilişe katılmak için sunucuda en az **${gw.required_server_age_days} gün** bulunmalısınız.`),
                        flags: 64,
                    });
                }
            }
            // Hesap yaşı (gün)
            if (gw.required_account_age_days > 0 && interaction.user?.createdTimestamp) {
                const accountDays = (Date.now() - interaction.user.createdTimestamp) / (24 * 60 * 60 * 1000);
                if (accountDays < gw.required_account_age_days) {
                    return interaction.reply({
                        content: denyMsg(`Bu çekilişe katılmak için Discord hesabınız en az **${gw.required_account_age_days} günlük** olmalıdır.`),
                        flags: 64,
                    });
                }
            }
        }

        // Gizli kod varsa modal aç
        if (gw.secret_code) {
            const modal = new ModalBuilder()
                .setCustomId(`giveaway_secret_modal_${giveawayId}`)
                .setTitle('Gizli Katılım Kodu');
            const codeInput = new TextInputBuilder()
                .setCustomId('secret_code')
                .setLabel('Çekilişin gizli kodunu girin')
                .setStyle(TextInputStyle.Short)
                .setRequired(true);
            modal.addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(codeInput));
            return interaction.showModal(modal);
        }

        // Captcha doğrulaması (çekiliş veya sunucu ayarında açıksa)
        const needCaptcha = Boolean(gw.require_captcha || giveawayDb.getGuildSettings(gw.guild_id).require_captcha);
        if (needCaptcha) {
            const a = crypto.randomInt(2, 16);
            const b = crypto.randomInt(2, 16);
            const answer = a + b;
            const choices = new Set<number>([answer]);
            while (choices.size < 4) {
                const offset = crypto.randomInt(-6, 7);
                const candidate = answer + (offset === 0 ? 1 : offset);
                if (candidate > 0) choices.add(candidate);
            }
            const shuffled = [...choices].sort(() => crypto.randomInt(-1, 2));
            this.pendingCaptchas.set(`${userId}:${giveawayId}`, { answer, expiresAt: Date.now() + 60_000 });

            const row = new ActionRowBuilder().addComponents(
                shuffled.map((val) =>
                    new ButtonBuilder()
                        .setCustomId(`giveaway_captcha_${giveawayId}_${val}`)
                        .setLabel(String(val))
                        .setStyle(ButtonStyle.Secondary)
                )
            );
            return interaction.reply({
                content: isEn
                    ? `${getEmojis('LOCK')} **Verification:** Pick the correct answer to enter (60s):\n**${a} + ${b} = ?**`
                    : `${getEmojis('LOCK')} **Doğrulama:** Çekilişe katılmak için doğru cevabı seçin (60 sn):\n**${a} + ${b} = ?**`,
                components: [row],
                flags: 64,
            });
        }

        // Bonus giriş
        let entries = 1;
        if (gw.bonus_role_id && member.roles.cache.has(gw.bonus_role_id)) {
            entries = gw.bonus_entries || 2;
        }

        giveawayDb.addEntry(giveawayId, userId, entries);

        const embed = this.buildEmbed(gw);
        const buttons = this.buildButtons(gw);
        await interaction.update({ embeds: [embed], components: buttons }).catch(() => {});

        const bonusText = entries > 1
            ? (isEn ? ` (**${entries}x** bonus entries!)` : ` (**${entries}x** bonus giriş!)`)
            : '';
        const confirmText = gw.entry_confirm_message
            ? `${EMOJIS.SUCCESS} ${gw.entry_confirm_message}${bonusText}`
            : `${EMOJIS.SUCCESS} ${isEn ? 'You entered the giveaway!' : 'Çekilişe katıldınız!'}${bonusText}`;
        await interaction.followUp({ content: confirmText, flags: 64 }).catch(() => {});

        // Drop modu veya max katılımcı dolunca otomatik bitir
        const updatedCount = giveawayDb.getEntryCount(giveawayId);
        if ((gw.drop_mode && updatedCount >= gw.winner_count) || (gw.max_participants > 0 && updatedCount >= gw.max_participants)) {
            await this.endGiveaway(giveawayId);
        }
    }

    async handleCaptchaButton(interaction: any) {
        const parts = interaction.customId.split('_');
        const giveawayId = parseInt(parts[2], 10);
        const picked = parseInt(parts[3], 10);
        const key = `${interaction.user.id}:${giveawayId}`;
        const pending = this.pendingCaptchas.get(key);
        this.pendingCaptchas.delete(key);

        const gw = giveawayDb.getGiveaway(giveawayId);
        if (!gw || gw.ended) {
            return interaction.update({ content: `${EMOJIS.ERROR} This giveaway has ended / sona erdi.`, components: [] });
        }
        const isEn = giveawayDb.getGuildSettings(gw.guild_id).language === 'en';
        if (!pending || Date.now() > pending.expiresAt) {
            return interaction.update({
                content: `${EMOJIS.ERROR} ${isEn ? 'Verification expired. Please click **Join** again.' : 'Doğrulama süresi doldu. Lütfen tekrar **Katıl** butonuna basın.'}`,
                components: [],
            });
        }
        if (picked !== pending.answer) {
            return interaction.update({
                content: `${EMOJIS.ERROR} ${isEn ? 'Wrong answer! Click **Join** to try again.' : 'Yanlış cevap! Tekrar **Katıl** butonuna basıp yeni soruyu çözün.'}`,
                components: [],
            });
        }
        if (giveawayDb.hasEntered(giveawayId, interaction.user.id)) {
            return interaction.update({
                content: `${EMOJIS.INFO} ${isEn ? 'You already entered this giveaway.' : 'Zaten bu çekilişe katıldınız.'}`,
                components: [],
            });
        }

        let entries = 1;
        if (gw.bonus_role_id && interaction.member?.roles?.cache?.has(gw.bonus_role_id)) {
            entries = gw.bonus_entries || 2;
        }
        giveawayDb.addEntry(giveawayId, interaction.user.id, entries);
        await this.updateGiveawayEmbed(giveawayId);

        const bonusText = entries > 1
            ? (isEn ? ` (**${entries}x** bonus entries!)` : ` (**${entries}x** bonus giriş!)`)
            : '';
        const confirmText = gw.entry_confirm_message
            ? `${EMOJIS.SUCCESS} ${gw.entry_confirm_message}${bonusText}`
            : `${EMOJIS.SUCCESS} ${isEn ? 'Verified! You entered the giveaway.' : 'Doğrulama başarılı! Çekilişe katıldınız.'}${bonusText}`;
        await interaction.update({ content: confirmText, components: [] });

        const updatedCount = giveawayDb.getEntryCount(giveawayId);
        if ((gw.drop_mode && updatedCount >= gw.winner_count) || (gw.max_participants > 0 && updatedCount >= gw.max_participants)) {
            await this.endGiveaway(giveawayId);
        }
    }

    async handleSecretCodeModal(interaction: any) {
        const giveawayId = parseInt(interaction.customId.split('_')[3], 10);
        const gw = giveawayDb.getGiveaway(giveawayId);
        if (!gw || gw.ended) return interaction.reply({ content: `${EMOJIS.ERROR} Bu çekiliş sona erdi.`, flags: 64 });
        const entered = interaction.fields.getTextInputValue('secret_code').trim().toLowerCase();
        if (!gw.secret_code || entered !== String(gw.secret_code).trim().toLowerCase()) {
            const msg = gw.entry_deny_message ? `${EMOJIS.ERROR} ${gw.entry_deny_message}` : `${EMOJIS.ERROR} Girilen gizli kod yanlış.`;
            return interaction.reply({ content: msg, flags: 64 });
        }
        const member = interaction.member;
        let entries = 1;
        if (gw.bonus_role_id && member.roles.cache.has(gw.bonus_role_id)) entries = gw.bonus_entries || 2;
        giveawayDb.addEntry(giveawayId, interaction.user.id, entries);
        await this.updateGiveawayEmbed(giveawayId);
        const confirmText = gw.entry_confirm_message
            ? `${EMOJIS.SUCCESS} ${gw.entry_confirm_message}`
            : `${EMOJIS.SUCCESS} Doğru kod! Çekilişe katıldınız!`;
        await interaction.reply({ content: confirmText, flags: 64 });
        const updatedCount = giveawayDb.getEntryCount(giveawayId);
        if ((gw.drop_mode && updatedCount >= gw.winner_count) || (gw.max_participants > 0 && updatedCount >= gw.max_participants)) {
            await this.endGiveaway(giveawayId);
        }
    }

    // ═══════════════════════════════════════════
    // ÇEKİLİŞTEN AYRILMA (Buton)
    // ═══════════════════════════════════════════
    async handleLeaveButton(interaction: any) {
        const giveawayId = parseInt(interaction.customId.split('_')[2]);
        const gw = giveawayDb.getGiveaway(giveawayId);

        if (!gw || gw.ended) return interaction.reply({ content: `${EMOJIS.ERROR} Bu çekiliş sona erdi.`, flags: 64 });

        const userId = interaction.user.id;

        if (!giveawayDb.hasEntered(giveawayId, userId)) {
            return interaction.reply({ content: `${EMOJIS.ERROR} Zaten bu çekilişte değilsiniz.`, flags: 64 });
        }

        giveawayDb.removeEntry(giveawayId, userId);
        this.updateGiveawayEmbed(giveawayId);

        const isEn = giveawayDb.getGuildSettings(gw.guild_id).language === 'en';
        return interaction.update({
            content: gw.entry_remove_message
                ? `${getEmojis('LEAVE')} ${gw.entry_remove_message}`
                : `${getEmojis('LEAVE')} ${isEn ? 'You have left the giveaway.' : 'Çekilişten başarıyla ayrıldınız.'}`,
            components: []
        });
    }

    // ═══════════════════════════════════════════
    // KATILIMCI LİSTESİ (Buton)
    // ═══════════════════════════════════════════
    async handleParticipants(interaction: any) {
        const giveawayId = parseInt(interaction.customId.split('_')[2]);
        const gw = giveawayDb.getGiveaway(giveawayId);
        if (!gw) return interaction.reply({ content: `${EMOJIS.ERROR} Çekiliş bulunamadı.`, flags: 64 });

        const entries = giveawayDb.getEntries(giveawayId);
        if (entries.length === 0) return interaction.reply({ content: `${getEmojis('LIST')} Henüz katılımcı yok.`, flags: 64 });

        const list = entries.slice(0, 30).map((e: any, i: any) => `${i + 1}. <@${e.user_id}> — **${e.entries}** katılım hakkı`).join('\n');
        const embed = new EmbedBuilder()
            .setColor('#2B2D31')
            .setTitle(`Katılımcılar — ${gw.prize}`)
            .setDescription(`${getEmojis('USERS')} ` + list + (entries.length > 30 ? `\n\n... ve ${entries.length - 30} kişi daha` : ''))
            .setFooter({ text: `Toplam: ${entries.length} katılımcı` })
            .setTimestamp();

        if (giveawayDb.hasGiveawayPermission(interaction.member, interaction.guild.id, 'manager')) {
            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId(`giveaway_remove_${giveawayId}`)
                    .setLabel('Katılımcı Kaldır')
                    .setStyle(ButtonStyle.Danger)
                    .setEmoji(getEmojis('TRASH'))
            );
            return interaction.reply({ embeds: [embed], components: [row], flags: 64 });
        }

        return interaction.reply({ embeds: [embed], flags: 64 });
    }

    // ═══════════════════════════════════════════
    // KATILIMCI KALDIRMA (Modal Aç)
    // ═══════════════════════════════════════════
    async handleRemoveButton(interaction: any) {
        const giveawayId = parseInt(interaction.customId.split('_')[2]);
        const gw = giveawayDb.getGiveaway(giveawayId);
        if (!gw) return interaction.reply({ content: `${EMOJIS.ERROR} Çekiliş bulunamadı.`, flags: 64 });
        if (!giveawayDb.hasGiveawayPermission(interaction.member, gw.guild_id, 'manager')) {
            return interaction.reply({ content: `${EMOJIS.ERROR} Katılımcı kaldırmak için yetkiniz yok.`, flags: 64 });
        }

        const modal = new ModalBuilder()
            .setCustomId(`giveaway_remove_modal_${giveawayId}`)
            .setTitle('Katılımcı Kaldır');

        const userIdInput = new TextInputBuilder()
            .setCustomId('userId')
            .setLabel('Kaldırılacak Kullanıcı ID')
            .setStyle(TextInputStyle.Short)
            .setPlaceholder('Örn: 123456789012345678')
            .setRequired(true);

        const firstActionRow = new ActionRowBuilder<TextInputBuilder>().addComponents(userIdInput);
        modal.addComponents(firstActionRow);

        await interaction.showModal(modal);
    }

    // ═══════════════════════════════════════════
    // KATILIMCI KALDIRMA (Modal Gönder)
    // ═══════════════════════════════════════════
    async handleRemoveModal(interaction: any) {
        const giveawayId = parseInt(interaction.customId.split('_')[3]);
        const userId = interaction.fields.getTextInputValue('userId').trim();
        const gw = giveawayDb.getGiveaway(giveawayId);
        if (!gw) return interaction.reply({ content: `${EMOJIS.ERROR} Çekiliş bulunamadı.`, flags: 64 });
        if (!giveawayDb.hasGiveawayPermission(interaction.member, gw.guild_id, 'manager')) {
            return interaction.reply({ content: `${EMOJIS.ERROR} Katılımcı kaldırmak için yetkiniz yok.`, flags: 64 });
        }

        const removed = giveawayDb.removeEntry(giveawayId, userId);
        if (removed) {
            this.updateGiveawayEmbed(giveawayId); // Katılımcı sayısı değiştiği için güncelle
            await this.logEvent(
                gw.guild_id,
                'Katılımcı Çıkarıldı',
                `**Ödül:** ${gw.prize}\n**Kullanıcı:** <@${userId}> (\`${userId}\`)`,
                '#F0B232',
                'entry_remove',
                interaction.user?.id,
                interaction.user?.tag || interaction.user?.username
            );
            return interaction.reply({ content: `${EMOJIS.SUCCESS} <@${userId}> adlı kullanıcı çekilişten başarıyla çıkarıldı.`, flags: 64 });
        } else {
            return interaction.reply({ content: `${EMOJIS.ERROR} Bu ID'ye sahip bir kullanıcı çekilişte bulunamadı.`, flags: 64 });
        }
    }

    // ═══════════════════════════════════════════
    // EMBED — SS'teki Giveaway Boat formatı
    // ═══════════════════════════════════════════
    buildEmbed(gw: any) {
        const entryCount = giveawayDb.getEntryCount(gw.id);
        const endTimestamp = Math.floor(gw.end_time / 1000);

        // Bitiş zamanı için güzel format
        const endDate = new Date(gw.end_time);
        const now = new Date();
        let footerText = 'Bitiyor';

        // Yarın/bugün kontrolü
        const isToday = endDate.toDateString() === now.toDateString();
        const tomorrow = new Date(now); tomorrow.setDate(tomorrow.getDate() + 1);
        const isTomorrow = endDate.toDateString() === tomorrow.toDateString();

        const timeStr = endDate.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
        if (isToday) footerText = `Bitiyor • bugün saat ${timeStr}`;
        else if (isTomorrow) footerText = `Bitiyor • yarın saat ${timeStr}`;
        else footerText = `Bitiyor • ${endDate.toLocaleDateString('tr-TR')} saat ${timeStr}`;

        const isEn = giveawayDb.getGuildSettings(gw.guild_id).language === 'en';
        const joinEmoji = gw.custom_emoji || getEmojis('PARTY');
        const reqLines = [
            gw.required_role_id ? `${isEn ? 'Required role' : 'Şu role sahip olmalı'}: <@&${gw.required_role_id}>` : '',
            gw.required_server_age_days > 0 ? `${isEn ? 'Min server age' : 'Sunucuda en az'} **${gw.required_server_age_days} ${isEn ? 'days' : 'gün'}**` : '',
            gw.required_account_age_days > 0 ? `${isEn ? 'Min account age' : 'Hesap yaşı en az'} **${gw.required_account_age_days} ${isEn ? 'days' : 'gün'}**` : '',
            gw.min_participants > 0 ? `${isEn ? 'Min participants' : 'Min. katılımcı'}: **${gw.min_participants}**` : '',
            gw.max_participants > 0 ? `${isEn ? 'Max participants' : 'Maks. katılımcı'}: **${gw.max_participants}**` : '',
            gw.secret_code ? `${isEn ? 'Secret code required' : 'Gizli kod gerekli'}` : '',
        ].filter(Boolean);

        const embed = new EmbedBuilder()
            .setColor(gw.color || '#2B2D31')
            .setTitle(gw.prize)
            .setDescription([
                gw.description ? `${gw.description}\n` : '',
                gw.drop_mode
                    ? (isEn ? `First **${gw.winner_count}** to click ${joinEmoji} wins!` : `İlk **${gw.winner_count}** kişi ${joinEmoji} butonuna tıklayıp kazanır!`)
                    : (isEn ? `Click ${joinEmoji} to enter!` : `Katılmak için ${joinEmoji} butonuna tıkla!`),
                `${isEn ? 'Winners' : 'Kazananlar'}: **${gw.winner_count}**`,
                `${isEn ? 'Hosted by' : 'Çekiliş Sahibi'}: <@${gw.host_id}>`,
                `${isEn ? 'Ends' : 'Süre'}: <t:${endTimestamp}:R>`,
                reqLines.length ? `\n${reqLines.join('\n')}` : ''
            ].filter(Boolean).join('\n'))
            .setFooter({ text: isEn ? footerText.replace('Bitiyor', 'Ends').replace('bugün saat', 'today at').replace('yarın saat', 'tomorrow at').replace('saat', 'at') : footerText });

        const thumbUrl = this.toDiscordImageUrl(gw.thumbnail_url);
        const imageUrl = this.toDiscordImageUrl(gw.image_url);
        if (thumbUrl) { try { embed.setThumbnail(thumbUrl); } catch {} }
        if (imageUrl) { try { embed.setImage(imageUrl); } catch {} }

        return embed;
    }

    buildButtons(gw: any) {
        const entryCount = giveawayDb.getEntryCount(gw.id);
        const isEn = giveawayDb.getGuildSettings(gw.guild_id).language === 'en';
        const enterBtn = new ButtonBuilder()
            .setCustomId(`giveaway_enter_${gw.id}`)
            .setLabel(`${entryCount}`)
            .setStyle(ButtonStyle.Primary);
        try {
            enterBtn.setEmoji(gw.custom_emoji || getEmojis('PARTY'));
        } catch {
            enterBtn.setEmoji(getEmojis('PARTY'));
        }
        return [new ActionRowBuilder().addComponents(
            enterBtn,
            new ButtonBuilder().setCustomId(`giveaway_participants_${gw.id}`).setLabel(isEn ? 'Participants' : 'Katılımcılar').setStyle(ButtonStyle.Secondary).setEmoji(getEmojis('USER'))
        )];
    }

    cleanup() {
        if (this.sweepInterval) clearInterval(this.sweepInterval);
        for (const [, t] of this.timers) clearTimeout(t);
        for (const [, i] of this.updateIntervals) clearInterval(i);
        for (const [, t] of this.scheduleTimers) clearTimeout(t);
        this.timers.clear();
        this.updateIntervals.clear();
        this.scheduleTimers.clear();
    }
}

export = GiveawayManager;
