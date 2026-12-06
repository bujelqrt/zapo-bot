const mobileUA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"
const browserUA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36"
const httpFetch = globalThis.fetch

const idRe = /\/(?:video|v|photo)\/(\d{15,22})/i
const bareIdRe = /^\d{15,22}$/
const frontityRe = /<script id="__FRONTITY_CONNECT_STATE__" type="application\/json">(.*?)<\/script>/s
const apiDataRe = /<script id="api-data" type="application\/json">(.*?)<\/script>/s

function extractId(raw) {
    raw = String(raw || "").trim()
    if (!raw) return ""
    const m = raw.match(idRe)
    if (m) return m[1]
    if (bareIdRe.test(raw)) return raw
    return ""
}

async function resolve(raw) {
    raw = String(raw || "").trim()
    if (!raw) throw new Error("link TikTok tidak valid")
    const found = extractId(raw)
    if (found) return { id: found, pageURL: raw }
    if (!raw.includes("://")) raw = "https://" + raw
    const res = await httpFetch(raw, {
        headers: { "User-Agent": browserUA, "Referer": "https://www.tiktok.com/" },
        redirect: "follow",
    })
    await res.text().catch(() => {})
    const pageURL = res.url || raw
    const fid = extractId(pageURL)
    if (fid) return { id: fid, pageURL }
    throw new Error("link TikTok tidak valid")
}

function firstURL(list) {
    for (const v of list || []) if (v && String(v).trim()) return v
    return ""
}

function firstNonEmpty(...vals) {
    for (const v of vals) if (v && String(v).trim()) return v
    return ""
}

function formatDuration(seconds) {
    seconds = Number(seconds) || 0
    if (seconds <= 0) return "00:00"
    const h = Math.floor(seconds / 3600)
    const m = Math.floor((seconds % 3600) / 60)
    const s = seconds % 60
    if (h > 0) return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
}

function formatUploadDate(unix) {
    if (!unix) return ""
    return new Date(unix * 1000).toISOString().replace("T", " ").slice(0, 19) + " UTC"
}

function determineResolution(ratio, width, height) {
    const lower = String(ratio || "").toLowerCase()
    if (ratio && (lower.includes("p") || lower.includes("k"))) return ratio
    let min = width
    if (height < min) min = height
    if (min <= 0) return ""
    if (min >= 1080) return "1080p"
    if (min >= 720) return "720p"
    if (min >= 480) return "480p"
    if (min >= 360) return "360p"
    return `${width}x${height}`
}

function buildTitle(desc, author) {
    const line = String(desc || "").split("\n")[0].trim()
    if (line) return line
    if (author) return `Video by @${author}`
    return "TikTok Post"
}

function pickBestBitrate(bitrateInfo) {
    let best = null
    for (const br of bitrateInfo || []) {
        const pa = br?.PlayAddr || br?.playAddr || {}
        const url = firstURL(pa.UrlList || pa.urlList)
        if (!url) continue
        const width = Number(pa.Width || pa.width) || 0
        const height = Number(pa.Height || pa.height) || 0
        const shortSide = width > 0 && height > 0 ? Math.min(width, height) : Math.max(width, height)
        const bitrate = Number(br?.Bitrate || br?.bitrate) || 0
        const size = Number(pa.DataSize || pa.dataSize) || 0
        const isH264 = /h264|avc/i.test(String(br?.CodecType || br?.codecType || ""))
        if (
            !best ||
            shortSide > best.shortSide ||
            (shortSide === best.shortSide && isH264 !== best.isH264 && isH264) ||
            (shortSide === best.shortSide && isH264 === best.isH264 && bitrate > best.bitrate)
        ) {
            best = { url, width, height, shortSide, bitrate, size, isH264 }
        }
    }
    return best
}

