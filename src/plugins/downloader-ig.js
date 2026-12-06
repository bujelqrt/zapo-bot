import { fetchIG, downloadIGBytes, downloadIGMedia } from "../skrep/ig.js"
import { getUrlFromQuoted } from "../lib/fetch-util.js"
import { proto } from "zapo-js"

const MAX_MEDIA_BYTES = 80 * 1024 * 1024

/** @type {import("../type/plugin.js").PluginWA} */
const plugin = {
    name: "instagram downloader",
    commands: ["ig", "instagram"],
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

function buildCaption(md) {
    const lines = []
    const captionText = String(md.caption || "").trim()
    if (captionText) lines.push(formatField("Caption", captionText))

    if (md.full_name || md.author) {
        const handle = md.author ? `@${md.author}` : ""
        const authorStr = md.full_name && handle ? `${md.full_name} (${handle})` : (md.full_name || handle)
        lines.push(formatField("Author", authorStr))
    }

    if (md.views != null) lines.push(formatField("Views", md.views))
    if (md.likes != null) lines.push(formatField("Likes", md.likes))
    if (md.comments != null) lines.push(formatField("Comments", md.comments))
    if (md.duration > 0) lines.push(formatField("Duration", `${Math.round(md.duration)}s`))
    if (md.music) lines.push(formatField("Music", md.music))

    if (Array.isArray(md.preview_comments) && md.preview_comments.length > 0) {
        lines.push("")
        lines.push("preview comments")
        for (const c of md.preview_comments) {
            lines.push(`- ${c.user}: ${c.text} (${c.likes} likes)`)
        }
    }

    if (!lines.length) return ""
    return "```" + lines.join("\n").replaceAll("```", "'''") + "```"
}

plugin.execute = async (ctx) => {
    const { m, q, text, client, jid, event, prefix, command } = ctx

    const rawInput = text?.trim() || getUrlFromQuoted(q) || q?.text?.trim() || ""
    if (!rawInput) {
        return await m.reply(`kirim link Instagram.\ncontoh: ${prefix ?? ""}${command} https://www.instagram.com/reel/...`)
    }

    const url = extractUrl(rawInput)
    if (!url) return await m.reply("link Instagram tidak valid.")

    await m.react("🕒")

    const md = await fetchIG(url)
    if (!md.items || md.items.length === 0) {
        await m.react("❌")
        return await m.reply("media tidak ditemukan pada post Instagram ini.")
    }

    const caption = buildCaption(md)

    const items = md.items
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
                const videoBuf = await downloadIGMedia(item, MAX_MEDIA_BYTES)
                await client.message.send(
                    jid,
                    {
                        type: "video",
                        media: videoBuf,
                        mimetype: "video/mp4",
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
                const imgBuf = await downloadIGBytes(item.url, MAX_MEDIA_BYTES)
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
            const videoBuf = await downloadIGMedia(item, MAX_MEDIA_BYTES)
            await client.message.send(
                jid,
                { type: "video", media: videoBuf, mimetype: "video/mp4", caption },
                { quote: event }
            )
        } else {
            const imgBuf = await downloadIGBytes(item.url, MAX_MEDIA_BYTES)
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
