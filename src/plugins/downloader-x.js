import { fetchX, downloadXBytes } from "../skrep/x.js"
import { getUrlFromQuoted } from "../lib/fetch-util.js"
import { proto } from "zapo-js"

const MAX_MEDIA_BYTES = 80 * 1024 * 1024

/** @type {import("../type/plugin.js").PluginWA} */
const plugin = {
    name: "x downloader",
    commands: ["x", "twitter", "twt"],
    categories: ["downloader"],
}

function extractUrl(raw) {
    const str = String(raw || "").trim()
    if (!str) return ""
    const match = str.match(/https?:\/\/\S+/i)
    return match ? match[0] : str
}

function formatField(label, value) {
    return `${label.padEnd(8)} : ${value}`
}

function buildCaption(post) {
    const lines = []
    const captionText = String(post.text || "").trim()
    if (captionText) lines.push(formatField("Caption", captionText))

    const name = post.author?.name || ""
    const handle = post.author?.screen_name ? `@${post.author.screen_name}` : ""
    if (name || handle) {
        const authorStr = name && handle ? `${name} (${handle})` : (name || handle)
        lines.push(formatField("Author", authorStr))
    }

    if (post.views != null) lines.push(formatField("Views", post.views))
    if (post.likes != null) lines.push(formatField("Likes", post.likes))
    if (post.replies != null) lines.push(formatField("Comments", post.replies))
    if (post.retweets > 0) lines.push(formatField("Shares", post.retweets))

    const duration = (post.media || []).reduce((max, item) => Math.max(max, Number(item.duration) || 0), 0)
    if (duration > 0) lines.push(formatField("Duration", `${Math.round(duration)}s`))

    if (!lines.length) return ""
    return "```" + lines.join("\n").replaceAll("```", "'''") + "```"
}

async function downloadBestVideoVariant(item) {
    const candidates = Array.isArray(item.variants) && item.variants.length > 0 ? item.variants : [item]
    let lastError
    for (const variant of candidates) {
        try {
            return await downloadXBytes(variant.url, MAX_MEDIA_BYTES)
        } catch (err) {
            lastError = err
        }
    }
    throw lastError || new Error("gagal mengunduh video X")
}

plugin.execute = async (ctx) => {
    const { m, q, text, client, jid, event, prefix, command } = ctx

    const rawInput = text?.trim() || getUrlFromQuoted(q) || q?.text?.trim() || ""
    if (!rawInput) {
        return await m.reply(`kirim link X / Twitter.\ncontoh: ${prefix ?? ""}${command} https://x.com/user/status/1234567890`)
    }

    const url = extractUrl(rawInput)
    if (!url) return await m.reply("link X tidak valid.")

    await m.react("🕒")

    const post = await fetchX(url)
    if (!post.media || post.media.length === 0) {
        await m.react("❌")
        return await m.reply("post X ini tidak memiliki media foto/video.")
    }

    const caption = buildCaption(post)

    const items = post.media
    const imageCount = items.filter((it) => !it.video).length
    const videoCount = items.filter((it) => it.video).length

    if (items.length >= 2) {
        const parentRes = await client.message.send(
            jid,
            { albumMessage: { expectedImageCount: imageCount, expectedVideoCount: videoCount } },
            { quote: event }
        )
        const parentId = parentRes.id
        await new Promise((r) => setTimeout(r, 1500))
        for (let i = 0; i < items.length; i++) {
            const item = items[i]
            if (item.video) {
                const videoBuf = await downloadBestVideoVariant(item)
                await client.message.send(
                    jid,
                    {
                        type: "video",
                        media: videoBuf,
                        mimetype: "video/mp4",
                        gifPlayback: Boolean(item.gif),
                        caption: i === 0 ? caption : undefined,
                        messageContextInfo: {
                            messageAssociation: {
                                associationType: proto.MessageAssociation.AssociationType.MEDIA_ALBUM,
                                parentMessageKey: { id: parentId, remoteJid: jid, fromMe: true },
                            },
                        },
                    },
                    {}
                )
            } else {
                const imgBuf = await downloadXBytes(item.url, MAX_MEDIA_BYTES)
                await client.message.send(
                    jid,
                    {
                        type: "image",
                        media: imgBuf,
                        caption: i === 0 ? caption : undefined,
                        messageContextInfo: {
                            messageAssociation: {
                                associationType: proto.MessageAssociation.AssociationType.MEDIA_ALBUM,
                                parentMessageKey: { id: parentId, remoteJid: jid, fromMe: true },
                            },
                        },
                    },
                    {}
                )
            }
        }
    } else {
        const item = items[0]
        if (item.video) {
            const videoBuf = await downloadBestVideoVariant(item)
            await client.message.send(
                jid,
                {
                    type: "video",
                    media: videoBuf,
                    mimetype: "video/mp4",
                    gifPlayback: Boolean(item.gif),
                    caption,
                },
                { quote: event }
            )
        } else {
            const imgBuf = await downloadXBytes(item.url, MAX_MEDIA_BYTES)
            await client.message.send(
                jid,
                { type: "image", media: imgBuf, caption },
                { quote: event }
            )
        }
    }

    return await m.react("✅")
}

export default plugin
