const UA =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"

const httpFetch = globalThis.fetch
const PKG_IN_URL_RE = /[?&]id=([A-Za-z0-9_]+(?:\.[A-Za-z0-9_]+)+)/i
const BARE_PKG_RE = /^[A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z0-9_]+)+$/
const APTOIDE_API = "https://ws75.aptoide.com/api/7/apps/search"

/**
 * Ambil package id dari link Play Store / nama package.
 * @param {string} raw
 * @returns {string}
 */
export function extractPackage(raw) {
    const str = String(raw || "").trim()
    if (!str) return ""
    const fromUrl = str.match(PKG_IN_URL_RE)
    if (fromUrl) return fromUrl[1]
    if (BARE_PKG_RE.test(str)) return str
    return ""
}

function decodeEntities(str) {
    return String(str || "")
        .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
        .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCharCode(parseInt(code, 16)))
        .replace(/&quot;/g, '"')
        .replace(/&#39;|&apos;/g, "'")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&amp;/g, "&")
}

function stripTags(str) {
    return decodeEntities(String(str || "").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, " "))
        .replace(/[ \t]+/g, " ")
        .replace(/\n{3,}/g, "\n\n")
        .trim()
}

function firstMatch(html, re) {
    const m = html.match(re)
    return m ? decodeEntities(m[1]).trim() : ""
}

/**
 * Scrape halaman Play Store untuk info aplikasi.
 * @param {string} raw link Play Store atau package id
 */
export async function fetchPlayApp(raw) {
    const pkg = extractPackage(raw)
    if (!pkg) throw new Error("link Play Store tidak valid")

    const url = `https://play.google.com/store/apps/details?id=${encodeURIComponent(pkg)}&hl=en&gl=US`
    const res = await httpFetch(url, {
        headers: {
            "User-Agent": UA,
            "Accept": "text/html,application/xhtml+xml",
            "Accept-Language": "en-US,en;q=0.9",
        },
        redirect: "follow",
        signal: AbortSignal.timeout(30_000),
    })

    if (res.status === 404) throw new Error("aplikasi tidak ditemukan di Play Store")
    if (!res.ok) throw new Error(`Play Store membalas HTTP ${res.status}`)

    const html = await res.text()
    const title = firstMatch(html, /itemprop="name">([^<]+)</)
    if (!title) throw new Error("aplikasi tidak ditemukan di Play Store")

    const developer = firstMatch(html, /store\/apps\/developer\?id=[^"]+"><span>([^<]+)<\/span>/)
    const rating = firstMatch(html, /aria-label="Rated ([0-9.]+) stars out of five stars"/)
    const reviews = firstMatch(html, /class="g1rdde">([^<]+) reviews<\/div>/)
    const installs = firstMatch(html, /<div class="ClM7O">([^<]*)<\/div><div class="g1rdde">Downloads/)
    const updated = firstMatch(html, /Updated on<\/div><div class="xg1aie">([^<]+)</)
    const category = firstMatch(html, /itemprop="genre"[\s\S]{0,400}?aria-hidden="true">([^<]+)<\/span>/)
    const shortDescription = firstMatch(html, /class="za5NB">([^<]+)</)
    const icon = firstMatch(html, /property="og:image" content="([^"]+)"/)
    const description = stripTags(
        (html.match(/data-g-id="description"[^>]*>([\s\S]*?)<\/div>/) || [])[1] || shortDescription
    )

    return {
        package: pkg,
        title,
        developer,
        rating: Number(rating) || 0,
        reviews,
        installs,
        updated,
        category,
        shortDescription: stripTags(shortDescription),
        description,
        icon,
        url,
    }
}

/**
 * Cari APK terbaru di mirror Aptoide.
 * @param {string} pkg
 */
