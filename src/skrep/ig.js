import fs from "node:fs/promises"
import path from "node:path"
import os from "node:os"
import { spawn } from "node:child_process"

const googlebotUA = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)"
const httpFetch = globalThis.fetch

const codeRe = /\/(?:p|reel|reels|tv)\/([A-Za-z0-9_-]{5,20})/i
const bareCodeRe = /^[A-Za-z0-9_-]{9,20}$/
const stateRe = /<script type="application\/json"[^>]*data-sjs[^>]*>(.*?)<\/script>/gs

function extractCode(raw) {
    raw = String(raw || "").trim()
    if (!raw) return ""
    const m = raw.match(codeRe)
    if (m) return m[1]
    if (bareCodeRe.test(raw)) return raw
    return ""
}

async function resolve(raw) {
    raw = String(raw || "").trim()
    if (!raw) throw new Error("link Instagram tidak valid")
    const code = extractCode(raw)
    if (code) return code
    if (!raw.includes("://")) raw = "https://" + raw
    if (!raw.includes("instagram.com") && !raw.includes("instagr.am")) {
        throw new Error("link Instagram tidak valid")
    }
    const res = await httpFetch(raw, {
        headers: { "User-Agent": googlebotUA, "Referer": "https://www.instagram.com/" },
        redirect: "follow",
    })
    const body = await res.text().catch(() => "")
    const candidates = [res.url || raw, body]
    for (const cand of candidates) {
        const c = extractCode(cand)
        if (c) return c
    }
    const og = body.match(/property=["']og:url["']\s+content=["']([^"']+)["']/i)
        || body.match(/content=["']([^"']+)["']\s+property=["']og:url["']/i)
    if (og && og[1]) {
        const c = extractCode(og[1])
        if (c) return c
    }
    throw new Error("link Instagram tidak valid")
}

function isMedia(value, code) {
    if (!value || typeof value !== "object" || Array.isArray(value)) return false
    if (!("media_type" in value)) return false
    if (!code) return true
    return String(value.code || "") === code
}

function walkState(node, code, gated) {
    if (node && typeof node === "object") {
        if (Array.isArray(node)) {
            for (const child of node) {
                const r = walkState(child, code, gated)
                if (r) return r
            }
            return null
        }
        if (gated) {
            const inner = node.if_not_gated_logged_out
            if (inner && typeof inner === "object" && isMedia(inner, code)) return inner
        } else if (isMedia(node, code)) {
            return node
        }
        for (const k of Object.keys(node)) {
            const r = walkState(node[k], code, gated)
            if (r) return r
        }
    }
    return null
}

function findMedia(body, code) {
    let fallback = null
    const matches = [...body.matchAll(stateRe)]
    for (const m of matches) {
        const raw = m[1]
        if (!raw.includes("media_type")) continue
        let state
        try {
            state = JSON.parse(raw)
        } catch {
            continue
        }
        const found = walkState(state, code, true)
        if (found) return found
        if (!fallback) fallback = walkState(state, code, false)
    }
    return fallback
}

function bestVideo(versions) {
    let best = null
    let bestWidth = -1
    for (const v of versions || []) {
        if (!v || typeof v !== "object") continue
        const url = v.url
        if (!url) continue
        const w = Number(v.width) || 0
        if (!best || w > bestWidth) {
            best = v
            bestWidth = w
        }
    }
    return best
}

function bestImage(raw) {
    const versions = raw && raw.candidates
    if (!Array.isArray(versions)) return ""
    let best = ""
    let bestWidth = -1
    for (const c of versions) {
        if (!c || !c.url) continue
        const w = Number(c.width) || 0
        if (!best || w > bestWidth) {
            best = c.url
            bestWidth = w
        }
    }
    return best
}

function firstAudioURL(m) {
    const versions = m && m.audioOnly
    if (!Array.isArray(versions) || !versions.length) return ""
    const entry = versions[0]
    return entry && entry.url ? entry.url : ""
}

function buildItem(m) {
    if (Array.isArray(m.video_versions) && m.video_versions.length > 0) {
        const best = bestVideo(m.video_versions)
        if (!best) return null
        return {
            url: best.url,
            audio_url: firstAudioURL(m),
            video: true,
            width: Number(best.width) || 0,
            height: Number(best.height) || 0,
        }
    }
    const img = bestImage(m.image_versions2)
    if (img) {
        return {
            url: img,
            video: false,
            width: Number(m.original_width) || 0,
            height: Number(m.original_height) || 0,
        }
    }
    return null
}

function parseDashDuration(manifest) {
    if (typeof manifest !== "string" || !manifest) return 0
    const m = manifest.match(/mediaPresentationDuration="PT(?:(\d+)H)?(?:(\d+)M)?([\d.]+)S"/i)
    if (!m) return 0
    return (Number(m[1]) || 0) * 3600 + (Number(m[2]) || 0) * 60 + (Number(m[3]) || 0)
}

function extractDuration(m) {
    const direct = Number(m?.video_duration) || parseDashDuration(m?.video_dash_manifest)
    if (direct > 0) return direct
    if (Array.isArray(m?.carousel_media)) {
        for (const child of m.carousel_media) {
            const d = Number(child?.video_duration) || parseDashDuration(child?.video_dash_manifest)
            if (d > 0) return d
        }
    }
    return 0
}

function extractMusicTitle(m) {
    const pick = (node) =>
        node?.clips_metadata?.music_info?.music_asset_info?.title ||
        node?.clips_metadata?.original_sound_info?.original_audio_title ||
        node?.seo_original_audio?.title ||
        ""
    const direct = pick(m)
    if (direct) return direct
    if (Array.isArray(m?.carousel_media)) {
        for (const child of m.carousel_media) {
            const t = pick(child)
            if (t) return t
        }
    }
    return ""
}

function extractPreviewComments(m) {
    const rawList = Array.isArray(m?.preview_comments)
        ? m.preview_comments
        : Array.isArray(m?.comments)
            ? m.comments
            : []
    return rawList
        .slice(0, 5)
        .map((c) => ({
            user: c?.user?.username || c?.owner?.username || "unknown",
            text: String(c?.text || "").trim(),
            likes: Number(c?.comment_like_count ?? c?.like_count) || 0,
        }))
        .filter((c) => c.text)
}

function mediaToMetadata(m, code) {
    const user = m.user || {}
    const caption = m.caption || {}
    const rawViews = m.play_count ?? m.video_view_count
    const md = {
        code: m.code || code,
        author: user.username || "",
        full_name: user.full_name || "",
        avatar: user.profile_pic_url_hd || user.profile_pic_url || "",
        caption: caption.text || "",
        likes: Number(m.like_count) || 0,
        comments: Number(m.comment_count) || 0,
        views: rawViews != null && Number.isFinite(Number(rawViews)) ? Number(rawViews) : null,
        duration: extractDuration(m),
        music: extractMusicTitle(m),
        preview_comments: extractPreviewComments(m),
        taken_at: Number(m.taken_at) || 0,
        upload_date: "",
        thumbnail: bestImage(m.image_versions2),
        items: [],
    }
    if (md.taken_at > 0) md.upload_date = new Date(md.taken_at * 1000).toISOString()
    if (Array.isArray(m.carousel_media) && m.carousel_media.length > 0) {
        for (const child of m.carousel_media) {
            const it = buildItem(child)
            if (it) md.items.push(it)
        }
    } else {
        const it = buildItem(m)
        if (it) md.items.push(it)
    }
    return md
}

export async function fetchIG(raw) {
    const code = await resolve(raw)
    const url = `https://www.instagram.com/p/${code}/`
    const res = await httpFetch(url, {
        headers: {
            "User-Agent": googlebotUA,
            "Accept": "text/html,application/xhtml+xml",
            "Referer": "https://www.instagram.com/",
        },
    })
    if (res.status === 404) throw new Error("post Instagram tidak tersedia")
    if (!res.ok) throw new Error(`halaman post membalas HTTP ${res.status}`)
    const body = await res.text()
    const media = findMedia(body, code)
    if (!media) throw new Error("post Instagram tidak tersedia")
    return mediaToMetadata(media, code)
}

export async function downloadIGBytes(mediaUrl, maxBytes = 0) {
    mediaUrl = String(mediaUrl || "").trim()
    if (!mediaUrl) throw new Error("URL media kosong")
    const res = await httpFetch(mediaUrl, {
        headers: { "User-Agent": googlebotUA, "Referer": "https://www.instagram.com/" },
    })
    if (!res.ok && res.status !== 206) throw new Error(`unduhan media gagal: HTTP ${res.status}`)
    const contentLength = Number(res.headers.get("content-length")) || 0
    if (maxBytes > 0 && contentLength > maxBytes) throw new Error("ukuran media melebihi batas")
    const buf = Buffer.from(await res.arrayBuffer())
    if (maxBytes > 0 && buf.length > maxBytes) throw new Error("ukuran media melebihi batas")
    return buf
}

export async function downloadIGMedia(item, maxBytes = 0) {
    const videoData = await downloadIGBytes(item.url, maxBytes)
    if (!item.video || !item.audio_url) return videoData

    let audioData
    try {
        audioData = await downloadIGBytes(item.audio_url, maxBytes)
    } catch {
        return videoData
    }

    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "ig-av-"))
    const videoPath = path.join(dir, "video.mp4")
    const audioPath = path.join(dir, "audio.m4a")
    const outPath = path.join(dir, "output.mp4")
    try {
        await fs.writeFile(videoPath, videoData)
        await fs.writeFile(audioPath, audioData)
        await new Promise((resolvePromise, rejectPromise) => {
            const proc = spawn("ffmpeg", [
                "-y",
                "-i", videoPath,
                "-i", audioPath,
                "-c", "copy",
                "-map", "0:v:0",
                "-map", "1:a:0",
                outPath,
            ])
            let stderr = ""
            proc.stderr.on("data", (d) => (stderr += d.toString()))
            proc.on("close", (code) => (code === 0 ? resolvePromise() : rejectPromise(new Error(stderr))))
            proc.on("error", rejectPromise)
        })
        const merged = await fs.readFile(outPath)
        if (maxBytes > 0 && merged.length > maxBytes) throw new Error("ukuran media melebihi batas")
        return merged
    } catch {
        return videoData
    } finally {
        await fs.rm(dir, { recursive: true, force: true })
    }
}

export { fetchIG as fetch, downloadIGBytes as downloadBytes, downloadIGMedia as downloadMedia }