function toMetadataApi(item) {
    const photos = []
    for (const img of item.imagePost?.images || []) {
        const u = firstNonEmpty(
            firstURL(img.imageURL?.urlList),
            firstURL(img.urlList),
            firstURL(img.displayImage?.urlList)
        )
        if (u) photos.push(u)
    }
    const v = item.video || {}
    const bestBr = pickBestBitrate(v.bitrateInfo)
    const baseWidth = Number(v.width) || 0
    const baseHeight = Number(v.height) || 0
    const baseShort = baseWidth > 0 && baseHeight > 0 ? Math.min(baseWidth, baseHeight) : 0
    const useBestBr = Boolean(bestBr && (bestBr.shortSide >= baseShort || !firstNonEmpty(v.playAddr, v.downloadAddr)))
    const videoURL = useBestBr ? bestBr.url : firstNonEmpty(v.playAddr, v.downloadAddr)
    const width = (useBestBr && bestBr.width) || baseWidth
    const height = (useBestBr && bestBr.height) || baseHeight
    const size = useBestBr ? bestBr.size : 0
    const author = item.author?.uniqueId || ""
    const audioURL = typeof item.music?.playUrl === "string"
        ? item.music.playUrl.trim()
        : firstNonEmpty(firstURL(item.music?.playUrl?.UrlList), firstURL(item.music?.playUrl?.urlList))
    const hashtags = []
    for (const tag of item.challenges || []) {
        if (tag?.title) hashtags.push(tag.title)
    }
    for (const extra of item.textExtra || []) {
        if (extra?.hashtagName) hashtags.push(extra.hashtagName)
    }
    return {
        id: item.id || "",
        author,
        nickname: item.author?.nickname || "",
        avatar: firstNonEmpty(
            item.author?.avatarThumb,
            item.author?.avatarMedium,
            item.author?.avatarLarger
        ),
        hashtags,
        title: buildTitle(item.desc || "", author),
        description: item.desc || "",
        created_at: Number(item.createTime)
            ? new Date(Number(item.createTime) * 1000).toISOString()
            : "",
        duration: Number(v.duration) || 0,
        formatted_duration: formatDuration(Number(v.duration) || 0),
        resolution: determineResolution("", width, height),
        width,
        height,
        size,
        thumbnail: firstNonEmpty(v.cover, v.originCover, v.dynamicCover),
        upload_date: formatUploadDate(Number(item.createTime) || 0),
        views: Number(item.stats?.playCount) || 0,
        likes: Number(item.stats?.diggCount) || 0,
        comments: Number(item.stats?.commentCount) || 0,
        shares: Number(item.stats?.shareCount) || 0,
        video_url: photos.length ? "" : videoURL,
        audio_url: audioURL,
        music: audioURL ? { title: item.music?.title || "", author: item.music?.author || "", url: audioURL } : null,
        photos,
    }
}

function toMetadataEmbed(d) {
    const photos = []
    if (d.imagePostInfo && Array.isArray(d.imagePostInfo.displayImages)) {
        for (const img of d.imagePostInfo.displayImages) {
            const u = firstURL(img.urlList)
            if (u) photos.push(u)
        }
    }
    const author = d.authorInfos?.uniqueId || ""
    const duration = d.itemInfos?.video?.videoMeta?.duration || 0
    const width = d.itemInfos?.video?.videoMeta?.width || 0
    const height = d.itemInfos?.video?.videoMeta?.height || 0
    const audioURL = firstNonEmpty(firstURL(d.musicInfos?.playUrl))
    let thumbnail = firstNonEmpty(firstURL(d.itemInfos?.coversOrigin), firstURL(d.itemInfos?.covers))
    if (!thumbnail && photos.length) thumbnail = photos[0]
    return {
        id: d.itemInfos?.id || "",
        author,
        nickname: d.authorInfos?.nickName || "",
        avatar: "",
        hashtags: [],
        title: buildTitle(d.itemInfos?.text || "", author),
        description: d.itemInfos?.text || "",
        created_at: Number(d.itemInfos?.createTime)
            ? new Date(Number(d.itemInfos.createTime) * 1000).toISOString()
            : "",
        duration,
        formatted_duration: formatDuration(duration),
        resolution: determineResolution("", width, height),
        width,
        height,
        size: 0,
        thumbnail,
        upload_date: formatUploadDate(Number(d.itemInfos?.createTime) || 0),
        views: Number(d.itemInfos?.playCount) || 0,
        likes: Number(d.itemInfos?.diggCount) || 0,
        comments: Number(d.itemInfos?.commentCount) || 0,
        shares: Number(d.itemInfos?.shareCount) || 0,
        video_url: photos.length ? "" : firstURL(d.itemInfos?.video?.urls),
        audio_url: audioURL,
        music: audioURL ? { title: d.musicInfos?.musicName || "", author: d.musicInfos?.authorName || "", url: audioURL } : null,
        photos,
    }
}