export async function fetchApkInfo(pkg) {
    const res = await httpFetch(`${APTOIDE_API}?query=${encodeURIComponent(pkg)}&limit=20`, {
        headers: { "User-Agent": UA, "Accept": "application/json" },
        signal: AbortSignal.timeout(30_000),
    })
    if (!res.ok) throw new Error(`mirror APK membalas HTTP ${res.status}`)

    const data = await res.json().catch(() => null)
    const list = Array.isArray(data?.datalist?.list) ? data.datalist.list : []
    const candidates = list.filter((app) => app?.package === pkg && app?.file?.path)
    if (!candidates.length) return null

    candidates.sort((a, b) => (Number(b.file.vercode) || 0) - (Number(a.file.vercode) || 0))
    const app = candidates[0]

    return {
        version: String(app.file.vername || "").trim(),
        vercode: Number(app.file.vercode) || 0,
        size: Number(app.file.filesize || app.size) || 0,
        md5: app.file.md5sum || "",
        url: app.file.path,
        store: app.store?.name || "Aptoide",
    }
}

/**
 * Unduh APK dengan beberapa request Range paralel agar lebih cepat.
 * Fallback ke unduhan biasa kalau server tidak mendukung Range.
 * @param {string} apkUrl
 * @param {number} totalBytes ukuran file dari mirror
 * @param {number} [maxBytes]
 * @param {number} [concurrency]
 */
export async function downloadApkParallel(apkUrl, totalBytes, maxBytes = 150 * 1024 * 1024, concurrency = 4) {
    const total = Number(totalBytes) || 0
    if (total <= 0 || total > maxBytes) return downloadApkBytes(apkUrl, maxBytes)

    const parts = Math.min(Math.max(concurrency, 2), 8)
    const chunkSize = Math.ceil(total / parts)
    const ranges = []
    for (let start = 0; start < total; start += chunkSize) {
        ranges.push({ start, end: Math.min(start + chunkSize - 1, total - 1) })
    }

    try {
        const chunks = await Promise.all(
            ranges.map(async ({ start, end }) => {
                const res = await httpFetch(apkUrl, {
                    headers: { "User-Agent": UA, "Accept": "*/*", Range: `bytes=${start}-${end}` },
                    redirect: "follow",
                    signal: AbortSignal.timeout(120_000),
                })
                if (!res.ok) throw new Error(`HTTP ${res.status}`)
                if (res.status !== 206) throw new Error("server tidak mendukung Range")
                const buf = Buffer.from(await res.arrayBuffer())
                if (buf.length !== end - start + 1) throw new Error("ukuran chunk tidak sesuai")
                return buf
            })
        )
        const buf = Buffer.concat(chunks, total)
        if (buf.length !== total) throw new Error("ukuran APK tidak sesuai")
        if (buf[0] !== 0x50 || buf[1] !== 0x4b) throw new Error("file yang diunduh bukan APK")
        return buf
    } catch {
        return downloadApkBytes(apkUrl, maxBytes)
    }
}

/**
 * Unduh isi APK ke Buffer.
 * @param {string} apkUrl
 * @param {number} [maxBytes]
 */
export async function downloadApkBytes(apkUrl, maxBytes = 150 * 1024 * 1024) {
    const res = await httpFetch(apkUrl, {
        headers: { "User-Agent": UA, "Accept": "*/*" },
        redirect: "follow",
        signal: AbortSignal.timeout(180_000),
    })
    if (!res.ok) throw new Error(`unduhan APK gagal: HTTP ${res.status}`)

    const length = Number(res.headers.get("content-length")) || 0
    if (length > maxBytes) throw new Error(`ukuran APK melebihi batas (${formatBytes(length)})`)

    const buf = Buffer.from(await res.arrayBuffer())
    if (buf.length > maxBytes) throw new Error(`ukuran APK melebihi batas (${formatBytes(buf.length)})`)
    if (buf.length < 4 || buf[0] !== 0x50 || buf[1] !== 0x4b) throw new Error("file yang diunduh bukan APK")
    return buf
}

export function formatBytes(bytes) {
    const n = Number(bytes) || 0
    if (n <= 0) return "-"
    const units = ["B", "KB", "MB", "GB"]
    let value = n
    let i = 0
    while (value >= 1024 && i < units.length - 1) {
        value /= 1024
        i++
    }
    return `${value.toFixed(i >= 2 ? 2 : 0)} ${units[i]}`
}
