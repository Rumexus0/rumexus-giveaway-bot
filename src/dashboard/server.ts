import http from 'http';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { ChannelType, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, AttachmentBuilder } from 'discord.js';
import ms = require('ms');
import giveawayDb = require('../handlers/giveawayHandler');
import EMOJIS = require('../utils/emojis');
import { resolveImageUrl } from '../utils/imageResolver';

const { getEmojis } = EMOJIS;

const SESSION_COOKIE = 'gb_session';
const STATE_COOKIE = 'gb_oauth_state';
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const MANAGE_GUILD = BigInt(0x20);
const ADMINISTRATOR = BigInt(0x8);

interface SessionUser {
    id: string;
    username: string;
    globalName: string | null;
    avatar: string | null;
}

interface SessionGuild {
    id: string;
    name: string;
    icon: string | null;
}

interface SessionData {
    user: SessionUser;
    guilds: SessionGuild[];
    guildIds: Set<string>;
    expiresAt: number;
}

function parseCookies(req: http.IncomingMessage): Record<string, string> {
    const raw = req.headers.cookie || '';
    const out: Record<string, string> = {};
    for (const part of raw.split(';')) {
        const idx = part.indexOf('=');
        if (idx === -1) continue;
        const k = part.slice(0, idx).trim();
        const v = decodeURIComponent(part.slice(idx + 1).trim());
        if (k) out[k] = v;
    }
    return out;
}

function getSession(req: http.IncomingMessage): SessionData | null {
    const sid = parseCookies(req)[SESSION_COOKIE];
    if (!sid) return null;
    return giveawayDb.getSession(sid);
}

function setCookie(res: http.ServerResponse, name: string, value: string, maxAgeSec: number) {
    const isHttps = /^https:\/\//i.test(process.env.OAUTH_REDIRECT_URI || '');
    const cookie = `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}${isHttps ? '; Secure' : ''}`;
    const prev = res.getHeader('Set-Cookie');
    if (!prev) res.setHeader('Set-Cookie', [cookie]);
    else if (Array.isArray(prev)) res.setHeader('Set-Cookie', [...prev, cookie]);
    else res.setHeader('Set-Cookie', [String(prev), cookie]);
}

function canManageGuild(g: any): boolean {
    if (g.owner) return true;
    try {
        const perms = BigInt(g.permissions || '0');
        return (perms & ADMINISTRATOR) === ADMINISTRATOR || (perms & MANAGE_GUILD) === MANAGE_GUILD;
    } catch {
        return false;
    }
}

function redirect(res: http.ServerResponse, location: string) {
    res.writeHead(302, { Location: location });
    res.end();
}

const MIME_TYPES: Record<string, string> = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.ico': 'image/x-icon',
};

function sendJson(res: http.ServerResponse, status: number, data: any) {
    const body = JSON.stringify(data);
    res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
    });
    res.end(body);
}

const rateBuckets = new Map<string, number[]>();

function getClientIp(req: http.IncomingMessage): string {
    const xff = req.headers['x-forwarded-for'];
    if (typeof xff === 'string' && xff.trim()) {
        return xff.split(',')[0].trim();
    }
    return req.socket?.remoteAddress || 'unknown';
}

