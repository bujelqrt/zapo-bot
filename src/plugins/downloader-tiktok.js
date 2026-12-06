import { fetchTikTok, downloadTikTokBytes } from "../skrep/tiktok.js"
import { getUrlFromQuoted } from "../lib/fetch-util.js"
import { proto } from "zapo-js"

const MAX_MEDIA_BYTES = 80 * 1024 * 1024

/** @type {import("../type/plugin.js").PluginWA} */
const plugin = {
    name: "tiktok downloader",
    commands: ["tt", "tiktok"],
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
    const captionText = String(md.description || md.title || "").trim()
    if (captionText) lines.push(formatField("Caption", captionText))

    if (md.nickname || md.author) {
        const handle = md.author ? `@${md.author}` : ""
        const authorStr = md.nickname && handle ? `${md.nickname} (${handle})` : (md.nickname || handle)
        lines.push(formatField("Author", authorStr))
    }

    if (md.views != null) lines.push(formatField("Views", md.views))
    if (md.likes != null) lines.push(formatField("Likes", md.likes))
    if (md.comments != null) lines.push(formatField("Comments", md.comments))
    if (md.shares != null) lines.push(formatField("Shares", md.shares))
    if (md.duration > 0) lines.push(formatField("Duration", `${Math.round(md.duration)}s`))
    if (md.music?.title) lines.push(formatField("Music", md.music.title))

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
        return await m.reply(`kirim link TikTok.\ncontoh: ${prefix ?? ""}${command} https://vt.tiktok.com/...\ntambahkan \`mp3\` / \`audio\` untuk unduh audio saja.`)
    }

    const audioOnly = /\b(?:mp3|audio)\b/i.test(text || "")
    const cleanInput = rawInput.replace(/\b(?:mp3|audio)\b/gi, "").trim()
    const url = extractUrl(cleanInput)
    if (!url) return await m.reply("link TikTok tidak valid.")

    await m.react("🕒")

    const md = await fetchTikTok(url)
    const caption = buildCaption(md)

    if (audioOnly) {
        if (!md.audio_url) {
            await m.react("❌")
            return await m.reply("audio tidak tersedia pada post TikTok ini.")
        }
        const audioBuf = await downloadTikTokBytes(md.audio_url, {
            cookie: md.cookie,
            maxBytes: MAX_MEDIA_BYTES,
        })
        await client.message.send(
            jid,
            {
                type: "audio",
                media: audioBuf,
                mimetype: "audio/mpeg",
                ptt: false,
            },
            { quote: event }
        )
        return await m.react("✅")
    }

    if (md.photos.length > 0) {
        if (md.photos.length >= 2) {
            const parentRes = await client.message.send(
                jid,
                { albumMessage: { expectedImageCount: md.photos.length, expectedVideoCount: 0 } },
                { quote: event }
            )
            const parentId = parentRes.id
            await new Promise((r) => setTimeout(r, 1500))
            for (let i = 0; i < md.photos.length; i++) {
                const imgBuf = await downloadTikTokBytes(md.photos[i], {
                    cookie: md.cookie,
                    maxBytes: MAX_MEDIA_BYTES,
                })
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
        } else {
            const imgBuf = await downloadTikTokBytes(md.photos[0], {
                cookie: md.cookie,
                maxBytes: MAX_MEDIA_BYTES,
            })
            await client.message.send(
                jid,
                { type: "image", media: imgBuf, caption },
                { quote: event }
            )
        }
        if (md.audio_url) {
            try {
                const audioBuf = await downloadTikTokBytes(md.audio_url, {
                    cookie: md.cookie,
                    maxBytes: MAX_MEDIA_BYTES,
                })
                await client.message.send(
                    jid,
                    {
                        type: "audio",
                        media: audioBuf,
                        mimetype: "audio/mpeg",
                        ptt: false,
                    },
                    { quote: event }
                )
            } catch {
                // abaikan jika audio slideshow gagal diunduh
            }
        }
        return await m.react("✅")
    }

    if (!md.video_url) {
        await m.react("❌")
        return await m.reply("media tidak ditemukan pada post TikTok ini.")
    }

    const videoBuf = await downloadTikTokBytes(md.video_url, {
        cookie: md.cookie,
        maxBytes: MAX_MEDIA_BYTES,
    })

    await client.message.send(
        jid,
        {
            type: "video",
            media: videoBuf,
            mimetype: "video/mp4",
            caption,
        },
        { quote: event }
    )

    return await m.react("✅")
}

export default plugin
