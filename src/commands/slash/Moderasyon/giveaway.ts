import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, ChannelType, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import EMOJIS = require('../../../utils/emojis');
const { getEmojis } = EMOJIS;
import { resolveImageUrl } from '../../../utils/imageResolver';
import giveawayDb = require('../../../handlers/giveawayHandler');
import ms = require('ms');

export = {
    data: new SlashCommandBuilder().setIntegrationTypes([0]).setContexts([0])
        .setName('giveaway')
        .setDescription('Kapsamlı ve gelişmiş çekiliş sistemi')
        .addSubcommand(sub =>
            sub.setName('create')
                .setDescription('Yeni bir çekiliş oluşturur')
                .addStringOption(opt => opt.setName('duration').setDescription('Çekiliş süresi (Örn: 10m, 1h, 1d)').setRequired(true))
                .addIntegerOption(opt => opt.setName('winners').setDescription('Kazanan sayısı').setRequired(true).setMinValue(1).setMaxValue(50))
                .addStringOption(opt => opt.setName('prize').setDescription('Çekiliş ödülü').setRequired(true))
                .addChannelOption(opt => opt.setName('channel').setDescription('Çekilişin gönderileceği kanal').addChannelTypes(ChannelType.GuildText))
                .addUserOption(opt => opt.setName('host').setDescription('Çekilişi düzenleyen kişi (Varsayılan: Siz)'))
                .addStringOption(opt => opt.setName('description').setDescription('Çekiliş açıklaması'))
                .addRoleOption(opt => opt.setName('required-role').setDescription('Katılım için zorunlu rol'))
                .addRoleOption(opt => opt.setName('requirement-bypass-role').setDescription('Tüm zorunlulukları es geçen (bypass) rol'))
                .addRoleOption(opt => opt.setName('giveaway-winners-role').setDescription('Kazananlara verilecek rol'))
                .addStringOption(opt => opt.setName('giveaway-create-message').setDescription('Çekiliş oluşturulduğunda kanal dışına atılacak mesaj (@everyone vb.)'))
                .addStringOption(opt => opt.setName('giveaway-winners-dm-message').setDescription('Kazananlara atılacak DM mesajı (Değişkenler: {prize}, {server})'))
                .addStringOption(opt => opt.setName('image').setDescription('Çekiliş embedinin altındaki büyük görsel (URL)'))
                .addStringOption(opt => opt.setName('thumbnail').setDescription('Çekiliş embedinin sağ üstündeki küçük görsel (URL)'))
                .addStringOption(opt => opt.setName('color').setDescription('Çekiliş embedinin rengi (Örn: #5865F2)'))
                .addStringOption(opt => opt.setName('end-color').setDescription('Çekiliş bittiğinde embedin alacağı renk (Örn: #ED4245)'))
                .addRoleOption(opt => opt.setName('bonus-role').setDescription('Bonus giriş hakkı verecek rol'))
                .addIntegerOption(opt => opt.setName('bonus-entries').setDescription('Bonus rolün vereceği ekstra giriş hakkı (Varsayılan: 2)'))
        )
        .addSubcommand(sub =>
            sub.setName('end')
                .setDescription('Bir çekilişi erkenden bitirir')
                .addStringOption(opt => opt.setName('message-id').setDescription('Çekiliş mesajının ID numarası').setRequired(true))
        )
        .addSubcommand(sub =>
            sub.setName('edit')
                .setDescription('Aktif bir çekilişi düzenler')
                .addStringOption(opt => opt.setName('message-id').setDescription('Çekiliş mesajının ID numarası').setRequired(true))
                .addStringOption(opt => opt.setName('prize').setDescription('Yeni çekiliş ödülü'))
                .addStringOption(opt => opt.setName('duration').setDescription('Süre eklentisi (Örn: 10m, 1h). Şimdiki zamana eklenir.'))
                .addIntegerOption(opt => opt.setName('winners').setDescription('Yeni kazanan sayısı').setMinValue(1).setMaxValue(50))
                .addStringOption(opt => opt.setName('image').setDescription('Yeni büyük görsel (URL)'))
                .addStringOption(opt => opt.setName('thumbnail').setDescription('Yeni küçük görsel (URL)'))
        )
        .addSubcommand(sub =>
            sub.setName('reroll')
                .setDescription('Bitmiş bir çekiliş için yeni kazanan(lar) seçer')
                .addStringOption(opt => opt.setName('message-id').setDescription('Çekiliş mesajının ID numarası').setRequired(true))
                .addIntegerOption(opt => opt.setName('winners').setDescription('Seçilecek yeni kazanan sayısı'))
        )
        .addSubcommand(sub =>
            sub.setName('cancel')
                .setDescription('Bir çekilişi iptal eder (Kazanan seçilmez)')
                .addStringOption(opt => opt.setName('message-id').setDescription('Çekiliş mesajının ID numarası').setRequired(true))
        )
        .addSubcommand(sub =>
            sub.setName('delete')
                .setDescription('Bir çekilişi veritabanından ve kanaldan siler')
                .addStringOption(opt => opt.setName('message-id').setDescription('Çekiliş mesajının ID numarası').setRequired(true))
        )
        .addSubcommand(sub =>
            sub.setName('list')
                .setDescription('Aktif çekilişleri listeler')
        )
        .addSubcommand(sub =>
            sub.setName('log')
                .setDescription('Çekiliş log kanalını ayarlar veya kapatır')
                .addChannelOption(opt => opt.setName('channel').setDescription('Logların gönderileceği metin kanalı').addChannelTypes(ChannelType.GuildText))
                .addBooleanOption(opt => opt.setName('enabled').setDescription('Log sistemini aç/kapat'))
        ),

    async execute(interaction: any) {
        const sub = interaction.options.getSubcommand();
        const manager = interaction.client.giveawayManager;
        const requiredLevel = ['create', 'reroll', 'list'].includes(sub) ? 'creator' : 'manager';

        if (!giveawayDb.hasGiveawayPermission(interaction.member, interaction.guild.id, requiredLevel)) {
            return interaction.reply({
                content: `${EMOJIS.ERROR} Bu alt komutu kullanmak için **Sunucuyu Yönet** yetkisine veya ayarlanmış çekiliş rolüne ihtiyacınız var.`,
                flags: 64,
            });
        }

        if (!manager) {
            return interaction.reply({ content: `${EMOJIS.ERROR} Çekiliş sistemi henüz başlatılmadı. Lütfen biraz bekleyin.`, flags: 64 });
        }

        // ═══════════════════════════════════════════
        // CREATE
        // ═══════════════════════════════════════════
        if (sub === 'create') {
            await interaction.deferReply({ flags: 64 });

            const durationStr = interaction.options.getString('duration');
            const duration = ms(durationStr as any) as unknown as number;

            if (!duration || duration < 10000) {
                return interaction.editReply({ content: `${EMOJIS.ERROR} Geçersiz süre belirttiniz. Örnek: \`10m\`, \`1h\`, \`1d\`` });
            }
            if (duration > 30 * 24 * 60 * 60 * 1000) {
                return interaction.editReply({ content: `${EMOJIS.ERROR} Çekiliş süresi en fazla 30 gün olabilir.` });
            }

            const channel = interaction.options.getChannel('channel') || interaction.channel;
            const host = interaction.options.getUser('host') || interaction.user;
            
            const rawImage = interaction.options.getString('image');
            const rawThumbnail = interaction.options.getString('thumbnail');
            const resolvedImage = rawImage ? await resolveImageUrl(rawImage) : null;
            const resolvedThumbnail = rawThumbnail ? await resolveImageUrl(rawThumbnail) : null;

            if (rawImage && !resolvedImage) {
                return interaction.editReply({ content: `${EMOJIS.ERROR} Geçersiz görsel (image) linki girdiniz. Lütfen geçerli bir web veya görsel URL'si girin.` });
            }
            if (rawThumbnail && !resolvedThumbnail) {
                return interaction.editReply({ content: `${EMOJIS.ERROR} Geçersiz küçük görsel (thumbnail) linki girdiniz. Lütfen geçerli bir web veya görsel URL'si girin.` });
            }

            const options = {
                winnerCount: interaction.options.getInteger('winners'),
                prize: interaction.options.getString('prize'),
                description: interaction.options.getString('description'),
                requiredRoleId: interaction.options.getRole('required-role')?.id,
                bypassRoleId: interaction.options.getRole('requirement-bypass-role')?.id,
                winnersRoleId: interaction.options.getRole('giveaway-winners-role')?.id,
                createMessage: interaction.options.getString('giveaway-create-message'),
                winnersDmMessage: interaction.options.getString('giveaway-winners-dm-message'),
                imageUrl: resolvedImage,
                thumbnailUrl: resolvedThumbnail,
                color: interaction.options.getString('color') || '#2B2D31',
                endColor: interaction.options.getString('end-color') || '#2B2D31',
                bonusRoleId: interaction.options.getRole('bonus-role')?.id,
                bonusEntries: interaction.options.getInteger('bonus-entries') || 2
            };

            const endTime = Date.now() + duration;
            
            // Önizleme embed'i
            const endDate = new Date(endTime);
            const now = new Date();
            let footerText = 'Bitiyor';
            const isToday = endDate.toDateString() === now.toDateString();
            const tomorrow = new Date(now); tomorrow.setDate(tomorrow.getDate() + 1);
            const isTomorrow = endDate.toDateString() === tomorrow.toDateString();
            const timeStr = endDate.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
            if (isToday) footerText = `Bitiyor • bugün saat ${timeStr}`;
            else if (isTomorrow) footerText = `Bitiyor • yarın saat ${timeStr}`;
            else footerText = `Bitiyor • ${endDate.toLocaleDateString('tr-TR')} saat ${timeStr}`;

            const previewEmbed = new EmbedBuilder()
                .setColor(options.color)
                .setTitle(options.prize)
                .setDescription([
                    options.description ? `${options.description}\n` : '',
                    `Katılmak için ${getEmojis('PARTY')} butonuna tıkla!`,
                    `Kazananlar: **${options.winnerCount}**`,
                    `Çekiliş Sahibi: <@${host.id}>`,
                    `Süre: **${durationStr}**\n`,
                    options.requiredRoleId ? `Şu role sahip olmalı: <@&${options.requiredRoleId}>` : ''
                ].filter(Boolean).join('\n'))
                .setFooter({ text: footerText });

            if (options.thumbnailUrl) previewEmbed.setThumbnail(options.thumbnailUrl);
            if (options.imageUrl) previewEmbed.setImage(options.imageUrl);

            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('gw_edit').setLabel('Edit').setStyle(ButtonStyle.Primary).setEmoji(getEmojis('EDIT')),
                new ButtonBuilder().setCustomId('gw_start').setLabel('Start').setStyle(ButtonStyle.Success).setEmoji(getEmojis('PLAY')),
                new ButtonBuilder().setCustomId('gw_cancel').setLabel('Cancel').setStyle(ButtonStyle.Danger).setEmoji(getEmojis('CANCEL'))
            );

            const replyMsg = await interaction.editReply({ 
                content: `${EMOJIS.WARN} Çekiliş önizlemesini kontrol edin ve başlatmak için **"Start"** butonuna tıklayın. Bu mesaj 15 dakika içinde sona erer. ${EMOJIS.WARN}`, 
                embeds: [previewEmbed], 
                components: [row] 
            });

            const collector = replyMsg.createMessageComponentCollector({ time: 15 * 60 * 1000 });

            collector.on('collect', async (i: any) => {
                if (i.user.id !== interaction.user.id) {
                    return i.reply({ content: `${EMOJIS.ERROR} Bu butonları sadece komutu kullanan kişi kullanabilir.`, flags: 64 });
                }

                if (i.customId === 'gw_cancel') {
                    collector.stop('cancelled');
                    return i.update({ content: `${EMOJIS.ERROR} Çekiliş oluşturma iptal edildi.`, embeds: [], components: [] });
                }

                if (i.customId === 'gw_edit') {
                    return i.reply({ content: `${EMOJIS.ERROR} Düzenleme özelliği yakında eklenecek. Şimdilik iptal edip yeniden oluşturabilirsiniz.`, flags: 64 });
                }

                if (i.customId === 'gw_start') {
                    collector.stop('started');
                    try {
                        const giveawayId = giveawayDb.createGiveaway(
                            interaction.guild.id, channel.id, host.id, options.prize, endTime, options
                        );

                        const giveaway = giveawayDb.getGiveaway(giveawayId);
                        const embed = manager.buildEmbed(giveaway);
                        const buttons = manager.buildButtons(giveaway);

                        const msgOpts: any = { embeds: [embed], components: buttons };
                        if (options.createMessage) msgOpts.content = options.createMessage;

                        const msg = await channel.send(msgOpts);
                        giveawayDb.setMessageId(giveawayId, msg.id);

                        manager.scheduleEnd(giveaway);
                        manager.scheduleUpdate(giveaway);

                        await i.update({ content: `${EMOJIS.SUCCESS} Çekiliş başarıyla başlatıldı! Kanal: ${channel}\nMesaj ID: **${msg.id}**`, embeds: [], components: [] });
                    } catch (error) {
                        console.error('Giveaway oluşturma hatası:', error);
                        await i.update({ content: `${EMOJIS.ERROR} Çekiliş oluşturulurken bir hata meydana geldi.`, embeds: [], components: [] });
                    }
                }
            });

            collector.on('end', (collected: any, reason: any) => {
                if (reason === 'time') {
                    interaction.editReply({ content: `${EMOJIS.LOADING} Süre dolduğu için çekiliş oluşturma iptal edildi.`, embeds: [], components: [] }).catch(() => {});
                }
            });
        }

        // ═══════════════════════════════════════════
        // END
        // ═══════════════════════════════════════════
        else if (sub === 'end') {
            await interaction.deferReply({ flags: 64 });
            const msgId = interaction.options.getString('message-id');
            const gw = giveawayDb.getGiveawayByMessage(msgId);

            if (!gw || gw.guild_id !== interaction.guild.id) {
                return interaction.editReply({ content: `${EMOJIS.ERROR} Bu mesaj ID'si ile bir çekiliş bulunamadı.` });
            }
            if (gw.ended) {
                return interaction.editReply({ content: `${EMOJIS.ERROR} Bu çekiliş zaten sona ermiş.` });
            }

            await manager.endGiveaway(gw.id);
            await interaction.editReply({ content: `${EMOJIS.SUCCESS} Çekiliş başarıyla bitirildi.` });
        }

        // ═══════════════════════════════════════════
        // EDIT
        // ═══════════════════════════════════════════
        else if (sub === 'edit') {
            await interaction.deferReply({ flags: 64 });
            const msgId = interaction.options.getString('message-id');
            const gw = giveawayDb.getGiveawayByMessage(msgId);

            if (!gw || gw.guild_id !== interaction.guild.id) {
                return interaction.editReply({ content: `${EMOJIS.ERROR} Bu mesaj ID'si ile bir çekiliş bulunamadı.` });
            }
            if (gw.ended || gw.cancelled) {
                return interaction.editReply({ content: `${EMOJIS.ERROR} Bu çekiliş zaten sona ermiş veya iptal edilmiş.` });
            }

            const prize = interaction.options.getString('prize');
            const durationStr = interaction.options.getString('duration');
            const winners = interaction.options.getInteger('winners');
            const image = interaction.options.getString('image');
            const thumbnail = interaction.options.getString('thumbnail');

            const updates: any = {};
            if (prize) updates.prize = prize;
            if (winners) updates.winner_count = winners;
            if (image) {
                const resolvedImage = await resolveImageUrl(image);
                if (!resolvedImage) {
                    return interaction.editReply({ content: `${EMOJIS.ERROR} Geçersiz görsel (image) linki girdiniz.` });
                }
                updates.image_url = resolvedImage;
            }
            if (thumbnail) {
                const resolvedThumbnail = await resolveImageUrl(thumbnail);
                if (!resolvedThumbnail) {
                    return interaction.editReply({ content: `${EMOJIS.ERROR} Geçersiz küçük görsel (thumbnail) linki girdiniz.` });
                }
                updates.thumbnail_url = resolvedThumbnail;
            }

            if (durationStr) {
                const duration = ms(durationStr as any) as unknown as number;
                if (!duration || duration < 10000) {
                    return interaction.editReply({ content: `${EMOJIS.ERROR} Geçersiz süre belirttiniz. Örnek: \`10m\`, \`1h\`, \`1d\`` });
                }
                const newEndTime = Date.now() + duration;
                updates.end_time = newEndTime;
            }

            if (Object.keys(updates).length === 0) {
                return interaction.editReply({ content: `${EMOJIS.ERROR} Değiştirilecek hiçbir değer girmediniz.` });
            }

            giveawayDb.updateGiveaway(gw.id, updates);

            // Eğer süre değiştiyse timerları baştan kur
            if (updates.end_time) {
                if (manager.timers.has(gw.id)) {
                    clearTimeout(manager.timers.get(gw.id));
                    manager.timers.delete(gw.id);
                }
                const updatedGw = giveawayDb.getGiveaway(gw.id);
                manager.scheduleEnd(updatedGw);
                manager.scheduleUpdate(updatedGw);
            }

            // Anında embedi güncelle
            await manager.updateGiveawayEmbed(gw.id);

            await interaction.editReply({ content: `${EMOJIS.SUCCESS} Çekiliş başarıyla güncellendi.` });
        }

        // ═══════════════════════════════════════════
        // REROLL
        // ═══════════════════════════════════════════
        else if (sub === 'reroll') {
            await interaction.deferReply({ flags: 64 });
            const msgId = interaction.options.getString('message-id');
            const count = interaction.options.getInteger('winners');
            
            const gw = giveawayDb.getGiveawayByMessage(msgId);
            if (!gw || gw.guild_id !== interaction.guild.id) {
                return interaction.editReply({ content: `${EMOJIS.ERROR} Bu mesaj ID'si ile bir çekiliş bulunamadı.` });
            }
            if (!gw.ended) {
                return interaction.editReply({ content: `${EMOJIS.ERROR} Bu çekiliş henüz bitmemiş! Önce bitirmeniz gerekiyor.` });
            }

            const newWinners = await manager.rerollGiveaway(gw.id, count);
            if (!newWinners || newWinners.length === 0) {
                return interaction.editReply({ content: `${EMOJIS.ERROR} Yeterli katılımcı olmadığı için yeni kazanan seçilemedi.` });
            }

            const channel = interaction.guild.channels.cache.get(gw.channel_id);
            const winnerMentions = newWinners.map((w: any) => `<@${w}>`).join(', ');

            if (channel) {
                await channel.send({ content: `${getEmojis('REFRESH')} **${gw.prize}** çekilişi yeniden çekildi!\n${getEmojis('CONFETTI')} Yeni Kazanan${newWinners.length > 1 ? 'lar' : ''}: ${winnerMentions}` }).catch(() => {});
            }

            await interaction.editReply({ content: `${EMOJIS.SUCCESS} Reroll başarılı! Yeni kazananlar: ${winnerMentions}` });
        }

        // ═══════════════════════════════════════════
        // CANCEL
        // ═══════════════════════════════════════════
        else if (sub === 'cancel') {
            await interaction.deferReply({ flags: 64 });
            const msgId = interaction.options.getString('message-id');
            
            const gw = giveawayDb.getGiveawayByMessage(msgId);
            if (!gw || gw.guild_id !== interaction.guild.id) {
                return interaction.editReply({ content: `${EMOJIS.ERROR} Bu mesaj ID'si ile bir çekiliş bulunamadı.` });
            }
            if (gw.ended) {
                return interaction.editReply({ content: `${EMOJIS.ERROR} Bu çekiliş zaten sona ermiş.` });
            }

            giveawayDb.cancelGiveaway(gw.id);
            
            if (manager.timers.has(gw.id)) { clearTimeout(manager.timers.get(gw.id)); manager.timers.delete(gw.id); }
            if (manager.updateIntervals.has(gw.id)) { clearInterval(manager.updateIntervals.get(gw.id)); manager.updateIntervals.delete(gw.id); }

            const channel = interaction.guild.channels.cache.get(gw.channel_id);
            if (channel && gw.message_id) {
                const msg = await channel.messages.fetch(gw.message_id).catch(() => null);
                if (msg) {
                    const embed = new EmbedBuilder()
                        .setColor('#ED4245')
                        .setTitle(`İPTAL EDİLDİ: ${gw.prize}`)
                        .setDescription(`${EMOJIS.ERROR} Bu çekiliş iptal edildi.`);
                        
                    const disabledRow = new ActionRowBuilder().addComponents(
                        new ButtonBuilder().setCustomId('cancelled').setLabel('İptal Edildi').setStyle(ButtonStyle.Danger).setDisabled(true)
                    );
                    
                    await msg.edit({ embeds: [embed], components: [disabledRow] }).catch(() => {});
                }
            }

            await interaction.editReply({ content: `${EMOJIS.SUCCESS} Çekiliş iptal edildi.` });
        }

        // ═══════════════════════════════════════════
        // DELETE
        // ═══════════════════════════════════════════
        else if (sub === 'delete') {
            await interaction.deferReply({ flags: 64 });
            const msgId = interaction.options.getString('message-id');
            
            const gw = giveawayDb.getGiveawayByMessage(msgId);
            if (!gw || gw.guild_id !== interaction.guild.id) {
                return interaction.editReply({ content: `${EMOJIS.ERROR} Bu mesaj ID'si ile bir çekiliş bulunamadı.` });
            }

            const channel = interaction.guild.channels.cache.get(gw.channel_id);
            if (channel && gw.message_id) {
                const msg = await channel.messages.fetch(gw.message_id).catch(() => null);
                if (msg) await msg.delete().catch(() => {});
            }

            if (manager.timers.has(gw.id)) { clearTimeout(manager.timers.get(gw.id)); manager.timers.delete(gw.id); }
            if (manager.updateIntervals.has(gw.id)) { clearInterval(manager.updateIntervals.get(gw.id)); manager.updateIntervals.delete(gw.id); }

            giveawayDb.deleteGiveaway(gw.id);

            await interaction.editReply({ content: `${EMOJIS.SUCCESS} Çekiliş veritabanından ve kanaldan silindi.` });
        }

        // ═══════════════════════════════════════════
        // LIST
        // ═══════════════════════════════════════════
        else if (sub === 'list') {
            const active = giveawayDb.getActiveGiveaways(interaction.guild.id);
            if (active.length === 0) {
                return interaction.reply({ content: `${EMOJIS.LIST} Sunucuda aktif çekiliş bulunmuyor.`, flags: 64 });
            }

            const list = active.slice(0, 10).map((g: any) => {
                const entries = giveawayDb.getEntryCount(g.id);
                return `**ID: ${g.id}** | **${g.prize}**\n> ${getEmojis('CLOCK')} Bitiş: <t:${Math.floor(g.end_time / 1000)}:R> | ${getEmojis('USERS')} ${entries} katılımcı | Kanal: <#${g.channel_id}>`;
            }).join('\n\n');

            const embed = new EmbedBuilder()
                .setColor('#2B2D31')
                .setTitle(`Aktif Çekilişler (${active.length})`)
                .setDescription(list)
                .setTimestamp();

            await interaction.reply({ embeds: [embed], flags: 64 });
        }

        // ═══════════════════════════════════════════
        // LOG
        // ═══════════════════════════════════════════
        else if (sub === 'log') {
            const channel = interaction.options.getChannel('channel');
            const enabled = interaction.options.getBoolean('enabled');
            const current = giveawayDb.getGuildSettings(interaction.guild.id);

            if (!channel && enabled === null) {
                const status = current.logger_enabled && current.logger_channel_id
                    ? `<#${current.logger_channel_id}> (Açık)`
                    : 'Kapalı';
                return interaction.reply({
                    content: `${EMOJIS.INFO} Mevcut log kanalı: ${status}\nAyarlamak için: \`/giveaway log channel:#kanal\``,
                    flags: 64,
                });
            }

            const nextEnabled = enabled !== null ? enabled : true;
            const nextChannelId = channel ? channel.id : current.logger_channel_id;
            giveawayDb.saveGuildSettings(interaction.guild.id, {
                ...current,
                logger_enabled: nextEnabled,
                logger_channel_id: nextChannelId,
            });

            if (nextEnabled && nextChannelId) {
                await manager.logEvent(
                    interaction.guild.id,
                    'Log Kanalı Ayarlandı',
                    `**Kanal:** <#${nextChannelId}>`,
                    '#5865F2',
                    'settings',
                    interaction.user.id,
                    interaction.user.tag || interaction.user.username
                );
            }

            return interaction.reply({
                content: nextEnabled && nextChannelId
                    ? `${EMOJIS.SUCCESS} Log kanalı <#${nextChannelId}> olarak ayarlandı ve aktif edildi.`
                    : `${EMOJIS.SUCCESS} Log sistemi kapatıldı.`,
                flags: 64,
            });
        }
    }
};
