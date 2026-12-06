import { fetchThreads, downloadThreadsBytes } from "../skrep/threads.js"
import { getUrlFromQuoted } from "../lib/fetch-util.js"
import { proto } from "zapo-js"

const MAX_MEDIA_BYTES = 80 * 1024 * 1024

/** @type {import("../type/plugin.js").PluginWA} */
const plugin = {
    name: "threads downloader",
    commands: ["threads", "td", "ts"],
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
    const captionText = String(md.post?.caption || "").trim()
    if (captionText) lines.push(formatField("Caption", captionText))

    if (md.user?.fullname || md.user?.username) {
        const handle = md.user?.username && md.user.username !== "-" ? `@${md.user.username}` : ""
        const full = md.user?.fullname && md.user.fullname !== "-" ? md.user.fullname : ""
        const authorStr = full && handle ? `${full} (${handle})` : (full || handle)
        if (authorStr) lines.push(formatField("Author", authorStr))
    }

    if (md.post?.likeCount != null) lines.push(formatField("Likes", md.post.likeCount))
    if (md.post?.commentCount != null) lines.push(formatField("Comments", md.post.commentCount))

    if (Array.isArray(md.previewComment) && md.previewComment.length > 0) {
        lines.push("")
        lines.push("preview comments")
        for (const c of md.previewComment) {
            lines.push(`- ${c.username}: ${c.text}`)
        }
    }

    if (!lines.length) return ""
    return "```" + lines.join("\n").replaceAll("```", "'''") + "```"
}

plugin.execute = async (ctx) => {
    const { m, q, text, client, jid, event, prefix, command } = ctx

    const rawInput = text?.trim() || getUrlFromQuoted(q) || q?.text?.trim() || ""
    if (!rawInput) {
        return await m.reply(`kirim link Threads.\ncontoh: ${prefix ?? ""}${command} https://www.threads.com/@user/post/...`)
    }

    const url = extractUrl(rawInput)
    if (!url) return await m.reply("link Threads tidak valid.")

    await m.react("🕒")

    let md
    try {
        md = await fetchThreads(url)
    } catch (err) {
        await m.react("❌")
        return await m.reply(err?.message || "gagal mengambil media Threads.")
    }

    const caption = buildCaption(md)
    const items = [
        ...md.image.map((it) => ({ ...it, video: false })),
        ...md.video.map((it) => ({ ...it, video: true })),
    ]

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
            const buf = await downloadThreadsBytes(item.url, MAX_MEDIA_BYTES)
            await client.message.send(
                jid,
                item.video
                    ? {
                        type: "video",
                        media: buf,
                        mimetype: "video/mp4",
                        caption: i === 0 ? caption : undefined,
                        messageContextInfo: {
                            messageAssociation: {
                                associationType: proto.MessageAssociation.AssociationType.MEDIA_ALBUM,
                                parentMessageKey: { id: parentId, remoteJid: jid, fromMe: true },
                            },
                        },
                    }
                    : {
                        type: "image",
                        media: buf,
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
    } else {
        const item = items[0]
        const buf = await downloadThreadsBytes(item.url, MAX_MEDIA_BYTES)
        await client.message.send(
            jid,
            item.video
                ? { type: "video", media: buf, mimetype: "video/mp4", caption }
                : { type: "image", media: buf, caption },
            { quote: event }
        )
    }

    return await m.react("✅")
}

export default plugin
