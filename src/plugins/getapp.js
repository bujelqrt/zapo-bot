import { fetchPlayApp, fetchApkInfo, downloadApkParallel, extractPackage, formatBytes } from "../skrep/getapp.js"
import { getUrlFromQuoted } from "../lib/fetch-util.js"

const MAX_APK_BYTES = 150 * 1024 * 1024

/** @type {import("../type/plugin.js").PluginWA} */
const plugin = {
    name: "play store getapp",
    commands: ["getapp", "apk", "playstore"],
    categories: ["downloader"],
}

function formatField(label, value) {
    return `${label.padEnd(10)} : ${value}`
}

function buildCaption(app, apk) {
    const lines = [formatField("Nama", app.title)]
    lines.push(formatField("Paket", app.package))
    if (app.developer) lines.push(formatField("Developer", app.developer))

    if (app.rating > 0) {
        const reviews = app.reviews ? ` (${app.reviews})` : ""
        lines.push(formatField("Rating", `${app.rating}${reviews}`))
    }
    if (app.installs) lines.push(formatField("Unduhan", app.installs))
    if (app.category) lines.push(formatField("Kategori", app.category))
    if (app.updated) lines.push(formatField("Update", app.updated))
    if (apk?.version) lines.push(formatField("Versi", apk.version))
    if (apk?.size) lines.push(formatField("Ukuran", formatBytes(apk.size)))
    lines.push(formatField("Sumber", "Play Store"))

    const desc = String(app.shortDescription || app.description || "").trim()
    if (desc) {
        lines.push("")
        lines.push(desc.length > 500 ? `${desc.slice(0, 500).trimEnd()}...` : desc)
    }

    return "```" + lines.join("\n").replaceAll("```", "'''") + "```"
}

function apkFileName(app, version) {
    const safeTitle = String(app.title || app.package)
        .replace(/[^\w.-]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 60)
    const safeVersion = String(version || "").replace(/[^\w.-]+/g, "_")
    return `${safeTitle || app.package}${safeVersion ? `-${safeVersion}` : ""}.apk`
}

plugin.execute = async (ctx) => {
    const { m, q, text, client, jid, event, prefix, command } = ctx

    const rawInput = text?.trim() || getUrlFromQuoted(q) || q?.text?.trim() || ""
    if (!rawInput) {
        return await m.reply(
            `kirim link Play Store atau package id.\ncontoh: ${prefix ?? ""}${command} https://play.google.com/store/apps/details?id=com.facebook.aura`
        )
    }

    const pkg = extractPackage(rawInput)
    if (!pkg) {
        return await m.reply("link Play Store tidak valid.")
    }

    await m.react("🕒")

    let app
    let apk = null
    // metadata dan info mirror diambil paralel
    const appPromise = fetchPlayApp(rawInput)
    const apkPromise = fetchApkInfo(pkg).catch(() => null)
    try {
        app = await appPromise
        apk = await apkPromise
    } catch (error) {
        await m.react("❌")
        return await m.reply(error.message)
    }

    const caption = buildCaption(app, apk)

    // mulai unduh APK lebih awal, paralel dengan pengiriman info
    const apkDownload = apk?.url && apk.size <= MAX_APK_BYTES
        ? downloadApkParallel(apk.url, apk.size, MAX_APK_BYTES).then(
            (buf) => ({ buf }),
            (error) => ({ error })
        )
        : null

    // kirim info aplikasi (ikon + caption)
    let infoSent = false
    if (app.icon) {
        try {
            const iconRes = await fetch(app.icon, {
                headers: { "User-Agent": "Mozilla/5.0" },
                signal: AbortSignal.timeout(20_000),
            })
            if (iconRes.ok) {
                const iconBuf = Buffer.from(await iconRes.arrayBuffer())
                await client.message.send(jid, { type: "image", media: iconBuf, caption }, { quote: event })
                infoSent = true
            }
        } catch {
            // abaikan, pakai teks saja
        }
    }
    if (!infoSent) await m.reply(caption)

    if (!apk?.url) {
        await m.react("❌")
        return await m.reply("APK tidak tersedia di mirror. Coba lagi nanti.")
    }

    if (apk.size > MAX_APK_BYTES) {
        await m.react("❌")
        return await m.reply(`ukuran APK ${formatBytes(apk.size)} melebihi batas ${formatBytes(MAX_APK_BYTES)}.`)
    }

    try {
        const result = await apkDownload
        if (result?.error) throw result.error
        const apkBuf = result?.buf
        if (!apkBuf) throw new Error("APK kosong")
        await client.message.send(
            jid,
            {
                type: "document",
                media: apkBuf,
                mimetype: "application/vnd.android.package-archive",
                fileName: apkFileName(app, apk.version),
            },
            { quote: event }
        )
        return await m.react("✅")
    } catch (error) {
        await m.react("❌")
        return await m.reply(`gagal mengunduh APK: ${error.message}`)
    }
}

export default plugin
