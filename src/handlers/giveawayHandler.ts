import Database = require('better-sqlite3');
import path = require('path');
import fs = require('fs');
import crypto = require('crypto');

const ALLOWED_GIVEAWAY_COLUMNS = new Set([
    'prize', 'description', 'winner_count', 'end_time', 'ended', 'cancelled', 'winners',
    'required_role_id', 'required_server_age_days', 'required_account_age_days',
    'bonus_role_id', 'bonus_entries', 'bypass_role_id', 'winners_role_id',
    'winners_dm_message', 'create_message', 'color', 'end_color', 'image_url', 'thumbnail_url',
    'host_id', 'drop_mode', 'min_participants', 'max_participants', 'secret_code',
    'blacklist_role_id', 'custom_emoji', 'winner_role_remove_ms', 'create_winner_thread',
    'winner_thread_type', 'winner_thread_message', 'entry_confirm_message',
    'entry_deny_message', 'entry_remove_message', 'persist_entries', 'require_captcha',
]);

class GiveawayHandler {
    static instance: GiveawayHandler;
    db!: any;
    constructor() {
        if (GiveawayHandler.instance) {
            return GiveawayHandler.instance;
        }

        const configuredPath = process.env.DATABASE_PATH;
        const dbPath = configuredPath
            ? (path.isAbsolute(configuredPath) ? configuredPath : path.join(process.cwd(), configuredPath))
            : path.join(process.cwd(), 'data', 'giveaways.db');
        const dataDir = path.dirname(dbPath);
        if (!fs.existsSync(dataDir)) {
            fs.mkdirSync(dataDir, { recursive: true });
        }

        this.db = new Database(dbPath);

        this.db.pragma('journal_mode = WAL');
        this.db.pragma('synchronous = NORMAL');
        this.db.pragma('foreign_keys = ON');

        const ts = () => new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        console.log(`  [${ts()}] 🗄️  VERİTABANI│ SQLite bağlantısı kuruldu.`);
        this.init();

        GiveawayHandler.instance = this;
    }

