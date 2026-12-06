import fs from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { spawn } from "node:child_process"

const DEFAULT_UA =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"

export const MAX_SIZE = 1024 * 1024 * 1024 // 1 GB
export const TEXT_CAP_BYTES = 5 * 1024 * 1024 // 5 MB

const URL_RE = /https?:\/\/[^\s"'<>]+/i

/**
 * Extract the first HTTP/HTTPS URL from a string.
 * @param {string | undefined | null} raw
 * @returns {string}
 */
export function extractUrl(raw) {
    if (typeof raw !== "string" || !raw) return ""
    const match = raw.match(URL_RE)
    if (!match) return ""
    return match[0].replace(/[),.;]+$/, "")
}

/**
 * Extract the first URL from a quoted message object.
 * @param {any} q
 * @returns {string}
 */
export function getUrlFromQuoted(q) {
    if (!q) return ""
    const candidates = [
        q.text,
        q.message?.extendedTextMessage?.canonicalUrl,
        q.message?.extendedTextMessage?.matchedText,
        q.message?.extendedTextMessage?.text,
        q.message?.conversation,
        q.message?.[q.content]?.caption,
    ]
    for (const candidate of candidates) {
        const found = extractUrl(candidate)
        if (found) return found
    }
    return ""
}

/**
 * Build sensible browser-like request headers for a target URL.
 * @param {string} url
 * @returns {Record<string, string>}
 */
export function buildHeaders(url) {
    const headers = {
        "User-Agent": DEFAULT_UA,
        "Accept": "*/*",
        "Accept-Language": "en-US,en;q=0.9",
    }

    try {
        const host = new URL(url).hostname.toLowerCase()
        if (host.includes("googlevideo.com") || host.includes("youtube.com") || host.includes("ytimg.com")) {
            headers.Referer = "https://www.youtube.com/"
            headers.Origin = "https://www.youtube.com"
        } else if (host.includes("tiktok")) {
            headers.Referer = "https://www.tiktok.com/"
        } else if (host.includes("instagram") || host.includes("cdninstagram")) {
            headers.Referer = "https://www.instagram.com/"
        } else if (host.includes("twimg.com") || host.includes("x.com") || host.includes("twitter.com")) {
            headers.Referer = "https://x.com/"
        } else if (host.includes("pinimg.com") || host.includes("pinterest.com")) {
            headers.Referer = "https://www.pinterest.com/"
        } else if (host.includes("pixiv.net") || host.includes("pximg.net")) {
            headers.Referer = "https://www.pixiv.net/"
        }
    } catch {
        // ignore invalid URL parsing
    }

    return headers
}

/**
 * Fetch wrapper with timeout support.
 * @param {string} url
 * @param {Record<string, string>} [headers]
 * @param {{ timeout?: number, signal?: AbortSignal }} [options]
 */
export async function mediaFetch(url, headers = {}, options = {}) {
    const timeout = Number(options?.timeout) > 0 ? Number(options.timeout) : 30_000
    const timeoutSignal = AbortSignal.timeout(timeout)
    const signal = options?.signal
        ? AbortSignal.any([options.signal, timeoutSignal])
        : timeoutSignal

    return fetch(url, {
        headers,
        redirect: "follow",
        signal,
    })
}

/**
 * Read a Web ReadableStream as UTF-8 text up to capBytes.
 * @param {ReadableStream<Uint8Array> | null} body
 * @param {number} [capBytes]
 * @returns {Promise<{ text: string, truncated: boolean }>}
 */
export async function readTextCapped(body, capBytes = TEXT_CAP_BYTES) {
    if (!body) return { text: "", truncated: false }
    const reader = body.getReader()
    const chunks = []
    let total = 0
    let truncated = false

    try {
        while (true) {
            const { value, done } = await reader.read()
            if (done) break
            if (!value?.byteLength) continue

            if (total + value.byteLength > capBytes) {
                const remaining = capBytes - total
                if (remaining > 0) {
                    chunks.push(Buffer.from(value.subarray(0, remaining)))
                    total += remaining
                }
                truncated = true
                await reader.cancel().catch(() => {})
                break
            }

            chunks.push(Buffer.from(value))
            total += value.byteLength
        }
    } finally {
        try {
            reader.releaseLock()
        } catch {
            // ignore
        }
    }

    return {
        text: Buffer.concat(chunks, total).toString("utf8"),
        truncated,
    }
}

/**
 * Stream a large file in ranged HTTP chunks (used for googlevideo.com).
 * @param {string} url
 * @param {number} total
 * @param {number} [chunkSize]
 */
export async function* downloadRangedChunks(url, total, chunkSize = 1024 * 1024) {
    let start = 0
    while (start < total) {
        const end = Math.min(start + chunkSize - 1, total - 1)
        const headers = {
            ...buildHeaders(url),
            Range: `bytes=${start}-${end}`,
        }
        const res = await mediaFetch(url, headers, { timeout: 30_000 })
        if (!res.ok && res.status !== 206) {
            await res.body?.cancel().catch(() => {})
            throw new Error(`Range request failed: HTTP ${res.status} ${res.statusText}`)
        }
        const buf = Buffer.from(await res.arrayBuffer())
        if (!buf.length) break
        yield buf
        start += buf.length
    }
}

/**
 * Remux fragmented DASH MP4 audio (e.g. YouTube itag=140) into standard
 * non-fragmented M4A (+faststart) so WhatsApp mobile can play it reliably.
 * Falls back to the input buffer if remuxing fails.
 * @param {Buffer} rawBuf
 * @returns {Promise<Buffer>}
 */
export async function normalizeYoutubeMp4Audio(rawBuf) {
    if (!Buffer.isBuffer(rawBuf) || rawBuf.length < 16) return rawBuf

    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "yt-m4a-"))
    const inPath = path.join(dir, "in.m4a")
    const outPath = path.join(dir, "out.m4a")
    try {
        await fs.writeFile(inPath, rawBuf)
        await new Promise((resolve, reject) => {
            const proc = spawn("ffmpeg", [
                "-y",
                "-v", "error",
                "-i", inPath,
                "-vn",
                "-c:a", "copy",
                "-movflags", "+faststart",
                "-f", "ipod",
                outPath,
            ])
            let stderr = ""
            proc.stderr.on("data", (d) => (stderr += d.toString()))
            proc.on("close", (code) => (code === 0 ? resolve() : reject(new Error(stderr || `ffmpeg exited ${code}`))))
            proc.on("error", reject)
        })
        return await fs.readFile(outPath)
    } catch {
        return rawBuf
    } finally {
        await fs.rm(dir, { recursive: true, force: true })
    }
}
