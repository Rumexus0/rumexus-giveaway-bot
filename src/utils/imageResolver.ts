/**
 * Evrensel Görsel URL Çözümleyici
 * Doğrudan görsel linklerini (png, jpg, jpeg, gif, webp, avif, bmp, svg, vb.),
 * Discord CDN/media linklerini, Imgur/Giphy/Tenor sayfa linklerini ve
 * herhangi bir web sayfasının og:image / twitter:image meta görselini çözer.
 */

const IMAGE_EXT_REGEX = /\.(png|jpe?g|gif|webp|bmp|avif|tiff?|ico)(\?.*|#.*)?$/i;
const REQUEST_TIMEOUT_MS = 5000;
const MAX_HTML_BYTES = 150_000;
const USER_AGENT =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

function normalizeUrl(raw?: string | null): string | null {
    if (!raw) return null;
    let trimmed = String(raw).trim();
    if (!trimmed) return null;

    if (!/^https?:\/\//i.test(trimmed)) {
        if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/.*)?$/i.test(trimmed)) {
            trimmed = `https://${trimmed}`;
        } else {
            return null;
        }
    }

    try {
        const parsed = new URL(trimmed);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
            return null;
        }
        return parsed.toString();
    } catch {
        return null;
    }
}

function isBlockedHost(hostname: string): boolean {
    const h = hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (h === 'localhost' || h === '::1' || h === '0.0.0.0' || h.endsWith('.local')) return true;
    const ipv4 = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (ipv4) {
        const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
        if (a === 127 || a === 10 || a === 0) return true;
        if (a === 169 && b === 254) return true;
        if (a === 192 && b === 168) return true;
        if (a === 172 && b >= 16 && b <= 31) return true;
    }
    return false;
}

function isValidHttpUrl(url?: string | null): boolean {
    if (!url) return false;
    try {
        const parsed = new URL(url);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
        return !isBlockedHost(parsed.hostname);
    } catch {
        return false;
    }
}

function decodeHtmlEntities(str: string): string {
    return str
        .replace(/&amp;/gi, '&')
        .replace(/&quot;/gi, '"')
        .replace(/&#39;|&apos;/gi, "'")
        .replace(/&lt;/gi, '<')
        .replace(/&gt;/gi, '>');
}

function extractMetaImage(html: string, baseUrl: string): string | null {
    const patterns = [
        /<meta[^>]+property=["']og:image:secure_url["'][^>]+content=["']([^"']+)["']/i,
        /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image:secure_url["']/i,
        /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i,
        /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i,
        /<meta[^>]+name=["']twitter:image:src["'][^>]+content=["']([^"']+)["']/i,
        /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']twitter:image:src["']/i,
        /<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i,
        /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']twitter:image["']/i,
        /<link[^>]+rel=["']image_src["'][^>]+href=["']([^"']+)["']/i,
        /<link[^>]+href=["']([^"']+)["'][^>]+rel=["']image_src["']/i,
    ];

    for (const regex of patterns) {
        const match = html.match(regex);
        if (match?.[1]) {
            const candidate = decodeHtmlEntities(match[1].trim());
            try {
                const resolved = new URL(candidate, baseUrl).toString();
                if (isValidHttpUrl(resolved)) return resolved;
            } catch {
                continue;
            }
        }
    }

    return null;
}

async function fetchWithTimeout(url: string, method: 'HEAD' | 'GET'): Promise<Response> {
    if (!isValidHttpUrl(url)) {
        throw new Error('Blocked URL');
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
        return await fetch(url, {
            method,
            redirect: 'follow',
            signal: controller.signal,
            headers: {
                'User-Agent': USER_AGENT,
                Accept: 'image/*,text/html;q=0.9,*/*;q=0.8',
            },
        });
    } finally {
        clearTimeout(timer);
    }
}

/**
 * Herhangi bir görsel veya web sitesi URL'sini Discord embedlerinde
 * güvenle gösterilebilecek doğrudan bir görsel URL'sine çözümler.
 */
async function resolveImageUrl(rawUrl?: string | null): Promise<string | null> {
    const normalized = normalizeUrl(rawUrl);
    if (!normalized || !isValidHttpUrl(normalized)) return null;

    // 1) Önceden bilinen doğrudan görsel uzantılı URL'ler (hızlı yol)
    if (IMAGE_EXT_REGEX.test(normalized)) {
        return normalized;
    }

    // 2) Discord CDN / proxy linkleri doğrudan geçerlidir
    try {
        const host = new URL(normalized).hostname.toLowerCase();
        if (
            host === 'cdn.discordapp.com' ||
            host === 'media.discordapp.net' ||
            host === 'images-ext-1.discordapp.net' ||
            host === 'images-ext-2.discordapp.net' ||
            host === 'i.imgur.com'
        ) {
            return normalized;
        }
    } catch {
        return null;
    }

    // 3) HEAD ile içerik türünü kontrol et
    try {
        let res = await fetchWithTimeout(normalized, 'HEAD');
        const headType = (res.headers.get('content-type') || '').toLowerCase();

        if (res.ok && headType.startsWith('image/')) {
            return res.url || normalized;
        }

        // HEAD desteklenmiyorsa veya HTML ise GET ile dene
        if (!res.ok || headType.includes('text/html') || !headType) {
            res = await fetchWithTimeout(normalized, 'GET');
            const getType = (res.headers.get('content-type') || '').toLowerCase();

            if (res.ok && getType.startsWith('image/')) {
                return res.url || normalized;
            }

            if (res.ok && getType.includes('text/html')) {
                const text = await res.text();
                const snippet = text.slice(0, MAX_HTML_BYTES);
                const metaImg = extractMetaImage(snippet, res.url || normalized);
                if (metaImg) return metaImg;
            }
        }
    } catch {
        // Ağ/timeout hatasında doğrudan Imgur tekil sayfa dönüşümünü dene
    }

    // 4) Imgur tekil sayfa fallback (örn: https://imgur.com/abc1234)
    try {
        const parsed = new URL(normalized);
        if (/(^|\.)imgur\.com$/i.test(parsed.hostname) && parsed.hostname !== 'i.imgur.com') {
            const singleMatch = parsed.pathname.match(/^\/([a-zA-Z0-9]{5,10})$/);
            if (singleMatch?.[1]) {
                return `https://i.imgur.com/${singleMatch[1]}.png`;
            }
        }
    } catch {
        // yoksay
    }

    // 5) Hiçbir şey çıkarılamadıysa Discord proxy'sinin denemesi için orijinal geçerli HTTP(S) URL'yi döndür
    return normalized;
}

export { resolveImageUrl, isValidHttpUrl, normalizeUrl };
