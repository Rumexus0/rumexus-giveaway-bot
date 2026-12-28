/**
 * Standalone Giveaway Bot — Dinamik Application Emoji Yöneticisi
 * Emojileri Discord Developer Portal (Application Emojis) üzerinden çeker
 * ve `getEmojis()` / `EMOJIS.<KEY>` ile erişim sağlar.
 *
 * NOT: Özel emojiler mesaj content, embed description/field ve buton .setEmoji()
 *      alanlarında render edilir. Embed title/author/footer, modal ve konsol
 *      loglarında Unicode emoji kullanılmalıdır.
 */

const FALLBACKS: Record<string, string> = {
    PARTY: '🎉',
    CONFETTI: '🎊',
    SUCCESS: '✅',
    ERROR: '❌',
    WARN: '⚠️',
    INFO: 'ℹ️',
    LIST: '📋',
    REFRESH: '🔄',
    LOADING: '⏳',
    CLOCK: '⏰',
    USERS: '👥',
    USER: '👤',
    TROPHY: '🏆',
    LINK: '🔗',
    TRASH: '🗑️',
    EDIT: '🔧',
    PLAY: '▶️',
    CANCEL: '✖️',
    LEAVE: '🚪',
    SAD: '😔',
    SETTINGS: '⚙️',
    BOLT: '⚡',
    SPARKLE: '✨',
    LOCK: '🔐',
};

const PORTAL_NAMES: Record<string, string> = {
    PARTY: 'gw_party',
    CONFETTI: 'gw_confetti',
    SUCCESS: 'gw_success',
    ERROR: 'gw_error',
    WARN: 'gw_warn',
    INFO: 'gw_info',
    LIST: 'gw_list',
    REFRESH: 'gw_refresh',
    LOADING: 'gw_loading',
    CLOCK: 'gw_clock',
    USERS: 'gw_users',
    USER: 'gw_user',
    TROPHY: 'gw_trophy',
    LINK: 'gw_link',
    TRASH: 'gw_trash',
    EDIT: 'gw_edit',
    PLAY: 'gw_play',
    CANCEL: 'gw_cancel',
    LEAVE: 'gw_leave',
    SAD: 'gw_sad',
    SETTINGS: 'gw_settings',
    BOLT: 'gw_bolt',
    SPARKLE: 'gw_sparkle',
    LOCK: 'gw_lock',
};

// Discord Developer Portal'dan yüklenen canlı emoji önbelleği (name -> "<:name:id>")
const livePortalEmojis = new Map<string, string>();
const liveEmojiIds = new Map<string, string>();

function normalizeKey(name: string): string {
    return String(name || '')
        .trim()
        .toUpperCase()
        .replace(/^(GW_|NC_)/, '');
}

/**
 * Discord Developer Portal'dan tüm Application Emojis kayıtlarını çeker.
 */
async function loadApplicationEmojis(client?: any): Promise<number> {
    try {
        if (client?.application?.emojis?.fetch) {
            const fetched = await client.application.emojis.fetch();
            livePortalEmojis.clear();
            liveEmojiIds.clear();
            fetched.forEach((emoji: any) => {
                const formatted = emoji.animated
                    ? `<a:${emoji.name}:${emoji.id}>`
                    : `<:${emoji.name}:${emoji.id}>`;
                livePortalEmojis.set(emoji.name.toLowerCase(), formatted);
                liveEmojiIds.set(emoji.name.toLowerCase(), emoji.id);
            });
            const ts = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        console.log(`  [${ts}] 🎨 EMOJİ     │ Developer Portal'dan ${livePortalEmojis.size} özel emoji yüklendi.`);
            return livePortalEmojis.size;
        }

        const token = process.env.DISCORD_TOKEN;
        const appId = process.env.DISCORD_APPLICATION_ID || process.env.DISCORD_CLIENT_ID;
        if (!token || !appId) {
            console.warn('⚠️ DISCORD_TOKEN veya DISCORD_APPLICATION_ID eksik, Unicode fallback kullanılacak.');
            return 0;
        }

        const res = await fetch(`https://discord.com/api/v10/applications/${appId}/emojis`, {
            headers: { Authorization: `Bot ${token}` },
        });
        if (!res.ok) {
            console.warn(`⚠️ Application emojileri alınamadı (${res.status}), Unicode fallback kullanılacak.`);
            return 0;
        }

        const data: any = await res.json();
        livePortalEmojis.clear();
        liveEmojiIds.clear();
        for (const item of data.items || []) {
            const formatted = item.animated
                ? `<a:${item.name}:${item.id}>`
                : `<:${item.name}:${item.id}>`;
            livePortalEmojis.set(String(item.name).toLowerCase(), formatted);
            liveEmojiIds.set(String(item.name).toLowerCase(), String(item.id));
        }
        const ts = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        console.log(`  [${ts}] 🎨 EMOJİ     │ Developer Portal'dan ${livePortalEmojis.size} özel emoji yüklendi.`);
        return livePortalEmojis.size;
    } catch (error: any) {
        console.warn('⚠️ Özel emojiler yüklenirken hata:', error?.message || error);
        return 0;
    }
}

/**
 * Tekil emoji veya tüm emoji nesnesini döndürür.
 * Kullanım:
 *   getEmojis('PARTY')      -> "<:gw_party:1234567890>"
 *   getEmojis('gw_success') -> "<:gw_success:1234567890>"
 *   getEmojis()             -> { PARTY, SUCCESS, ... }
 */
function getEmojis(): Record<string, string>;
function getEmojis(name: string, fallback?: string): string;
function getEmojis(name?: string, fallback?: string): any {
    if (!name) {
        const snapshot: Record<string, string> = {};
        for (const key of Object.keys(FALLBACKS)) {
            snapshot[key] = getEmojis(key);
        }
        return snapshot;
    }

    const rawLower = String(name).trim().toLowerCase();
    if (livePortalEmojis.has(rawLower)) {
        return livePortalEmojis.get(rawLower)!;
    }

    const key = normalizeKey(name);
    const portalName = PORTAL_NAMES[key];
    if (portalName && livePortalEmojis.has(portalName)) {
        return livePortalEmojis.get(portalName)!;
    }

    return fallback ?? FALLBACKS[key] ?? '';
}

const getEmoji = getEmojis;

// Canlı getter'larla EMOJIS nesnesi — emojiler yüklendikten sonra tüm property'ler otomatik güncellenir
const emojiProps: any = {};
for (const key of Object.keys(FALLBACKS)) {
    Object.defineProperty(emojiProps, key, {
        enumerable: true,
        get: () => getEmojis(key),
    });
    Object.defineProperty(emojiProps, `${key}_ID`, {
        enumerable: true,
        get: () => liveEmojiIds.get(PORTAL_NAMES[key]) || '',
    });
}

emojiProps.getEmojis = getEmojis;
emojiProps.getEmoji = getEmoji;
emojiProps.loadApplicationEmojis = loadApplicationEmojis;

export = emojiProps as Record<string, any> & {
    getEmojis: typeof getEmojis;
    getEmoji: typeof getEmoji;
    loadApplicationEmojis: typeof loadApplicationEmojis;
};