async function fetchDirect(pageURL, id) {
    const canonicalURL = pageURL.replace(/[?#].*$/, "")
    const res = await httpFetch(canonicalURL, {
        headers: {
            "User-Agent": mobileUA,
            "Accept": "text/html,application/xhtml+xml",
            "Accept-Language": "en-US,en;q=0.9",
            "Referer": "https://www.tiktok.com/",
        },
    })
    if (res.status === 404 || res.status === 410) throw new Error("post TikTok tidak tersedia")
    if (!res.ok) throw new Error(`halaman TikTok membalas HTTP ${res.status}`)
    const body = await res.text()
    const m = body.match(apiDataRe)
    if (!m) throw new Error("halaman TikTok tidak memuat data post")
    let state
    try {
        state = JSON.parse(m[1])
    } catch {
        throw new Error("gagal membaca data halaman TikTok")
    }
    const item = state?.videoDetail?.itemInfo?.itemStruct
    if (!item) throw new Error("post TikTok tidak tersedia")
    if (item.id && String(item.id) !== String(id)) throw new Error("halaman TikTok mengembalikan post lain")
    const md = toMetadataApi(item)
    if (!md.video_url && md.photos.length === 0) throw new Error("post TikTok tidak memuat media")
    md.cookie = (res.headers.getSetCookie ? res.headers.getSetCookie() : [])
        .map((value) => value.split(";")[0])
        .join("; ")
    return md
}

async function fetchEmbed(id) {
    const res = await httpFetch(`https://www.tiktok.com/embed/${id}`, {
        headers: {
            "User-Agent": browserUA,
            "Accept": "text/html,application/xhtml+xml",
            "Referer": "https://www.tiktok.com/",
        },
    })
    if (res.status === 404 || res.status === 400) throw new Error("post TikTok tidak tersedia")
    if (!res.ok) throw new Error(`halaman embed membalas HTTP ${res.status}`)
    const body = await res.text()
    const m = body.match(frontityRe)
    if (!m) throw new Error("halaman embed tidak memuat data post")
    let state
    try {
        state = JSON.parse(m[1])
    } catch {
        throw new Error("gagal membaca state halaman embed")
    }
    let videoData = null
    const src = state?.source?.data || {}
    for (const key of Object.keys(src)) {
        if (!key.startsWith("/embed/")) continue
        const route = src[key]
        if (route && route.videoData) {
            videoData = route.videoData
            break
        }
        if (route && route.isError) throw new Error("post TikTok tidak tersedia")
    }
    if (!videoData) throw new Error("data post tidak ditemukan pada halaman embed")
    const md = toMetadataEmbed(videoData)
    if (md.id && md.id !== id) throw new Error(`halaman embed mengembalikan post lain (${md.id})`)
    md.cookie = (res.headers.getSetCookie ? res.headers.getSetCookie() : [])
        .map((value) => value.split(";")[0])
        .join("; ")
    return md
}

export async function fetchTikTokComments(id, cookie = "", count = 5) {
    if (!id) return []
    try {
        const headers = {
            "User-Agent": browserUA,
            "Accept": "application/json",
            "Referer": "https://www.tiktok.com/",
        }
        if (cookie) headers.Cookie = cookie
        const res = await httpFetch(
            `https://www.tiktok.com/api/comment/list/?aid=1988&aweme_id=${encodeURIComponent(id)}&count=${count * 2}&cursor=0`,
            { headers, signal: AbortSignal.timeout(5000) }
        )
        if (!res.ok) return []
        const data = await res.json()
        const list = Array.isArray(data?.comments) ? data.comments : []
        return list
            .map((c) => ({
                user: c?.user?.unique_id || c?.user?.nickname || "unknown",
                text: String(c?.text || "").trim(),
                likes: Number(c?.digg_count) || 0,
            }))
            .filter((c) => c.text)
            .slice(0, count)
    } catch {
        return []
    }
}

export async function fetchTikTok(raw) {
    const { id, pageURL } = await resolve(raw)
    let md
    try {
        md = await fetchDirect(pageURL, id)
    } catch (directErr) {
        try {
            md = await fetchEmbed(id)
        } catch {
            throw directErr
        }
    }
    md.preview_comments = await fetchTikTokComments(md.id || id, md.cookie, 5)
    return md
}

const profilePageRe = /<script[^>]*id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>(.*?)<\/script>/s
const handleRe = /@([A-Za-z0-9._]{1,24})/

// TikTok menyimpan sebagian counter sebagai int32, jadi bisa negatif saat overflow
const fixCount = (value) => {
    const n = Number(value) || 0
    return n < 0 ? n + 4_294_967_296 : n
}

function extractUsername(raw) {
    raw = String(raw || "").trim()
    if (!raw) return ""
    const handle = raw.match(handleRe)
    if (handle) return handle[1]
    const clean = raw.replace(/^https?:\/\//i, "").replace(/^(www\.|m\.)/i, "").replace(/[?#].*$/, "")
    const segs = clean.split("/").filter(Boolean)
    const last = segs[segs.length - 1] || ""
    if (segs[0]?.includes("tiktok.com") && segs.length > 1) return ""
    return /^[A-Za-z0-9._]{1,24}$/.test(last) ? last.replace(/^@/, "") : ""
}

/**
 * Ambil profil TikTok dari username atau link profil.
 * @param {string} raw
 */
export async function fetchTikTokProfile(raw) {
    raw = String(raw || "").trim()
    if (!raw) throw new Error("username TikTok kosong")

    if (!raw.includes("://")) {
        // link pendek tanpa @ (vt.tiktok.com/xxx) perlu di-resolve dulu
        if (!raw.includes("@") && /tiktok\.com\//i.test(raw)) raw = "https://" + raw.replace(/^https?:\/\//i, "")
    }

    let username = extractUsername(raw)
    if (!username) {
        if (!raw.includes("://")) raw = "https://" + raw
        const res = await httpFetch(raw, {
            headers: { "User-Agent": browserUA, "Referer": "https://www.tiktok.com/" },
            redirect: "follow",
        })
        await res.text().catch(() => {})
        username = extractUsername(res.url || "")
    }
    if (!username) throw new Error("username/link TikTok tidak valid")

    let lastError = null
    for (const ua of [mobileUA, browserUA, mobileUA]) {
        try {
            const res = await httpFetch(`https://www.tiktok.com/@${encodeURIComponent(username)}`, {
                headers: {
                    "User-Agent": ua,
                    "Accept": "text/html,application/xhtml+xml",
                    "Accept-Language": "en-US,en;q=0.9",
                    "Referer": "https://www.tiktok.com/",
                },
                signal: AbortSignal.timeout(20_000),
            })
            if (res.status === 404) throw new Error(`akun @${username} tidak ditemukan`)
            if (!res.ok) throw new Error(`halaman TikTok membalas HTTP ${res.status}`)
            const body = await res.text()
            const m = body.match(profilePageRe)
            if (!m) throw new Error("halaman TikTok tidak memuat data profil")
            const state = JSON.parse(m[1])
            const detail = state?.__DEFAULT_SCOPE__?.["webapp.user-detail"]
            if (!detail) throw new Error("data profil tidak ditemukan")
            const user = detail.userInfo?.user
            if (!user) throw new Error(`akun @${username} tidak ditemukan`)
            const stats = detail.userInfo?.stats || {}
            return {
                id: String(user.id || ""),
                username: user.uniqueId || username,
                nickname: user.nickname || "",
                bio: String(user.signature || "").trim(),
                verified: Boolean(user.verified),
                private: Boolean(user.privateAccount),
                organization: Boolean(Number(user.isOrganization)),
                seller: Boolean(user.ttSeller),
                avatar: firstNonEmpty(user.avatarMedium, user.avatarLarger, user.avatarThumb),
                followers: fixCount(stats.followerCount),
                following: fixCount(stats.followingCount),
                likes: fixCount(stats.heartCount ?? stats.heart),
                videos: fixCount(stats.videoCount),
                digg: fixCount(stats.diggCount),
                friends: fixCount(stats.friendCount),
                bioLink: String(user.bioLink?.link || "").trim(),
                category: String(user.commerceUserInfo?.category || "").trim(),
                language: String(user.language || "").trim(),
                secUid: String(user.secUid || ""),
                commentSetting: Number(user.commentSetting) || 0,
                duetSetting: Number(user.duetSetting) || 0,
                stitchSetting: Number(user.stitchSetting) || 0,
                downloadSetting: Number(user.downloadSetting) || 0,
                created_at: Number(user.createTime)
                    ? new Date(Number(user.createTime) * 1000).toISOString()
                    : "",
                nickname_updated_at: Number(user.nickNameModifyTime)
                    ? new Date(Number(user.nickNameModifyTime) * 1000).toISOString()
                    : "",
                username_updated_at: Number(user.uniqueIdModifyTime)
                    ? new Date(Number(user.uniqueIdModifyTime) * 1000).toISOString()
                    : "",
                url: `https://www.tiktok.com/@${user.uniqueId || username}`,
            }
        } catch (error) {
            lastError = error
        }
    }
    throw lastError || new Error("gagal mengambil profil TikTok")
}

export async function downloadTikTokBytes(mediaUrl, options = {}) {
    mediaUrl = String(mediaUrl || "").trim()
    if (!mediaUrl) throw new Error("URL media kosong")
    const maxBytes = typeof options === "number" ? options : Number(options?.maxBytes) || 0
    const cookie = typeof options === "object" && options?.cookie ? String(options.cookie) : ""
    const headers = {
        "User-Agent": browserUA,
        "Accept": "*/*",
        "Referer": "https://www.tiktok.com/",
    }
    if (cookie) headers.Cookie = cookie
    const res = await httpFetch(mediaUrl, { headers })
    if (!res.ok && res.status !== 206) throw new Error(`unduhan media gagal: HTTP ${res.status}`)
    const contentLength = Number(res.headers.get("content-length")) || 0
    if (maxBytes > 0 && contentLength > maxBytes) throw new Error("ukuran media melebihi batas")
    const buf = Buffer.from(await res.arrayBuffer())
    if (maxBytes > 0 && buf.length > maxBytes) throw new Error("ukuran media melebihi batas")
    return buf
}

export { fetchTikTok as fetch, fetchTikTokProfile as fetchProfile, downloadTikTokBytes as downloadBytes }