function checkRateLimit(key: string, maxRequests: number, windowMs = 60_000): boolean {
    const now = Date.now();
    const list = (rateBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
    if (list.length >= maxRequests) {
        rateBuckets.set(key, list);
        return false;
    }
    list.push(now);
    rateBuckets.set(key, list);
    if (rateBuckets.size > 5000) {
        for (const [k, vals] of rateBuckets) {
            if (!vals.length || now - vals[vals.length - 1] > windowMs) rateBuckets.delete(k);
        }
    }
    return true;
}

function applySecurityHeaders(res: http.ServerResponse, isHttps: boolean) {
    res.setHeader(
        'Content-Security-Policy',
        [
            "default-src 'self'",
            "script-src 'self'",
            "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
            "font-src 'self' https://fonts.gstatic.com",
            "img-src 'self' https: data: blob:",
            "connect-src 'self'",
            "frame-ancestors 'none'",
            "base-uri 'self'",
            "form-action 'self' https://discord.com",
        ].join('; ')
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('X-XSS-Protection', '0');
    if (isHttps) {
        res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
}

function hasValidImageMagicBytes(buf: Buffer, mime: string): boolean {
    if (buf.length < 12) return false;
    if (mime === 'image/png') {
        return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
    }
    if (mime === 'image/jpeg' || mime === 'image/jpg') {
        return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    }
    if (mime === 'image/gif') {
        return buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38;
    }
    if (mime === 'image/webp') {
        return buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP';
    }
    return false;
}

function isSameOrigin(req: http.IncomingMessage): boolean {
    const origin = req.headers.origin;
    if (!origin) return true; // non-CORS same-origin curl / navigation
    try {
        const originHost = new URL(origin).host.toLowerCase();
        const reqHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim().toLowerCase();
        if (reqHost && originHost === reqHost) return true;
        const dashUrl = process.env.DASHBOARD_URL;
        if (dashUrl && new URL(dashUrl).host.toLowerCase() === originHost) return true;
        return false;
    } catch {
        return false;
    }
}

function readJsonBody(req: http.IncomingMessage, maxBytes = 1_000_000): Promise<any> {
    return new Promise((resolve, reject) => {
        const chunks: Buffer[] = [];
        let total = 0;
        req.on('data', (chunk: Buffer) => {
            total += chunk.length;
            if (total > maxBytes) {
                reject(new Error('Dosya veya istek boyutu çok büyük.'));
                req.destroy();
                return;
            }
            chunks.push(chunk);
        });
        req.on('end', () => {
            const raw = Buffer.concat(chunks).toString('utf8').trim();
            if (!raw) return resolve({});
            try {
                resolve(JSON.parse(raw));
            } catch {
                reject(new Error('Invalid JSON'));
            }
        });
        req.on('error', reject);
    });
}

function formatGiveaway(gw: any, client?: any) {
    const guild = client?.guilds?.cache?.get(gw.guild_id);
    const channel = guild?.channels?.cache?.get(gw.channel_id);
    let winners: string[] = [];
    if (gw.winners) {
        try {
            winners = JSON.parse(gw.winners);
        } catch {
            winners = [];
        }
    }
    return {
        ...gw,
        ended: Boolean(gw.ended),
        cancelled: Boolean(gw.cancelled),
        winners,
        entryCount: giveawayDb.getEntryCount(gw.id),
        guildName: guild?.name || gw.guild_id,
        channelName: channel?.name || gw.channel_id,
    };
}

function parseDurationMs(input: any): number | null {
    if (typeof input === 'number' && Number.isFinite(input) && input >= 10000) return input;
    if (typeof input !== 'string' || !input.trim()) return null;
    const val = ms(input.trim() as any) as unknown as number;
    if (!val || !Number.isFinite(val) || val < 10000) return null;
    return val;
}

function startDashboardServer(client: any) {
    const port = Number(process.env.PORT || process.env.DASHBOARD_PORT) || 3000;
    const host = process.env.DASHBOARD_HOST || (process.env.PORT || process.env.RAILWAY_ENVIRONMENT ? '0.0.0.0' : '127.0.0.1');
    const localPublic = path.join(__dirname, 'public');
    const publicDir = fs.existsSync(localPublic)
        ? localPublic
        : path.join(process.cwd(), 'src', 'dashboard', 'public');

    const uploadsDir = path.join(process.cwd(), 'data', 'uploads');
    if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

    const UPLOAD_MIME: Record<string, string> = {
        'image/png': '.png',
        'image/jpeg': '.jpg',
        'image/jpg': '.jpg',
        'image/gif': '.gif',
        'image/webp': '.webp',
    };
    const EXT_MIME: Record<string, string> = {
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.gif': 'image/gif',
        '.webp': 'image/webp',
    };

    function getLocalUploadPath(urlVal: string | null): { filePath: string; fileName: string } | null {
        if (!urlVal || !urlVal.startsWith('/api/uploads/')) return null;
        const name = path.basename(urlVal);
        if (!/^[a-zA-Z0-9._-]+$/.test(name)) return null;
        const full = path.join(uploadsDir, name);
        if (!fs.existsSync(full)) return null;
        return { filePath: full, fileName: name };
    }

    function applyLocalAttachments(gw: any, embed: EmbedBuilder): AttachmentBuilder[] {
        const files: AttachmentBuilder[] = [];
        const img = getLocalUploadPath(gw.image_url);
        if (img) {
            files.push(new AttachmentBuilder(img.filePath, { name: img.fileName }));
            embed.setImage(`attachment://${img.fileName}`);
        }
        const thumb = getLocalUploadPath(gw.thumbnail_url);
        if (thumb) {
            files.push(new AttachmentBuilder(thumb.filePath, { name: thumb.fileName }));
            embed.setThumbnail(`attachment://${thumb.fileName}`);
        }
        return files;
    }

    const server = http.createServer(async (req, res) => {
        try {
            const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
            const pathname = decodeURIComponent(url.pathname);
            const method = (req.method || 'GET').toUpperCase();

            const clientId = process.env.DISCORD_CLIENT_ID || process.env.DISCORD_APPLICATION_ID || client.user?.id || '';
            const clientSecret = (process.env.DISCORD_CLIENT_SECRET || '').trim();
            const redirectUri = (process.env.OAUTH_REDIRECT_URI || `http://${host}:${port}/auth/callback`).trim();
            const isHttps = /^https:\/\//i.test(redirectUri);
            const oauthConfigured = Boolean(clientId && clientSecret);

            // Apply strict security headers to every response
            applySecurityHeaders(res, isHttps);

            // Reject invalid HTTP methods early
            if (!['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
                return sendJson(res, 405, { error: 'Method not allowed.' });
            }

            // Sliding-window rate limiting per IP
            const ip = getClientIp(req);
            if (pathname.startsWith('/auth/') && !checkRateLimit(`auth:${ip}`, 15, 60_000)) {
                return sendJson(res, 429, { error: 'Çok fazla giriş denemesi. Lütfen 1 dakika bekleyin.' });
            }
            if (pathname === '/api/uploads' && method === 'POST' && !checkRateLimit(`upload:${ip}`, 15, 60_000)) {
                return sendJson(res, 429, { error: 'Çok fazla görsel yükleme isteği. Lütfen 1 dakika bekleyin.' });
            }
            if (pathname.startsWith('/api/') && !checkRateLimit(`api:${ip}`, 120, 60_000)) {
                return sendJson(res, 429, { error: 'İstek limiti aşıldı. Lütfen biraz bekleyin.' });
            }

            // CSRF Origin guard for state-changing requests
            if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) && !isSameOrigin(req)) {
                return sendJson(res, 403, { error: 'Geçersiz istek kaynağı (CSRF koruması).' });
            }

            // ─────────── OAUTH2 ROUTES ───────────
            if (pathname === '/auth/login' && method === 'GET') {
                if (!oauthConfigured) {
                    return redirect(res, '/#/?auth_error=not_configured');
                }
                const state = crypto.randomBytes(16).toString('hex');
                setCookie(res, STATE_COOKIE, state, 600);
                const authUrl = new URL('https://discord.com/oauth2/authorize');
                authUrl.searchParams.set('client_id', clientId);
                authUrl.searchParams.set('response_type', 'code');
                authUrl.searchParams.set('redirect_uri', redirectUri);
                authUrl.searchParams.set('scope', 'identify guilds');
                authUrl.searchParams.set('state', state);
                return redirect(res, authUrl.toString());
            }

            if (pathname === '/auth/callback' && method === 'GET') {
                const code = url.searchParams.get('code');
                const returnedState = url.searchParams.get('state');
                const savedState = parseCookies(req)[STATE_COOKIE];
                setCookie(res, STATE_COOKIE, '', 0);

                if (!oauthConfigured || !code || !returnedState || !savedState || returnedState !== savedState) {
                    return redirect(res, '/#/?auth_error=invalid_state');
                }

                const tokenRes = await fetch('https://discord.com/api/v10/oauth2/token', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                    body: new URLSearchParams({
                        client_id: clientId,
                        client_secret: clientSecret,
                        grant_type: 'authorization_code',
                        code,
                        redirect_uri: redirectUri,
                    }),
                });
                if (!tokenRes.ok) {
                    return redirect(res, '/#/?auth_error=token_failed');
                }
                const tokenData: any = await tokenRes.json();
                const authHeaders = { Authorization: `Bearer ${tokenData.access_token}` };

                const [userRes, guildsRes] = await Promise.all([
                    fetch('https://discord.com/api/v10/users/@me', { headers: authHeaders }),
                    fetch('https://discord.com/api/v10/users/@me/guilds', { headers: authHeaders }),
                ]);
                if (!userRes.ok || !guildsRes.ok) {
                    return redirect(res, '/#/?auth_error=profile_failed');
                }

                const u: any = await userRes.json();
                const rawGuilds: any[] = await guildsRes.json();
                const manageableGuilds: SessionGuild[] = rawGuilds
                    .filter(canManageGuild)
                    .map((g) => ({
                        id: String(g.id),
                        name: String(g.name),
                        icon: g.icon ? `https://cdn.discordapp.com/icons/${g.id}/${g.icon}.png?size=128` : null,
                    }));

                const avatar = u.avatar
                    ? `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.png?size=128`
                    : null;

                const sid = crypto.randomBytes(24).toString('hex');
                giveawayDb.saveSession(
                    sid,
                    {
                        id: String(u.id),
                        username: String(u.username),
                        globalName: u.global_name || null,
                        avatar,
                    },
                    manageableGuilds,
                    Date.now() + SESSION_TTL_MS
                );
                setCookie(res, SESSION_COOKIE, sid, Math.floor(SESSION_TTL_MS / 1000));
                return redirect(res, '/#/');
            }

            if (pathname === '/auth/logout' && method === 'POST') {
                const sid = parseCookies(req)[SESSION_COOKIE];
                if (sid) giveawayDb.deleteSession(sid);
                setCookie(res, SESSION_COOKIE, '', 0);
                return sendJson(res, 200, { ok: true });
            }

            // ─────────── API ROUTES ───────────
            if (pathname === '/api/me' && method === 'GET') {
                const session = getSession(req);
                return sendJson(res, 200, {
                    authenticated: Boolean(session),
                    oauthConfigured,
                    user: session ? session.user : null,
                });
            }
            if (pathname === '/api/status' && method === 'GET') {
                const allActive = giveawayDb.getAllActiveGiveaways();
                const allRows = giveawayDb.db.prepare(`SELECT COUNT(*) as total, SUM(CASE WHEN ended = 1 THEN 1 ELSE 0 END) as ended FROM giveaways`).get();
                const totalEntries = giveawayDb.db.prepare(`SELECT COUNT(*) as c FROM giveaway_entries`).get().c;
                const appId = process.env.DISCORD_CLIENT_ID || process.env.DISCORD_APPLICATION_ID || client.user?.id || '';
                const inviteUrl = appId
                    ? `https://discord.com/oauth2/authorize?client_id=${appId}&permissions=8&scope=bot%20applications.commands`
                    : '#';
                return sendJson(res, 200, {
                    online: client.isReady(),
                    botTag: client.user?.tag || 'Giveaway Bot',
                    botId: client.user?.id || appId,
                    botAvatar: client.user?.displayAvatarURL?.({ size: 128 }) || null,
                    ping: Math.max(0, Math.round(client.ws?.ping || 0)),
                    uptime: client.uptime || 0,
                    guildCount: client.guilds?.cache?.size || 0,
                    activeGiveaways: allActive.length,
                    endedGiveaways: allRows?.ended || 0,
                    totalGiveaways: allRows?.total || 0,
                    totalEntries,
                    nodeVersion: process.version,
                    inviteUrl,
                    prefix: client.prefix || process.env.BOT_PREFIX || '.',
                });
            }

            // Public read for bot branding avatar & banner
            if (pathname === '/api/bot-avatar' && (method === 'GET' || method === 'HEAD')) {
                const avatarFile = path.join(process.cwd(), 'assets', 'bot-avatar.png');
                if (!fs.existsSync(avatarFile)) return sendJson(res, 404, { error: 'Avatar bulunamadı.' });
                res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=3600' });
                if (method === 'HEAD') return res.end();
                return fs.createReadStream(avatarFile).pipe(res);
            }
            if (pathname === '/api/bot-banner' && (method === 'GET' || method === 'HEAD')) {
                const bannerFile = path.join(process.cwd(), 'assets', 'bot-banner.png');
                if (!fs.existsSync(bannerFile)) return sendJson(res, 404, { error: 'Banner bulunamadı.' });
                res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=3600' });
                if (method === 'HEAD') return res.end();
                return fs.createReadStream(bannerFile).pipe(res);
            }

            // Public read for uploaded preview images
            const uploadGetMatch = pathname.match(/^\/api\/uploads\/([a-zA-Z0-9._-]+)$/);
            if (uploadGetMatch && method === 'GET') {
                const filePath = path.join(uploadsDir, uploadGetMatch[1]);
                if (!filePath.startsWith(uploadsDir) || !fs.existsSync(filePath)) {
                    return sendJson(res, 404, { error: 'Görsel bulunamadı.' });
                }
                const ext = path.extname(filePath).toLowerCase();
                res.writeHead(200, { 'Content-Type': EXT_MIME[ext] || 'application/octet-stream' });
                return fs.createReadStream(filePath).pipe(res);
            }

            // Protect all remaining /api/* routes (except /api/status and /api/me)
            const session = pathname.startsWith('/api/') && pathname !== '/api/status' && pathname !== '/api/me'
                ? getSession(req)
                : null;
            if (pathname.startsWith('/api/') && pathname !== '/api/status' && pathname !== '/api/me' && !session) {
                return sendJson(res, 401, { error: 'Bu işlem için Discord ile giriş yapmalısınız.' });
            }

            // POST /api/uploads (save image from dashboard File Explorer)
            if (pathname === '/api/uploads' && method === 'POST') {
                const body = await readJsonBody(req, 12_000_000);
                const dataUrl = String(body.dataUrl || '');
                const match = dataUrl.match(/^data:(image\/(?:png|jpe?g|gif|webp));base64,(.+)$/i);
                if (!match) {
                    return sendJson(res, 400, { error: 'Sadece PNG, JPG, GIF veya WEBP görsel yüklenebilir.' });
                }
                const mime = match[1].toLowerCase();
                const ext = UPLOAD_MIME[mime] || '.png';
                const buffer = Buffer.from(match[2], 'base64');
                if (buffer.length > 8 * 1024 * 1024) {
                    return sendJson(res, 400, { error: 'Görsel boyutu en fazla 8 MB olabilir.' });
                }
                if (!hasValidImageMagicBytes(buffer, mime)) {
                    return sendJson(res, 400, { error: 'Geçersiz veya bozuk görsel dosyası.' });
                }
                const fileName = `${crypto.randomBytes(12).toString('hex')}${ext}`;
                fs.writeFileSync(path.join(uploadsDir, fileName), buffer);
                return sendJson(res, 201, { url: `/api/uploads/${fileName}`, filename: fileName });
            }

            if (pathname === '/api/guilds' && method === 'GET') {
                const botGuilds = client.guilds?.cache;
                const userGuilds: SessionGuild[] = session!.guilds || [];
                const guilds = userGuilds.map((ug) => {
                    const live = botGuilds?.get?.(ug.id);
                    if (live) {
                        const stats = giveawayDb.getStats(live.id);
                        return {
                            id: live.id,
                            name: live.name,
                            icon: live.iconURL?.({ size: 128 }) || ug.icon || null,
                            memberCount: live.memberCount || 0,
                            activeGiveaways: stats.active,
                            endedGiveaways: stats.ended,
                            totalGiveaways: stats.total,
                            totalEntries: stats.totalEntries,
                            hasBot: true,
                            inviteUrl: null,
                        };
                    }
                    const inviteUrl = clientId
                        ? `https://discord.com/oauth2/authorize?client_id=${clientId}&permissions=8&scope=bot%20applications.commands&guild_id=${ug.id}&disable_guild_select=true`
                        : '#';
                    return {
                        id: ug.id,
                        name: ug.name,
                        icon: ug.icon || null,
                        memberCount: 0,
                        activeGiveaways: 0,
                        endedGiveaways: 0,
                        totalGiveaways: 0,
                        totalEntries: 0,
                        hasBot: false,
                        inviteUrl,
                    };
                });
                guilds.sort((a, b) => {
                    if (a.hasBot !== b.hasBot) return a.hasBot ? -1 : 1;
                    return a.name.localeCompare(b.name, 'tr');
                });
                return sendJson(res, 200, { guilds });
            }

            if (pathname === '/api/giveaways' && method === 'GET') {
                const rows = giveawayDb.db
                    .prepare(`SELECT * FROM giveaways ORDER BY ended ASC, end_time ASC LIMIT 200`)
                    .all()
                    .filter((r: any) => {
                        if (!session!.guildIds.has(String(r.guild_id))) return false;
                        return giveawayDb.getGuildSettings(String(r.guild_id)).public_giveaways;
                    });
                return sendJson(res, 200, { giveaways: rows.map((r: any) => formatGiveaway(r, client)) });
            }

            // Guild-level permission check for all /api/guilds/:guildId/* routes
            const anyGuildMatch = pathname.match(/^\/api\/guilds\/(\d+)/);
            if (anyGuildMatch && !session!.guildIds.has(anyGuildMatch[1])) {
                return sendJson(res, 403, { error: 'Bu sunucuyu yönetme yetkiniz yok.' });
            }

            // GET /api/guilds/:guildId
            const guildMatch = pathname.match(/^\/api\/guilds\/(\d+)$/);
            if (guildMatch && method === 'GET') {
                const guild = client.guilds?.cache?.get(guildMatch[1]);
                if (!guild) return sendJson(res, 404, { error: 'Sunucu bulunamadı.' });
                const channels = [...guild.channels.cache.values()]
                    .filter((c: any) => c.type === ChannelType.GuildText || c.type === ChannelType.GuildAnnouncement)
                    .sort((a: any, b: any) => (a.rawPosition || 0) - (b.rawPosition || 0))
                    .map((c: any) => ({ id: c.id, name: c.name }));
                const roles = [...guild.roles.cache.values()]
                    .filter((r: any) => r.id !== guild.id)
                    .sort((a: any, b: any) => b.position - a.position)
                    .map((r: any) => ({ id: r.id, name: r.name, color: r.hexColor }));
                return sendJson(res, 200, {
                    id: guild.id,
                    name: guild.name,
                    icon: guild.iconURL?.({ size: 128 }) || null,
                    memberCount: guild.memberCount || 0,
                    channels,
                    roles,
                    stats: giveawayDb.getStats(guild.id),
                });
            }

            // GET / DELETE /api/guilds/:guildId/logs
            const logsMatch = pathname.match(/^\/api\/guilds\/(\d+)\/logs$/);
            if (logsMatch && method === 'GET') {
                const eventType = url.searchParams.get('type') || 'all';
                const limit = Number(url.searchParams.get('limit')) || 100;
                return sendJson(res, 200, { logs: giveawayDb.getLogs(logsMatch[1], eventType, limit) });
            }
            if (logsMatch && method === 'DELETE') {
                const deleted = giveawayDb.clearLogs(logsMatch[1]);
                return sendJson(res, 200, { ok: true, deleted });
            }

            // GET / PUT /api/guilds/:guildId/settings
            const settingsMatch = pathname.match(/^\/api\/guilds\/(\d+)\/settings$/);
            if (settingsMatch && method === 'GET') {
                return sendJson(res, 200, { settings: giveawayDb.getGuildSettings(settingsMatch[1]) });
            }
            if (settingsMatch && (method === 'PUT' || method === 'PATCH')) {
                const body = await readJsonBody(req);
                const saved = giveawayDb.saveGuildSettings(settingsMatch[1], body);
                await client.giveawayManager.logEvent(
                    settingsMatch[1],
                    'Sunucu Ayarları Güncellendi',
                    `**Dil:** ${saved.language.toUpperCase()} | **Captcha:** ${saved.require_captcha ? 'Açık' : 'Kapalı'} | **Logger:** ${saved.logger_enabled ? 'Açık' : 'Kapalı'}`,
                    '#5865F2',
                    'settings',
                    session!.user.id,
                    session!.user.username
                );
                return sendJson(res, 200, { settings: saved });
            }

            // GET / POST /api/guilds/:guildId/schedules
            const schedListMatch = pathname.match(/^\/api\/guilds\/(\d+)\/schedules$/);
            if (schedListMatch && method === 'GET') {
                return sendJson(res, 200, { schedules: giveawayDb.getScheduledGiveaways(schedListMatch[1]) });
            }
            if (schedListMatch && method === 'POST') {
                const guildId = schedListMatch[1];
                const guild = client.guilds?.cache?.get(guildId);
                if (!guild) return sendJson(res, 404, { error: 'Sunucu bulunamadı.' });

                const body = await readJsonBody(req);
                const channelId = String(body.channelId || '').trim();
                const prize = String(body.prize || '').trim();
                const winnerCount = Math.min(50, Math.max(1, parseInt(body.winnerCount, 10) || 1));
                if (!channelId) return sendJson(res, 400, { error: 'Lütfen bir kanal seçin.' });
                if (!prize) return sendJson(res, 400, { error: 'Ödül alanı zorunludur.' });

                let startAt: number | null = null;
                if (body.startTime) startAt = Number(body.startTime);
                else if (body.startDuration) {
                    const sd = parseDurationMs(body.startDuration);
                    if (sd) startAt = Date.now() + sd;
                }
                if (!startAt || !Number.isFinite(startAt) || startAt < Date.now() + 10_000) {
                    return sendJson(res, 400, { error: 'Başlangıç zamanı en az 10 sn ileride olmalıdır.' });
                }

                let durationMs: number | null = null;
                if (body.endTime) durationMs = Number(body.endTime) - startAt;
                else if (body.endDuration) durationMs = parseDurationMs(body.endDuration);
                if (!durationMs || durationMs < 10_000 || durationMs > 31 * 24 * 60 * 60 * 1000) {
                    return sendJson(res, 400, { error: 'Bitiş süresi başlangıçtan en az 10 sn sonra ve en fazla 31 gün olmalıdır.' });
                }

                const imageUrl = !body.imageUrl
                    ? null
                    : String(body.imageUrl).startsWith('/api/uploads/')
                        ? String(body.imageUrl)
                        : await resolveImageUrl(body.imageUrl);
                const thumbnailUrl = !body.thumbnailUrl
                    ? null
                    : String(body.thumbnailUrl).startsWith('/api/uploads/')
                        ? String(body.thumbnailUrl)
                        : await resolveImageUrl(body.thumbnailUrl);

                const created = giveawayDb.createScheduledGiveaway(
                    guildId,
                    channelId,
                    String(body.hostId || client.user?.id || guild.ownerId),
                    prize,
                    startAt,
                    durationMs,
                    winnerCount,
                    body.description ? String(body.description).trim() : null,
                    {
                        color: body.color || '#5865F2',
                        endColor: body.endColor || '#2B2D31',
                        imageUrl,
                        thumbnailUrl,
                        requireCaptcha: Boolean(body.requireCaptcha),
                        dropMode: Boolean(body.dropMode),
                        minParticipants: Math.max(0, parseInt(body.minParticipants, 10) || 0),
                        maxParticipants: Math.max(0, parseInt(body.maxParticipants, 10) || 0),
                        secretCode: body.secretCode ? String(body.secretCode).trim() : null,
                        customEmoji: body.customEmoji ? String(body.customEmoji).trim() : null,
                        requiredRoleId: body.requiredRoleId || null,
                        requiredServerAgeDays: Math.max(0, parseInt(body.requiredServerAgeDays, 10) || 0),
                        requiredAccountAgeDays: Math.max(0, parseInt(body.requiredAccountAgeDays, 10) || 0),
                        bypassRoleId: body.bypassRoleId || null,
                        blacklistRoleId: body.blacklistRoleId || null,
                        bonusRoleId: body.bonusRoleId || null,
                        bonusEntries: Math.max(1, parseInt(body.bonusEntries, 10) || 2),
                        winnersRoleId: body.winnersRoleId || null,
                        winnerRoleRemoveMs: body.winnerRoleRemoveDuration ? (parseDurationMs(body.winnerRoleRemoveDuration) || 0) : 0,
                        createWinnerThread: Boolean(body.createWinnerThread),
                        winnerThreadType: body.winnerThreadType === 'public' ? 'public' : 'private',
                        winnerThreadMessage: body.winnerThreadMessage ? String(body.winnerThreadMessage).trim() : null,
                        entryConfirmMessage: body.entryConfirmMessage ? String(body.entryConfirmMessage).trim() : null,
                        entryDenyMessage: body.entryDenyMessage ? String(body.entryDenyMessage).trim() : null,
                        entryRemoveMessage: body.entryRemoveMessage ? String(body.entryRemoveMessage).trim() : null,
                        persistEntries: Boolean(body.persistEntries),
                        createMessage: body.createMessage ? String(body.createMessage).trim() : null,
                        winnersDmMessage: body.winnersDmMessage ? String(body.winnersDmMessage).trim() : null,
                    }
                );
                client.giveawayManager.scheduleStart(created);
                await client.giveawayManager.logEvent(
                    guildId,
                    'Zamanlanmış Çekiliş Oluşturuldu',
                    `**Ödül:** ${created.prize}\n**Kanal:** <#${created.channel_id}>`,
                    '#5865F2',
                    'schedule',
                    session!.user.id,
                    session!.user.username
                );
                return sendJson(res, 201, { schedule: created });
            }

            // DELETE /api/guilds/:guildId/schedules/:id
            const schedDelMatch = pathname.match(/^\/api\/guilds\/(\d+)\/schedules\/(\d+)$/);
            if (schedDelMatch && method === 'DELETE') {
                const [, guildId, idStr] = schedDelMatch;
                const scId = parseInt(idStr, 10);
                if (client.giveawayManager.scheduleTimers?.has(scId)) {
                    clearTimeout(client.giveawayManager.scheduleTimers.get(scId));
                    client.giveawayManager.scheduleTimers.delete(scId);
                }
                const ok = giveawayDb.deleteScheduledGiveaway(guildId, scId);
                if (ok) {
                    await client.giveawayManager.logEvent(
                        guildId,
                        'Zamanlanmış Çekiliş Silindi',
                        `**ID:** \`${scId}\``,
                        '#ED4245',
                        'schedule',
                        session!.user.id,
                        session!.user.username
                    );
                }
                return sendJson(res, 200, { ok });
            }

            // GET / POST /api/guilds/:guildId/templates
            const tplListMatch = pathname.match(/^\/api\/guilds\/(\d+)\/templates$/);
            if (tplListMatch && method === 'GET') {
                return sendJson(res, 200, { templates: giveawayDb.getTemplates(tplListMatch[1]) });
            }
            if (tplListMatch && method === 'POST') {
                const body = await readJsonBody(req);
                if (!body.name || !String(body.name).trim()) {
                    return sendJson(res, 400, { error: 'Şablon adı zorunludur.' });
                }
                const created = giveawayDb.createTemplate(tplListMatch[1], body);
                await client.giveawayManager.logEvent(
                    tplListMatch[1],
                    'Çekiliş Şablonu Oluşturuldu',
                    `**Şablon:** ${created.name}`,
                    '#5865F2',
                    'template',
                    session!.user.id,
                    session!.user.username
                );
                return sendJson(res, 201, { template: created });
            }

            // DELETE /api/guilds/:guildId/templates/:id
            const tplDelMatch = pathname.match(/^\/api\/guilds\/(\d+)\/templates\/(\d+)$/);
            if (tplDelMatch && method === 'DELETE') {
                const ok = giveawayDb.deleteTemplate(tplDelMatch[1], parseInt(tplDelMatch[2], 10));
                if (ok) {
                    await client.giveawayManager.logEvent(
                        tplDelMatch[1],
                        'Çekiliş Şablonu Silindi',
                        `**ID:** \`${tplDelMatch[2]}\``,
                        '#ED4245',
                        'template',
                        session!.user.id,
                        session!.user.username
                    );
                }
                return sendJson(res, 200, { ok });
            }

            // GET / POST /api/guilds/:guildId/giveaways
            const gwListMatch = pathname.match(/^\/api\/guilds\/(\d+)\/giveaways$/);
            if (gwListMatch && method === 'GET') {
                const guildId = gwListMatch[1];
                const rows = giveawayDb.db
                    .prepare(`SELECT * FROM giveaways WHERE guild_id = ? ORDER BY ended ASC, end_time DESC`)
                    .all(guildId);
                return sendJson(res, 200, {
                    giveaways: rows.map((r: any) => formatGiveaway(r, client)),
                    stats: giveawayDb.getStats(guildId),
                });
            }

            if (gwListMatch && method === 'POST') {
                const guildId = gwListMatch[1];
                const guild = client.guilds?.cache?.get(guildId);
                if (!guild) return sendJson(res, 404, { error: 'Sunucu bulunamadı.' });

                const body = await readJsonBody(req);
                const channelId = String(body.channelId || '').trim();
                const prize = String(body.prize || '').trim();
                const durationMs = body.endTime
                    ? Math.max(0, Number(body.endTime) - Date.now())
                    : parseDurationMs(body.duration);
                const winnerCount = Math.min(50, Math.max(1, parseInt(body.winnerCount, 10) || 1));

                if (!channelId) return sendJson(res, 400, { error: 'Lütfen bir kanal seçin.' });
                if (!prize) return sendJson(res, 400, { error: 'Ödül alanı zorunludur.' });
                if (!durationMs || durationMs < 10000) return sendJson(res, 400, { error: 'Geçersiz süre veya bitiş tarihi (en az 10 sn ileride olmalı).' });
                if (durationMs > 31 * 24 * 60 * 60 * 1000) {
                    return sendJson(res, 400, { error: 'Süre en fazla 31 gün olabilir.' });
                }

                const channel: any = await guild.channels.fetch(channelId).catch(() => null);
                if (!channel || typeof channel.send !== 'function') {
                    return sendJson(res, 400, { error: 'Seçilen kanal bulunamadı veya mesaj gönderilemiyor.' });
                }

                const imageUrl = !body.imageUrl
                    ? null
                    : String(body.imageUrl).startsWith('/api/uploads/')
                        ? String(body.imageUrl)
                        : await resolveImageUrl(body.imageUrl);
                const thumbnailUrl = !body.thumbnailUrl
                    ? null
                    : String(body.thumbnailUrl).startsWith('/api/uploads/')
                        ? String(body.thumbnailUrl)
                        : await resolveImageUrl(body.thumbnailUrl);
                if (body.imageUrl && !imageUrl) return sendJson(res, 400, { error: 'Geçersiz görsel URL.' });
                if (body.thumbnailUrl && !thumbnailUrl) return sendJson(res, 400, { error: 'Geçersiz küçük görsel URL.' });

                const endTime = Date.now() + durationMs;
                const hostId = String(body.hostId || client.user?.id || guild.ownerId);

                const roleRemoveMs = body.winnerRoleRemoveDuration ? (parseDurationMs(body.winnerRoleRemoveDuration) || 0) : 0;

                const giveawayId = giveawayDb.createGiveaway(guildId, channelId, hostId, prize, endTime, {
                    description: body.description ? String(body.description).trim() : null,
                    winnerCount,
                    requiredRoleId: body.requiredRoleId || null,
                    requiredServerAgeDays: Math.max(0, parseInt(body.requiredServerAgeDays, 10) || 0),
                    requiredAccountAgeDays: Math.max(0, parseInt(body.requiredAccountAgeDays, 10) || 0),
                    bypassRoleId: body.bypassRoleId || null,
                    bonusRoleId: body.bonusRoleId || null,
                    bonusEntries: Math.max(1, parseInt(body.bonusEntries, 10) || 2),
                    winnersRoleId: body.winnersRoleId || null,
                    winnersDmMessage: body.winnersDmMessage ? String(body.winnersDmMessage).trim() : null,
                    createMessage: body.createMessage ? String(body.createMessage).trim() : null,
                    color: body.color || '#2B2D31',
                    endColor: body.endColor || '#2B2D31',
                    imageUrl,
                    thumbnailUrl,
                    dropMode: Boolean(body.dropMode),
                    minParticipants: Math.max(0, parseInt(body.minParticipants, 10) || 0),
                    maxParticipants: Math.max(0, parseInt(body.maxParticipants, 10) || 0),
                    secretCode: body.secretCode ? String(body.secretCode).trim() : null,
                    blacklistRoleId: body.blacklistRoleId || null,
                    customEmoji: body.customEmoji ? String(body.customEmoji).trim() : null,
                    winnerRoleRemoveMs: roleRemoveMs,
                    createWinnerThread: Boolean(body.createWinnerThread),
                    winnerThreadType: body.winnerThreadType === 'public' ? 'public' : 'private',
                    winnerThreadMessage: body.winnerThreadMessage ? String(body.winnerThreadMessage).trim() : null,
                    entryConfirmMessage: body.entryConfirmMessage ? String(body.entryConfirmMessage).trim() : null,
                    entryDenyMessage: body.entryDenyMessage ? String(body.entryDenyMessage).trim() : null,
                    entryRemoveMessage: body.entryRemoveMessage ? String(body.entryRemoveMessage).trim() : null,
                    persistEntries: Boolean(body.persistEntries),
                    requireCaptcha: Boolean(body.requireCaptcha),
                });

                const gw = giveawayDb.getGiveaway(giveawayId);
                const manager = client.giveawayManager;
                const embed = manager.buildEmbed(gw);
                const files = applyLocalAttachments(gw, embed);
                const payload: any = {
                    embeds: [embed],
                    components: manager.buildButtons(gw),
                };
                if (files.length) payload.files = files;
                if (gw.create_message) payload.content = gw.create_message;

                const msg = await channel.send(payload);
                // Keep /api/uploads/<file> in SQLite; buildEmbed() maps it to attachment://<file>
                // so Discord keeps the uploaded image INSIDE the embed on every edit without re-uploading.
                giveawayDb.setMessageId(giveawayId, msg.id);
                const saved = giveawayDb.getGiveaway(giveawayId);
                manager.scheduleEnd(saved);
                manager.scheduleUpdate(saved);
                await manager.logEvent(
                    guildId,
                    'Yeni Çekiliş Oluşturuldu',
                    `**Ödül:** ${saved.prize}\n**Kanal:** <#${saved.channel_id}>\n**Kazanan:** ${saved.winner_count}`,
                    '#5865F2',
                    'create',
                    session!.user.id,
                    session!.user.username
                );

                return sendJson(res, 201, { giveaway: formatGiveaway(saved, client) });
            }

            // PATCH / DELETE /api/guilds/:guildId/giveaways/:id
            const gwItemMatch = pathname.match(/^\/api\/guilds\/(\d+)\/giveaways\/(\d+)$/);
            if (gwItemMatch && method === 'PATCH') {
                const [, guildId, idStr] = gwItemMatch;
                const gwId = parseInt(idStr, 10);
                const gw = giveawayDb.getGiveaway(gwId);
                if (!gw || gw.guild_id !== guildId) return sendJson(res, 404, { error: 'Çekiliş bulunamadı.' });
                if (gw.ended || gw.cancelled) return sendJson(res, 400, { error: 'Bitmiş/iptal edilmiş çekiliş düzenlenemez.' });

                const body = await readJsonBody(req);
                const updates: any = {};
                if (body.prize !== undefined) updates.prize = String(body.prize).trim();
                if (body.description !== undefined) updates.description = String(body.description).trim() || null;
                if (body.winnerCount !== undefined) {
                    updates.winner_count = Math.min(50, Math.max(1, parseInt(body.winnerCount, 10) || 1));
                }
                if (body.color !== undefined) updates.color = body.color || '#2B2D31';
                if (body.endColor !== undefined) updates.end_color = body.endColor || '#2B2D31';
                if (body.requiredRoleId !== undefined) updates.required_role_id = body.requiredRoleId || null;
                if (body.requiredServerAgeDays !== undefined) updates.required_server_age_days = Math.max(0, parseInt(body.requiredServerAgeDays, 10) || 0);
                if (body.requiredAccountAgeDays !== undefined) updates.required_account_age_days = Math.max(0, parseInt(body.requiredAccountAgeDays, 10) || 0);
                if (body.hostId !== undefined && body.hostId) updates.host_id = String(body.hostId).trim();
                if (body.requireCaptcha !== undefined) updates.require_captcha = body.requireCaptcha ? 1 : 0;
                if (body.bypassRoleId !== undefined) updates.bypass_role_id = body.bypassRoleId || null;
                if (body.bonusRoleId !== undefined) updates.bonus_role_id = body.bonusRoleId || null;
                if (body.bonusEntries !== undefined) updates.bonus_entries = Math.max(1, parseInt(body.bonusEntries, 10) || 2);
                if (body.winnersRoleId !== undefined) updates.winners_role_id = body.winnersRoleId || null;
                if (body.winnersDmMessage !== undefined) updates.winners_dm_message = String(body.winnersDmMessage).trim() || null;

                if (body.imageUrl !== undefined) {
                    if (!body.imageUrl) updates.image_url = null;
                    else if (String(body.imageUrl).startsWith('/api/uploads/')) updates.image_url = String(body.imageUrl);
                    else {
                        const resolved = await resolveImageUrl(body.imageUrl);
                        if (!resolved) return sendJson(res, 400, { error: 'Geçersiz görsel URL.' });
                        updates.image_url = resolved;
                    }
                }
                if (body.thumbnailUrl !== undefined) {
                    if (!body.thumbnailUrl) updates.thumbnail_url = null;
                    else if (String(body.thumbnailUrl).startsWith('/api/uploads/')) updates.thumbnail_url = String(body.thumbnailUrl);
                    else {
                        const resolved = await resolveImageUrl(body.thumbnailUrl);
                        if (!resolved) return sendJson(res, 400, { error: 'Geçersiz küçük görsel URL.' });
                        updates.thumbnail_url = resolved;
                    }
                }
                if (body.duration) {
                    const durationMs = parseDurationMs(body.duration);
                    if (!durationMs) return sendJson(res, 400, { error: 'Geçersiz süre.' });
                    updates.end_time = Date.now() + durationMs;
                }

                giveawayDb.updateGiveaway(gwId, updates);
                const updated = giveawayDb.getGiveaway(gwId);
                if (updates.end_time) {
                    client.giveawayManager.scheduleEnd(updated);
                    client.giveawayManager.scheduleUpdate(updated);
                }
                if (
                    (updates.image_url && String(updates.image_url).startsWith('/api/uploads/')) ||
                    (updates.thumbnail_url && String(updates.thumbnail_url).startsWith('/api/uploads/'))
                ) {
                    const ch: any = await client.channels.fetch(updated.channel_id).catch(() => null);
                    const msg = ch && updated.message_id ? await ch.messages.fetch(updated.message_id).catch(() => null) : null;
                    if (msg) {
                        const embed = client.giveawayManager.buildEmbed(updated);
                        const files = applyLocalAttachments(updated, embed);
                        await msg.edit({
                            embeds: [embed],
                            components: client.giveawayManager.buildButtons(updated),
                            files,
                            attachments: [],
                        }).catch(() => null);
                    }
                } else {
                    await client.giveawayManager.updateGiveawayEmbed(gwId);
                }
                await client.giveawayManager.logEvent(
                    guildId,
                    'Çekiliş Düzenlendi',
                    `**Ödül:** ${updated.prize}\n**ID:** \`${gwId}\``,
                    '#4E8AFF',
                    'edit',
                    session!.user.id,
                    session!.user.username
                );
                return sendJson(res, 200, { giveaway: formatGiveaway(giveawayDb.getGiveaway(gwId), client) });
            }

            if (gwItemMatch && method === 'DELETE') {
                const [, guildId, idStr] = gwItemMatch;
                const gwId = parseInt(idStr, 10);
                const gw = giveawayDb.getGiveaway(gwId);
                if (!gw || gw.guild_id !== guildId) return sendJson(res, 404, { error: 'Çekiliş bulunamadı.' });

                const manager = client.giveawayManager;
                if (manager.timers.has(gwId)) { clearTimeout(manager.timers.get(gwId)); manager.timers.delete(gwId); }
                if (manager.updateIntervals.has(gwId)) { clearInterval(manager.updateIntervals.get(gwId)); manager.updateIntervals.delete(gwId); }

                const channel: any = await client.channels.fetch(gw.channel_id).catch(() => null);
                if (channel && gw.message_id) {
                    const msg = await channel.messages.fetch(gw.message_id).catch(() => null);
                    if (msg) await msg.delete().catch(() => {});
                }

                giveawayDb.deleteGiveaway(gwId);
                // Clean up orphaned local upload files no longer referenced by any giveaway
                for (const u of [gw.image_url, gw.thumbnail_url]) {
                    const local = getLocalUploadPath(u);
                    if (local) {
                        const refCount = giveawayDb.db
                            .prepare(`SELECT COUNT(*) as c FROM giveaways WHERE image_url = ? OR thumbnail_url = ?`)
                            .get(u, u).c;
                        if (refCount === 0) {
                            try { fs.unlinkSync(local.filePath); } catch {}
                        }
                    }
                }
                await manager.logEvent(
                    guildId,
                    'Çekiliş Silindi',
                    `**Ödül:** ${gw.prize}\n**ID:** \`${gwId}\``,
                    '#ED4245',
                    'delete',
                    session!.user.id,
                    session!.user.username
                );
                return sendJson(res, 200, { ok: true });
            }

            // Actions: end / reroll / cancel
            const gwActionMatch = pathname.match(/^\/api\/guilds\/(\d+)\/giveaways\/(\d+)\/(end|reroll|cancel)$/);
            if (gwActionMatch && method === 'POST') {
                const [, guildId, idStr, action] = gwActionMatch;
                const gwId = parseInt(idStr, 10);
                const gw = giveawayDb.getGiveaway(gwId);
                if (!gw || gw.guild_id !== guildId) return sendJson(res, 404, { error: 'Çekiliş bulunamadı.' });

                if (action === 'end') {
                    if (gw.ended) return sendJson(res, 400, { error: 'Çekiliş zaten bitmiş.' });
                    await client.giveawayManager.endGiveaway(gwId);
                    return sendJson(res, 200, { giveaway: formatGiveaway(giveawayDb.getGiveaway(gwId), client) });
                }

                if (action === 'reroll') {
                    if (!gw.ended) return sendJson(res, 400, { error: 'Çekiliş henüz bitmemiş.' });
                    const body = await readJsonBody(req);
                    const count = body.winners ? Math.max(1, parseInt(body.winners, 10)) : null;
                    const newWinners = await client.giveawayManager.rerollGiveaway(gwId, count);
                    if (!newWinners || newWinners.length === 0) {
                        return sendJson(res, 400, { error: 'Yeterli katılımcı bulunamadı.' });
                    }
                    const channel: any = await client.channels.fetch(gw.channel_id).catch(() => null);
                    if (channel) {
                        const mentions = newWinners.map((w: string) => `<@${w}>`).join(', ');
                        await channel.send({
                            content: `${getEmojis('REFRESH')} **${gw.prize}** çekilişi yeniden çekildi!\n${getEmojis('CONFETTI')} Yeni Kazanan${newWinners.length > 1 ? 'lar' : ''}: ${mentions}`,
                        }).catch(() => {});
                    }
                    await client.giveawayManager.logEvent(
                        guildId,
                        'Çekiliş Yeniden Çekildi (Reroll)',
                        `**Ödül:** ${gw.prize}\n**Yeni Kazananlar:** ${newWinners.map((w: string) => `<@${w}>`).join(', ')}`,
                        '#F0B232',
                        'reroll',
                        session!.user.id,
                        session!.user.username
                    );
                    return sendJson(res, 200, { giveaway: formatGiveaway(giveawayDb.getGiveaway(gwId), client), winners: newWinners });
                }

                if (action === 'cancel') {
                    if (gw.ended) return sendJson(res, 400, { error: 'Çekiliş zaten bitmiş.' });
                    const manager = client.giveawayManager;
                    if (manager.timers.has(gwId)) { clearTimeout(manager.timers.get(gwId)); manager.timers.delete(gwId); }
                    if (manager.updateIntervals.has(gwId)) { clearInterval(manager.updateIntervals.get(gwId)); manager.updateIntervals.delete(gwId); }
                    giveawayDb.cancelGiveaway(gwId);

                    const channel: any = await client.channels.fetch(gw.channel_id).catch(() => null);
                    if (channel && gw.message_id) {
                        const msg = await channel.messages.fetch(gw.message_id).catch(() => null);
                        if (msg) {
                            const embed = new EmbedBuilder()
                                .setColor('#ED4245')
                                .setTitle(`İPTAL EDİLDİ: ${gw.prize}`)
                                .setDescription(`${getEmojis('ERROR')} Bu çekiliş dashboard üzerinden iptal edildi.`);
                            const row = new ActionRowBuilder().addComponents(
                                new ButtonBuilder().setCustomId(`cancelled_${gwId}`).setLabel('İptal Edildi').setStyle(ButtonStyle.Danger).setDisabled(true)
                            );
                            await msg.edit({ embeds: [embed], components: [row] }).catch(() => {});
                        }
                    }
                    await client.giveawayManager.logEvent(
                        guildId,
                        'Çekiliş İptal Edildi',
                        `**Ödül:** ${gw.prize}\n**ID:** \`${gwId}\``,
                        '#ED4245',
                        'cancel',
                        session!.user.id,
                        session!.user.username
                    );
                    return sendJson(res, 200, { giveaway: formatGiveaway(giveawayDb.getGiveaway(gwId), client) });
                }
            }

            // GET /api/guilds/:guildId/giveaways/:id/entries
            const entriesMatch = pathname.match(/^\/api\/guilds\/(\d+)\/giveaways\/(\d+)\/entries$/);
            if (entriesMatch && method === 'GET') {
                const [, guildId, idStr] = entriesMatch;
                const gwId = parseInt(idStr, 10);
                const gw = giveawayDb.getGiveaway(gwId);
                if (!gw || gw.guild_id !== guildId) return sendJson(res, 404, { error: 'Çekiliş bulunamadı.' });
                const rows = giveawayDb.getEntries(gwId);
                const entries = rows.map((e: any) => {
                    const user = client.users?.cache?.get(e.user_id);
                    return {
                        userId: e.user_id,
                        username: user?.tag || user?.username || e.user_id,
                        avatar: user?.displayAvatarURL?.({ size: 64 }) || null,
                        entries: e.entries,
                        enteredAt: e.entered_at,
                    };
                });
                return sendJson(res, 200, { entries });
            }

            // DELETE /api/guilds/:guildId/giveaways/:id/entries/:userId
            const entryDeleteMatch = pathname.match(/^\/api\/guilds\/(\d+)\/giveaways\/(\d+)\/entries\/(\d+)$/);
            if (entryDeleteMatch && method === 'DELETE') {
                const [, guildId, idStr, userId] = entryDeleteMatch;
                const gwId = parseInt(idStr, 10);
                const gw = giveawayDb.getGiveaway(gwId);
                if (!gw || gw.guild_id !== guildId) return sendJson(res, 404, { error: 'Çekiliş bulunamadı.' });
                const removed = giveawayDb.removeEntry(gwId, userId);
                if (removed) {
                    await client.giveawayManager.updateGiveawayEmbed(gwId);
                    await client.giveawayManager.logEvent(
                        guildId,
                        'Katılımcı Çıkarıldı',
                        `**Ödül:** ${gw.prize}\n**Kullanıcı:** <@${userId}> (\`${userId}\`)`,
                        '#F0B232',
                        'entry_remove',
                        session!.user.id,
                        session!.user.username
                    );
                }
                return sendJson(res, 200, { ok: removed });
            }

            if (pathname.startsWith('/api/')) {
                return sendJson(res, 404, { error: 'API endpoint bulunamadı.' });
            }

            // ─────────── STATIC FILES + SPA FALLBACK ───────────
            let filePath = path.join(publicDir, pathname === '/' ? 'index.html' : pathname);
            if (!filePath.startsWith(publicDir) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
                filePath = path.join(publicDir, 'index.html');
            }

            const ext = path.extname(filePath).toLowerCase();
            res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
            fs.createReadStream(filePath).pipe(res);
        } catch (err: any) {
            console.error('Dashboard hatası:', err);
            if (!res.headersSent) {
                sendJson(res, 500, { error: 'Beklenmeyen bir sunucu hatası oluştu.' });
            }
        }
    });

    server.listen(port, host, () => {
        const ts = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        console.log(`  [${ts}] 🌐 PANEL     │ http://${host}:${port} adresinde çalışıyor.`);
    });

    return server;
}

export { startDashboardServer };
