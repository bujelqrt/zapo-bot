import { proto } from "zapo-js"
import { nowSecond } from "../lib/utils.js"
import { soundcloudCacheSTMT } from "../database/table-soundcloud-cache.js"
import {
    searchTracks,
    fetchTrackByUrl,
    pickTranscoding,
    downloadAudio,
} from "../skrep/soundcloud.js"

const DUA_MINGGU = 60 * 60 * 24 * 14 // satuan detik
const MAX_AUDIO_BYTES = 64 * 1024 * 1024
const SC_URL_RE = /https?:\/\/(?:(?:www|m|on)\.)?soundcloud\.com\/\S+/i

/** @type {import("../type/plugin.js").PluginWA} */
const plugin = {
    name: "soundcloud play",
    commands: ["play", "mainkan"],
    categories: ["hiburan"],
}

function normalizeQuery(raw) {
    return String(raw || "").trim().toLowerCase().replace(/\s+/g, " ")
}

function pickBestTrack(tracks) {
    let fallback = null
    for (const track of tracks || []) {
        if (!track || track.kind !== "track") continue
        const transcoding = pickTranscoding(track?.media?.transcodings)
        if (!transcoding) continue
        if (!transcoding.snipped) return { track, transcoding }
        if (!fallback) fallback = { track, transcoding }
    }
    return fallback
}

plugin.execute = async (ctx) => {
    const { m, q, text, client, jid } = ctx

    const rawQuery = text?.trim() || q?.text?.trim() || ""
    if (!rawQuery) return await m.reply("ketik lagu yang ingin kamu mainkan.")

    const wam = q ?? m
    const cleanQuery = normalizeQuery(rawQuery)

    // cek query cache & proto cache di SQLite
    const cachedQuery = soundcloudCacheSTMT.getQuery.get({ query: cleanQuery })
    let trackId = cachedQuery?.trackId
    let scCache = trackId ? soundcloudCacheSTMT.proto.get({ trackId }) : undefined
    const cacheExpired = !scCache || (nowSecond() - scCache.timestamp > DUA_MINGGU)

    if (scCache && !cacheExpired) {
        const pm = proto.Message.decode(scCache.protoMessage)
        return await client.message.send(jid, {
            audioMessage: {
                ...pm.audioMessage,
                contextInfo: {
                    stanzaId: wam.key.id,
                    participant: wam.key.participant ?? wam.key.remoteJid,
                    quotedMessage: wam.message,
                },
            },
        })
    }

    await m.react(scCache ? "✨" : "🕒")

    let track = null
    let transcoding = null
    let audio = null

    // jika cache sudah expired tapi trackId ada, coba unduh ulang langsung lewat trackId
    if (trackId) {
        try {
            audio = await downloadAudio({ trackId }, MAX_AUDIO_BYTES)
        } catch {
            trackId = undefined
        }
    }

    if (!audio) {
        const urlMatch = rawQuery.match(SC_URL_RE)
        if (urlMatch) {
            const resolved = await fetchTrackByUrl(urlMatch[0])
            if (resolved?.kind !== "track") {
                await m.react("❌")
                return await m.reply("link SoundCloud ini bukan track audio yang bisa diputar.")
            }
            transcoding = pickTranscoding(resolved?.media?.transcodings)
            if (!transcoding) {
                await m.react("❌")
                return await m.reply("track SoundCloud ini tidak menyediakan audio yang bisa diunduh.")
            }
            track = resolved
        } else {
            const res = await searchTracks(rawQuery, 8)
            const picked = pickBestTrack(res.tracks)
            if (!picked) {
                await m.react("❌")
                return await m.reply(`lagu \`${rawQuery}\` tidak ditemukan di SoundCloud.`)
            }
            track = picked.track
            transcoding = picked.transcoding
        }

        trackId = String(track.id)

        // cek lagi barangkali trackId ini sudah ada di cache dari query/keyword lain
        const existingByTrack = soundcloudCacheSTMT.proto.get({ trackId })
        const existingValid = existingByTrack && (nowSecond() - existingByTrack.timestamp <= DUA_MINGGU)
        if (existingValid) {
            soundcloudCacheSTMT.upsertQuery.run({
                query: cleanQuery,
                trackId,
                timestamp: nowSecond(),
            })
            const pm = proto.Message.decode(existingByTrack.protoMessage)
            await client.message.send(jid, {
                audioMessage: {
                    ...pm.audioMessage,
                    contextInfo: {
                        stanzaId: wam.key.id,
                        participant: wam.key.participant ?? wam.key.remoteJid,
                        quotedMessage: wam.message,
                    },
                },
            })
            return await m.react("💾")
        }

        audio = await downloadAudio(
            {
                trackId: track.id,
                transcoding,
                trackAuth: track.track_authorization || "",
            },
            MAX_AUDIO_BYTES
        )
    }

    const media = await client.message.upload(audio.buffer, {
        type: "audio",
        mimetype: audio.mimeType,
    })

    const duration = track
        ? Math.round((Number(track.duration) || 0) / 1000)
        : (scCache?.duration || 0)

    /** @type {proto.Message} */
    const msg = {
        audioMessage: {
            url: media.url,
            mimetype: media.mimetype || audio.mimeType,
            fileSha256: media.fileSha256,
            fileLength: media.fileLength,
            seconds: duration,
            ptt: false,
            mediaKey: media.mediaKey,
            fileEncSha256: media.fileEncSha256,
            directPath: media.directPath,
            mediaKeyTimestamp: media.mediaKeyTimestamp,
            contextInfo: {
                stanzaId: wam.key.id,
                participant: wam.key.participant ?? wam.key.remoteJid,
                quotedMessage: wam.message,
            },
        },
    }

    await client.message.send(jid, msg)

    delete msg.audioMessage.contextInfo
    const protoMessage = proto.Message.encode(msg).finish()
    const ts = Number(media.mediaKeyTimestamp) || nowSecond()

    soundcloudCacheSTMT.upsert.run({
        trackId,
        title: track?.title ? String(track.title) : (scCache?.title ?? null),
        duration: duration || null,
        size: Number(media.fileLength) || audio.buffer.length,
        timestamp: ts,
        protoMessage,
    })

    soundcloudCacheSTMT.upsertQuery.run({
        query: cleanQuery,
        trackId,
        timestamp: ts,
    })

    if (track?.permalink_url) {
        soundcloudCacheSTMT.upsertQuery.run({
            query: normalizeQuery(track.permalink_url),
            trackId,
            timestamp: ts,
        })
    }

    await m.react("💾")
}

export default plugin
