import {
    MEDIA_TYPES,
    collectViewOnceCandidates,
    installViewOnce,
    normalizeMediaBody
} from "../lib/view-once.js"

const MAX_MEDIA_BYTES = 100 * 1024 * 1024

/** @type {import("../type/plugin.js").PluginWA} */
const plugin = {
    name: "read view once",
    commands: ["vo", "rvo", "vv", "readviewonce"],
    categories: ["tools"]
}

function findDeepContextInfo(value, visited = new Set(), depth = 0) {
    if (!value || typeof value !== "object" || depth > 8 || visited.has(value)) return null
    visited.add(value)

    if (value.contextInfo && typeof value.contextInfo === "object" && (value.contextInfo.stanzaId || value.contextInfo.quotedMessage)) {
        return value.contextInfo
    }

    for (const key of Object.keys(value)) {
        if (key.startsWith("$") || key === "client") continue
        const found = findDeepContextInfo(value[key], visited, depth + 1)
        if (found) return found
    }

    return null
}

function getContextInfo(m) {
    return (
        m?.q?.message?.[m?.q?.content]?.contextInfo ??
        m?.message?.[m?.content]?.contextInfo ??
        findDeepContextInfo(m?.message) ??
        null
    )
}

function toBuffer(value) {
    if (!value) return null
    if (Buffer.isBuffer(value)) return value
    if (value instanceof Uint8Array) return Buffer.from(value)
    if (typeof value === "string") return Buffer.from(value, "base64")
    if (Array.isArray(value)) return Buffer.from(value)
    if (value.type === "Buffer" && Array.isArray(value.data)) return Buffer.from(value.data)
    return null
}

function buildMediaPayload(type, body, buffer) {
    const caption = body.caption || ""
    const mimetype = body.mimetype || undefined

    switch (type) {
        case "imageMessage":
            return { type: "image", media: buffer, mimetype: mimetype || "image/jpeg", caption }
        case "videoMessage":
            return { type: "video", media: buffer, mimetype: mimetype || "video/mp4", caption }
        case "ptvMessage":
            return { type: "video", media: buffer, mimetype: mimetype || "video/mp4" }
        case "audioMessage":
            return {
                type: "audio",
                media: buffer,
                mimetype: mimetype || "audio/ogg; codecs=opus",
                ptt: Boolean(body.ptt)
            }
        case "stickerMessage":
            return { type: "sticker", media: buffer, mimetype: mimetype || "image/webp" }
        case "documentMessage":
            return {
                type: "document",
                media: buffer,
                mimetype: mimetype || "application/octet-stream",
                fileName: body.fileName || `viewonce-${Date.now()}`,
                caption
            }
        default:
            return null
    }
}

plugin.execute = async (ctx) => {
    const { m, client, jid, prefix, command } = ctx
    installViewOnce(client)

    const usage = `Cara pakai: reply pesan view-once dengan *${prefix ?? "."}${command}*`

    const contextInfo = getContextInfo(m)
    const stanzaId = m?.q?.key?.id || contextInfo?.stanzaId || null
    const quotedMessage = m?.q?.message || contextInfo?.quotedMessage || null

    if (!quotedMessage && !stanzaId) return m.reply(usage)

    const candidates = collectViewOnceCandidates({
        id: stanzaId,
        quotedMessage,
        chat: jid
    })

    if (!candidates.length) {
        return m.reply(
            stanzaId
                ? `Pesan view-once itu belum terekam dan quote-nya kosong.\nKirim pesan view-once *baru*, lalu reply dengan *${prefix ?? "."}${command}*.`
                : usage
        )
    }

    if (!candidates.some(item => item.parsed.isViewOnce)) {
        return m.reply("Pesan itu bukan *View-Once!*")
    }

    const valid = candidates.filter(item => item.parsed.type)
    const mediaItems = valid.filter(
        item => MEDIA_TYPES.has(item.parsed.type) && item.parsed.hasKeys
    )
    const textItems = valid.filter(item => !MEDIA_TYPES.has(item.parsed.type))

    let lastError = null

    for (const item of mediaItems) {
        const { type, body } = item.parsed
        try {
            const bytes = await client.message.downloadBytes(
                { [type]: normalizeMediaBody(body) },
                { maxBytes: MAX_MEDIA_BYTES }
            )
            const buffer = Buffer.from(bytes)
            if (!buffer.length) throw new Error("hasil dekripsi kosong")

            const payload = buildMediaPayload(type, body, buffer)
            if (!payload) throw new Error(`tipe media ${type} tidak didukung`)

            return await client.message.send(jid, payload, { quote: m })
        } catch (error) {
            lastError = error
        }
    }

    for (const item of textItems) {
        const { type, body, wrappers } = item.parsed
        const text =
            type === "conversation"
                ? body
                : body?.text || body?.caption || ""

        if (!text) continue

        return await client.message.send(
            jid,
            {
                type: "text",
                text: `*View-Once (${wrappers[0] || "Text"})*\n\n${text}`
            },
            { quote: m }
        )
    }

    const thumb = valid.find(item => item.parsed.body?.jpegThumbnail)?.parsed.body?.jpegThumbnail
    const thumbBuffer = toBuffer(thumb)
    if (thumbBuffer?.length) {
        return await client.message.send(
            jid,
            {
                type: "image",
                media: thumbBuffer,
                mimetype: "image/jpeg",
                caption: `*Thumbnail Fallback*\n> _${lastError?.message || "Media penuh tidak tersedia."}_`
            },
            { quote: m }
        )
    }

    return m.reply(
        `Gagal membongkar View-Once: ${lastError?.message || "media sudah kedaluwarsa atau payload belum terekam."}`
    )
}

export default plugin