    init() {
        try {
            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS giveaways (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    guild_id TEXT NOT NULL,
                    channel_id TEXT NOT NULL,
                    message_id TEXT,
                    host_id TEXT NOT NULL,
                    prize TEXT NOT NULL,
                    description TEXT,
                    winner_count INTEGER DEFAULT 1,
                    start_time INTEGER NOT NULL,
                    end_time INTEGER NOT NULL,
                    ended INTEGER DEFAULT 0,
                    cancelled INTEGER DEFAULT 0,
                    winners TEXT,
                    required_role_id TEXT,
                    required_server_age_days INTEGER DEFAULT 0,
                    required_account_age_days INTEGER DEFAULT 0,
                    bonus_role_id TEXT,
                    bonus_entries INTEGER DEFAULT 1,
                    bypass_role_id TEXT,
                    winners_role_id TEXT,
                    winners_dm_message TEXT,
                    create_message TEXT,
                    color TEXT DEFAULT '#2B2D31',
                    end_color TEXT DEFAULT '#2B2D31',
                    image_url TEXT,
                    thumbnail_url TEXT,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )
            `).run();

            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS giveaway_entries (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    giveaway_id INTEGER NOT NULL,
                    user_id TEXT NOT NULL,
                    entries INTEGER DEFAULT 1,
                    entered_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (giveaway_id) REFERENCES giveaways(id) ON DELETE CASCADE,
                    UNIQUE(giveaway_id, user_id)
                )
            `).run();

            this.db.prepare(`CREATE INDEX IF NOT EXISTS idx_giveaways_guild ON giveaways (guild_id)`).run();
            this.db.prepare(`CREATE INDEX IF NOT EXISTS idx_giveaways_active ON giveaways (ended, end_time)`).run();
            this.db.prepare(`CREATE INDEX IF NOT EXISTS idx_giveaways_message ON giveaways (message_id)`).run();
            this.db.prepare(`CREATE INDEX IF NOT EXISTS idx_entries_giveaway ON giveaway_entries (giveaway_id)`).run();
            this.db.prepare(`CREATE INDEX IF NOT EXISTS idx_entries_user ON giveaway_entries (user_id, giveaway_id)`).run();

            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS guild_settings (
                    guild_id TEXT PRIMARY KEY,
                    creator_roles_enabled INTEGER DEFAULT 0,
                    creator_role_ids TEXT DEFAULT '[]',
                    manager_roles_enabled INTEGER DEFAULT 0,
                    manager_role_ids TEXT DEFAULT '[]',
                    language TEXT DEFAULT 'tr',
                    public_giveaways INTEGER DEFAULT 1,
                    default_template_enabled INTEGER DEFAULT 0,
                    default_template_id INTEGER,
                    dm_host INTEGER DEFAULT 0,
                    dm_winners INTEGER DEFAULT 1,
                    logger_enabled INTEGER DEFAULT 0,
                    logger_channel_id TEXT,
                    require_captcha INTEGER DEFAULT 0,
                    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )
            `).run();

            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS giveaway_templates (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    guild_id TEXT NOT NULL,
                    name TEXT NOT NULL,
                    prize TEXT,
                    description TEXT,
                    duration TEXT DEFAULT '1h',
                    winner_count INTEGER DEFAULT 1,
                    color TEXT DEFAULT '#5865F2',
                    end_color TEXT DEFAULT '#2B2D31',
                    required_role_id TEXT,
                    bypass_role_id TEXT,
                    bonus_role_id TEXT,
                    bonus_entries INTEGER DEFAULT 2,
                    winners_role_id TEXT,
                    required_server_age_days INTEGER DEFAULT 0,
                    required_account_age_days INTEGER DEFAULT 0,
                    create_message TEXT,
                    winners_dm_message TEXT,
                    image_url TEXT,
                    thumbnail_url TEXT,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )
            `).run();
            this.db.prepare(`CREATE INDEX IF NOT EXISTS idx_templates_guild ON giveaway_templates (guild_id)`).run();

            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS scheduled_giveaways (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    guild_id TEXT NOT NULL,
                    channel_id TEXT NOT NULL,
                    host_id TEXT NOT NULL,
                    prize TEXT NOT NULL,
                    description TEXT,
                    winner_count INTEGER DEFAULT 1,
                    start_at INTEGER NOT NULL,
                    duration_ms INTEGER NOT NULL,
                    options_json TEXT DEFAULT '{}',
                    status TEXT DEFAULT 'pending',
                    giveaway_id INTEGER,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )
            `).run();
            this.db.prepare(`CREATE INDEX IF NOT EXISTS idx_sched_guild ON scheduled_giveaways (guild_id)`).run();
            this.db.prepare(`CREATE INDEX IF NOT EXISTS idx_sched_status ON scheduled_giveaways (status, start_at)`).run();

            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS dashboard_sessions (
                    sid TEXT PRIMARY KEY,
                    user_json TEXT NOT NULL,
                    guilds_json TEXT NOT NULL,
                    expires_at INTEGER NOT NULL
                )
            `).run();

            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS winner_role_removals (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    guild_id TEXT NOT NULL,
                    user_id TEXT NOT NULL,
                    role_id TEXT NOT NULL,
                    remove_at INTEGER NOT NULL
                )
            `).run();
            this.db.prepare(`CREATE INDEX IF NOT EXISTS idx_role_rem_at ON winner_role_removals (remove_at)`).run();

            this.db.prepare(`
                CREATE TABLE IF NOT EXISTS giveaway_logs (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    guild_id TEXT NOT NULL,
                    event_type TEXT NOT NULL,
                    title TEXT NOT NULL,
                    description TEXT,
                    actor_id TEXT,
                    actor_name TEXT,
                    created_at INTEGER NOT NULL
                )
            `).run();
            this.db.prepare(`CREATE INDEX IF NOT EXISTS idx_logs_guild ON giveaway_logs (guild_id, created_at DESC)`).run();

            // Migration — eski tabloya yeni sütunlar ekle
            const cols = this.db.prepare("PRAGMA table_info(giveaways)").all().map((c: any) => c.name);
            const newCols = {
                bypass_role_id: "TEXT",
                winners_role_id: "TEXT",
                winners_dm_message: "TEXT",
                create_message: "TEXT",
                end_color: "TEXT DEFAULT '#2B2D31'",
                thumbnail_url: "TEXT",
                drop_mode: "INTEGER DEFAULT 0",
                min_participants: "INTEGER DEFAULT 0",
                max_participants: "INTEGER DEFAULT 0",
                secret_code: "TEXT",
                blacklist_role_id: "TEXT",
                custom_emoji: "TEXT",
                winner_role_remove_ms: "INTEGER DEFAULT 0",
                create_winner_thread: "INTEGER DEFAULT 0",
                winner_thread_type: "TEXT DEFAULT 'private'",
                winner_thread_message: "TEXT",
                entry_confirm_message: "TEXT",
                entry_deny_message: "TEXT",
                entry_remove_message: "TEXT",
                persist_entries: "INTEGER DEFAULT 0",
                require_captcha: "INTEGER DEFAULT 0",
            };
            for (const [col, type] of Object.entries(newCols)) {
                if (!cols.includes(col)) {
                    this.db.prepare(`ALTER TABLE giveaways ADD COLUMN ${col} ${type}`).run();
                }
            }

            const sCols = this.db.prepare("PRAGMA table_info(guild_settings)").all().map((c: any) => c.name);
            if (!sCols.includes('require_captcha')) {
                this.db.prepare(`ALTER TABLE guild_settings ADD COLUMN require_captcha INTEGER DEFAULT 0`).run();
            }

            const ts = () => new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
            console.log(`  [${ts()}] ✅ VERİTABANI│ Tablolar ve indexler hazır.`);
        } catch (error) {
            console.error('❌ Giveaway tablo oluşturma hatası:', error);
            throw error;
        }
    }

    createGiveaway(guildId: any, channelId: any, hostId: any, prize: any, endTime: any, options: any = {}) {
        const stmt = this.db.prepare(`
            INSERT INTO giveaways 
            (guild_id, channel_id, host_id, prize, description, winner_count, start_time, end_time,
             required_role_id, required_server_age_days, required_account_age_days,
             bonus_role_id, bonus_entries, bypass_role_id, winners_role_id, winners_dm_message,
             create_message, color, end_color, image_url, thumbnail_url,
             drop_mode, min_participants, max_participants, secret_code, blacklist_role_id,
             custom_emoji, winner_role_remove_ms, create_winner_thread, winner_thread_type,
             winner_thread_message, entry_confirm_message, entry_deny_message, entry_remove_message, persist_entries, require_captcha)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        const result = stmt.run(
            guildId, channelId, hostId, prize,
            options.description || null,
            options.winnerCount || 1,
            Date.now(), endTime,
            options.requiredRoleId || null,
            Math.max(0, parseInt(options.requiredServerAgeDays, 10) || 0),
            Math.max(0, parseInt(options.requiredAccountAgeDays, 10) || 0),
            options.bonusRoleId || null,
            options.bonusEntries || 1,
            options.bypassRoleId || null,
            options.winnersRoleId || null,
            options.winnersDmMessage || null,
            options.createMessage || null,
            options.color || '#2B2D31',
            options.endColor || '#2B2D31',
            options.imageUrl || null,
            options.thumbnailUrl || null,
            options.dropMode ? 1 : 0,
            Math.max(0, parseInt(options.minParticipants, 10) || 0),
            Math.max(0, parseInt(options.maxParticipants, 10) || 0),
            options.secretCode ? String(options.secretCode).trim() : null,
            options.blacklistRoleId || null,
            options.customEmoji ? String(options.customEmoji).trim() : null,
            Math.max(0, parseInt(options.winnerRoleRemoveMs, 10) || 0),
            options.createWinnerThread ? 1 : 0,
            options.winnerThreadType === 'public' ? 'public' : 'private',
            options.winnerThreadMessage ? String(options.winnerThreadMessage).trim() : null,
            options.entryConfirmMessage ? String(options.entryConfirmMessage).trim() : null,
            options.entryDenyMessage ? String(options.entryDenyMessage).trim() : null,
            options.entryRemoveMessage ? String(options.entryRemoveMessage).trim() : null,
            options.persistEntries ? 1 : 0,
            options.requireCaptcha ? 1 : 0
        );
        return result.lastInsertRowid;
    }

    setMessageId(giveawayId: any, messageId: any) {
        this.db.prepare(`UPDATE giveaways SET message_id = ? WHERE id = ?`).run(messageId, giveawayId);
    }

    getGiveaway(giveawayId: any) {
        return this.db.prepare(`SELECT * FROM giveaways WHERE id = ?`).get(giveawayId) || null;
    }

    updateGiveaway(giveawayId: any, updates: any) {
        const keys = Object.keys(updates).filter((k) => ALLOWED_GIVEAWAY_COLUMNS.has(k));
        if (keys.length === 0) return;

        const setClauses = keys.map(k => `${k} = ?`).join(', ');
        const values = keys.map(k => updates[k]);
        values.push(giveawayId);

        this.db.prepare(`UPDATE giveaways SET ${setClauses} WHERE id = ?`).run(...values);
    }

    getGiveawayByMessage(messageId: any) {
        return this.db.prepare(`SELECT * FROM giveaways WHERE message_id = ?`).get(messageId) || null;
    }

    getActiveGiveaways(guildId: any) {
        return this.db.prepare(`SELECT * FROM giveaways WHERE guild_id = ? AND ended = 0 AND cancelled = 0 ORDER BY end_time ASC`).all(guildId);
    }

    getAllActiveGiveaways() {
        return this.db.prepare(`SELECT * FROM giveaways WHERE ended = 0 AND cancelled = 0 ORDER BY end_time ASC`).all();
    }

    getEndedGiveaways(guildId: any, limit = 10) {
        return this.db.prepare(`SELECT * FROM giveaways WHERE guild_id = ? AND ended = 1 ORDER BY end_time DESC LIMIT ?`).all(guildId, limit);
    }

    endGiveaway(giveawayId: any, winners: any) {
        this.db.prepare(`UPDATE giveaways SET ended = 1, winners = ? WHERE id = ?`).run(JSON.stringify(winners), giveawayId);
    }

    cancelGiveaway(giveawayId: any) {
        this.db.prepare(`UPDATE giveaways SET cancelled = 1, ended = 1 WHERE id = ?`).run(giveawayId);
    }

    updateWinners(giveawayId: any, winners: any) {
        this.db.prepare(`UPDATE giveaways SET winners = ? WHERE id = ?`).run(JSON.stringify(winners), giveawayId);
    }

    deleteGiveaway(giveawayId: any) {
        this.db.prepare(`DELETE FROM giveaways WHERE id = ?`).run(giveawayId);
    }

    addEntry(giveawayId: any, userId: any, entries = 1) {
        try {
            this.db.prepare(`INSERT INTO giveaway_entries (giveaway_id, user_id, entries) VALUES (?, ?, ?)`).run(giveawayId, userId, entries);
            return true;
        } catch (e) { return false; }
    }

    removeEntry(giveawayId: any, userId: any) {
        return this.db.prepare(`DELETE FROM giveaway_entries WHERE giveaway_id = ? AND user_id = ?`).run(giveawayId, userId).changes > 0;
    }

    hasEntered(giveawayId: any, userId: any) {
        return !!this.db.prepare(`SELECT id FROM giveaway_entries WHERE giveaway_id = ? AND user_id = ?`).get(giveawayId, userId);
    }

    getEntryCount(giveawayId: any) {
        return this.db.prepare(`SELECT COUNT(*) as count FROM giveaway_entries WHERE giveaway_id = ?`).get(giveawayId).count;
    }

    getEntries(giveawayId: any) {
        return this.db.prepare(`SELECT * FROM giveaway_entries WHERE giveaway_id = ?`).all(giveawayId);
    }

    selectWinners(giveawayId: any, count: any) {
        const entries = this.db.prepare(`SELECT user_id, entries FROM giveaway_entries WHERE giveaway_id = ?`).all(giveawayId);
        if (entries.length === 0) return [];

        const pool = [];
        for (const entry of entries) {
            for (let i = 0; i < entry.entries; i++) pool.push(entry.user_id);
        }

        const winners = [];
        const uniqueCount = new Set(pool).size;
        const maxWinners = Math.min(count, uniqueCount);

        // Cryptographically fair Fisher-Yates shuffle
        for (let i = pool.length - 1; i > 0; i--) {
            const j = crypto.randomInt(0, i + 1);
            const tmp = pool[i];
            pool[i] = pool[j];
            pool[j] = tmp;
        }

        const selected = new Set();
        for (const userId of pool) {
            if (selected.size >= maxWinners) break;
            if (!selected.has(userId)) { selected.add(userId); winners.push(userId); }
        }
        return winners;
    }

    getStats(guildId: any) {
        const total = this.db.prepare(`SELECT COUNT(*) as c FROM giveaways WHERE guild_id = ?`).get(guildId).c;
        const active = this.db.prepare(`SELECT COUNT(*) as c FROM giveaways WHERE guild_id = ? AND ended = 0 AND cancelled = 0`).get(guildId).c;
        const ended = this.db.prepare(`SELECT COUNT(*) as c FROM giveaways WHERE guild_id = ? AND ended = 1 AND cancelled = 0`).get(guildId).c;
        const totalEntries = this.db.prepare(`SELECT COUNT(*) as c FROM giveaway_entries ge JOIN giveaways g ON ge.giveaway_id = g.id WHERE g.guild_id = ?`).get(guildId).c;
        return { total, active, ended, totalEntries };
    }

    // ─────────── GUILD SETTINGS ───────────
    getGuildSettings(guildId: string) {
        const row = this.db.prepare(`SELECT * FROM guild_settings WHERE guild_id = ?`).get(guildId);
        if (!row) {
            return {
                guild_id: guildId,
                creator_roles_enabled: false,
                creator_role_ids: [] as string[],
                manager_roles_enabled: false,
                manager_role_ids: [] as string[],
                language: 'tr',
                public_giveaways: true,
                default_template_enabled: false,
                default_template_id: null,
                dm_host: false,
                dm_winners: true,
                logger_enabled: false,
                logger_channel_id: null,
                require_captcha: false,
            };
        }
        return {
            guild_id: row.guild_id,
            creator_roles_enabled: Boolean(row.creator_roles_enabled),
            creator_role_ids: JSON.parse(row.creator_role_ids || '[]'),
            manager_roles_enabled: Boolean(row.manager_roles_enabled),
            manager_role_ids: JSON.parse(row.manager_role_ids || '[]'),
            language: row.language || 'tr',
            public_giveaways: Boolean(row.public_giveaways),
            default_template_enabled: Boolean(row.default_template_enabled),
            default_template_id: row.default_template_id || null,
            dm_host: Boolean(row.dm_host),
            dm_winners: Boolean(row.dm_winners),
            logger_enabled: Boolean(row.logger_enabled),
            logger_channel_id: row.logger_channel_id || null,
            require_captcha: Boolean(row.require_captcha),
        };
    }

    saveGuildSettings(guildId: string, s: any) {
        this.db.prepare(`
            INSERT INTO guild_settings (
                guild_id, creator_roles_enabled, creator_role_ids, manager_roles_enabled, manager_role_ids,
                language, public_giveaways, default_template_enabled, default_template_id,
                dm_host, dm_winners, logger_enabled, logger_channel_id, require_captcha, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
            ON CONFLICT(guild_id) DO UPDATE SET
                creator_roles_enabled = excluded.creator_roles_enabled,
                creator_role_ids = excluded.creator_role_ids,
                manager_roles_enabled = excluded.manager_roles_enabled,
                manager_role_ids = excluded.manager_role_ids,
                language = excluded.language,
                public_giveaways = excluded.public_giveaways,
                default_template_enabled = excluded.default_template_enabled,
                default_template_id = excluded.default_template_id,
                dm_host = excluded.dm_host,
                dm_winners = excluded.dm_winners,
                logger_enabled = excluded.logger_enabled,
                logger_channel_id = excluded.logger_channel_id,
                require_captcha = excluded.require_captcha,
                updated_at = CURRENT_TIMESTAMP
        `).run(
            guildId,
            s.creator_roles_enabled ? 1 : 0,
            JSON.stringify((Array.isArray(s.creator_role_ids) ? s.creator_role_ids : []).slice(0, 5)),
            s.manager_roles_enabled ? 1 : 0,
            JSON.stringify((Array.isArray(s.manager_role_ids) ? s.manager_role_ids : []).slice(0, 5)),
            s.language === 'en' ? 'en' : 'tr',
            s.public_giveaways ? 1 : 0,
            s.default_template_enabled ? 1 : 0,
            s.default_template_id ? Number(s.default_template_id) : null,
            s.dm_host ? 1 : 0,
            s.dm_winners ? 1 : 0,
            s.logger_enabled ? 1 : 0,
            s.logger_channel_id || null,
            s.require_captcha ? 1 : 0
        );
        return this.getGuildSettings(guildId);
    }

    // ─────────── GIVEAWAY TEMPLATES ───────────
    getTemplates(guildId: string) {
        return this.db.prepare(`SELECT * FROM giveaway_templates WHERE guild_id = ? ORDER BY id DESC`).all(guildId);
    }

    createTemplate(guildId: string, t: any) {
        const res = this.db.prepare(`
            INSERT INTO giveaway_templates (
                guild_id, name, prize, description, duration, winner_count, color, end_color,
                required_role_id, bypass_role_id, bonus_role_id, bonus_entries, winners_role_id,
                required_server_age_days, required_account_age_days, create_message, winners_dm_message,
                image_url, thumbnail_url
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
            guildId,
            String(t.name || 'Şablon').trim(),
            t.prize || null,
            t.description || null,
            t.duration || '1h',
            Math.min(50, Math.max(1, parseInt(t.winner_count, 10) || 1)),
            t.color || '#5865F2',
            t.end_color || '#2B2D31',
            t.required_role_id || null,
            t.bypass_role_id || null,
            t.bonus_role_id || null,
            Math.max(1, parseInt(t.bonus_entries, 10) || 2),
            t.winners_role_id || null,
            Math.max(0, parseInt(t.required_server_age_days, 10) || 0),
            Math.max(0, parseInt(t.required_account_age_days, 10) || 0),
            t.create_message || null,
            t.winners_dm_message || null,
            t.image_url || null,
            t.thumbnail_url || null
        );
        return this.db.prepare(`SELECT * FROM giveaway_templates WHERE id = ?`).get(res.lastInsertRowid);
    }

    deleteTemplate(guildId: string, id: number) {
        return this.db.prepare(`DELETE FROM giveaway_templates WHERE id = ? AND guild_id = ?`).run(id, guildId).changes > 0;
    }

    // ─────────── SCHEDULED GIVEAWAYS ───────────
    createScheduledGiveaway(guildId: string, channelId: string, hostId: string, prize: string, startAt: number, durationMs: number, winnerCount: number, description: string | null, options: any = {}) {
        const res = this.db.prepare(`
            INSERT INTO scheduled_giveaways (
                guild_id, channel_id, host_id, prize, description, winner_count, start_at, duration_ms, options_json, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')
        `).run(
            guildId,
            channelId,
            hostId,
            prize,
            description || null,
            Math.min(50, Math.max(1, winnerCount || 1)),
            startAt,
            Math.max(10_000, durationMs),
            JSON.stringify(options || {})
        );
        return this.getScheduledGiveaway(Number(res.lastInsertRowid));
    }

    getScheduledGiveaway(id: number) {
        return this.db.prepare(`SELECT * FROM scheduled_giveaways WHERE id = ?`).get(id) || null;
    }

    getScheduledGiveaways(guildId: string) {
        return this.db.prepare(`SELECT * FROM scheduled_giveaways WHERE guild_id = ? ORDER BY start_at ASC`).all(guildId);
    }

    getAllPendingSchedules() {
        return this.db.prepare(`SELECT * FROM scheduled_giveaways WHERE status = 'pending' ORDER BY start_at ASC`).all();
    }

    markScheduledLaunched(id: number, giveawayId: number) {
        this.db.prepare(`UPDATE scheduled_giveaways SET status = 'launched', giveaway_id = ? WHERE id = ?`).run(giveawayId, id);
    }

    deleteScheduledGiveaway(guildId: string, id: number) {
        return this.db.prepare(`DELETE FROM scheduled_giveaways WHERE id = ? AND guild_id = ?`).run(id, guildId).changes > 0;
    }

    // ─────────── DASHBOARD SESSIONS (PERSISTENT) ───────────
    saveSession(sid: string, user: any, guilds: any[], expiresAt: number) {
        this.db.prepare(`
            INSERT INTO dashboard_sessions (sid, user_json, guilds_json, expires_at)
            VALUES (?, ?, ?, ?)
            ON CONFLICT(sid) DO UPDATE SET
                user_json = excluded.user_json,
                guilds_json = excluded.guilds_json,
                expires_at = excluded.expires_at
        `).run(sid, JSON.stringify(user), JSON.stringify(guilds), expiresAt);
    }

    getSession(sid: string) {
        const row = this.db.prepare(`SELECT * FROM dashboard_sessions WHERE sid = ?`).get(sid);
        if (!row) return null;
        if (Date.now() > row.expires_at) {
            this.deleteSession(sid);
            return null;
        }
        try {
            const guilds = JSON.parse(row.guilds_json || '[]');
            return {
                user: JSON.parse(row.user_json),
                guilds,
                guildIds: new Set<string>(guilds.map((g: any) => String(g.id))),
                expiresAt: row.expires_at,
            };
        } catch {
            this.deleteSession(sid);
            return null;
        }
    }

    deleteSession(sid: string) {
        this.db.prepare(`DELETE FROM dashboard_sessions WHERE sid = ?`).run(sid);
    }

    cleanupExpiredSessions(now = Date.now()) {
        return this.db.prepare(`DELETE FROM dashboard_sessions WHERE expires_at <= ?`).run(now).changes;
    }

    // ─────────── PERSISTENT WINNER ROLE REMOVALS ───────────
    addRoleRemoval(guildId: string, userId: string, roleId: string, removeAt: number) {
        this.db.prepare(`INSERT INTO winner_role_removals (guild_id, user_id, role_id, remove_at) VALUES (?, ?, ?, ?)`).run(guildId, userId, roleId, removeAt);
    }

    getDueRoleRemovals(now = Date.now()) {
        return this.db.prepare(`SELECT * FROM winner_role_removals WHERE remove_at <= ?`).all(now);
    }

    deleteRoleRemoval(id: number) {
        this.db.prepare(`DELETE FROM winner_role_removals WHERE id = ?`).run(id);
    }

    // ─────────── GIVEAWAY AUDIT LOGS ───────────
    addLog(guildId: string, eventType: string, title: string, description: string, actorId?: string | null, actorName?: string | null) {
        this.db.prepare(`
            INSERT INTO giveaway_logs (guild_id, event_type, title, description, actor_id, actor_name, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `).run(guildId, eventType || 'info', title, description || '', actorId || null, actorName || null, Date.now());
    }

    getLogs(guildId: string, eventType?: string | null, limit = 100) {
        const safeLimit = Math.min(250, Math.max(1, Number(limit) || 100));
        if (eventType && eventType !== 'all') {
            return this.db
                .prepare(`SELECT * FROM giveaway_logs WHERE guild_id = ? AND event_type = ? ORDER BY created_at DESC LIMIT ?`)
                .all(guildId, eventType, safeLimit);
        }
        return this.db
            .prepare(`SELECT * FROM giveaway_logs WHERE guild_id = ? ORDER BY created_at DESC LIMIT ?`)
            .all(guildId, safeLimit);
    }

    clearLogs(guildId: string) {
        return this.db.prepare(`DELETE FROM giveaway_logs WHERE guild_id = ?`).run(guildId).changes;
    }

    hasGiveawayPermission(member: any, guildId: string, level: 'creator' | 'manager' = 'manager'): boolean {
        if (!member) return false;
        if (member.permissions?.has?.(0x8n) || member.permissions?.has?.(0x20n)) return true;
        const s = this.getGuildSettings(guildId);
        const roleCache = member.roles?.cache;
        if (!roleCache) return false;
        if (s.manager_roles_enabled && s.manager_role_ids.some((id: string) => roleCache.has(id))) {
            return true;
        }
        if (level === 'creator' && s.creator_roles_enabled && s.creator_role_ids.some((id: string) => roleCache.has(id))) {
            return true;
        }
        return false;
    }
}

export = new GiveawayHandler();
