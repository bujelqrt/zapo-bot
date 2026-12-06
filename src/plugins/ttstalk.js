import { fetchTikTokProfile } from "../skrep/tiktok.js"

/** @type {import("../type/plugin.js").PluginWA} */
const plugin = {
    name: "tiktok stalk",
    commands: ["ttstalk", "ttprofile", "ttinfo"],
    categories: ["stalk"],
}

const CODE = "```"
const USAGE = `${CODE}TIKTOK STALK

Usage:
  ttstalk @username
  ttstalk https://www.tiktok.com/@username${CODE}`

const numberFormat = new Intl.NumberFormat("id-ID")

const formatCount = (value) => numberFormat.format(Number(value) || 0)

const compactCount = (value) => {
    const n = Number(value) || 0
    const units = [
        [1_000_000_000, "B"],
        [1_000_000, "M"],
        [1_000, "K"],
    ]
    for (const [size, suffix] of units) {
        if (n >= size) {
            const scaled = n / size
            return `${scaled >= 100 ? Math.round(scaled) : scaled.toFixed(1).replace(/\.0$/, "")}${suffix}`
        }
    }
    return String(n)
}

const formatDate = (iso) => {
    if (!iso) return ""
    const date = new Date(iso)
    if (Number.isNaN(date.getTime())) return ""
    return date.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })
}

const SETTING_ALL = { 0: "Semua orang", 1: "Teman", 2: "Dimatikan" }
const SETTING_ON = { 0: "Diizinkan", 1: "Diizinkan (teman)" }

const settingLabel = (map, value, fallback) => map[value] ?? fallback

const field = (label, value) => `${label.padEnd(16)}: ${value}`

const buildCaption = (p) => {
    const lines = [`TikTok Profile`, ""]
    lines.push(field("Nama", `${p.nickname || "-"}${p.verified ? " ✅" : ""}`))
    lines.push(field("Username", `@${p.username}`))
    if (p.id) lines.push(field("User ID", p.id))
    if (p.bio) lines.push(field("Bio", p.bio))
    if (p.bioLink) lines.push(field("Link Bio", p.bioLink))
    lines.push(field("Link", p.url))

    lines.push("", "Statistik")
    lines.push(field("Followers", `${formatCount(p.followers)} (${compactCount(p.followers)})`))
    lines.push(field("Following", formatCount(p.following)))
    lines.push(field("Likes", `${formatCount(p.likes)} (${compactCount(p.likes)})`))
    lines.push(field("Video", formatCount(p.videos)))
    if (p.videos > 0) lines.push(field("Rata-rata Like", `${formatCount(Math.round(p.likes / p.videos))}/video`))
    if (p.digg) lines.push(field("Likes Diberikan", formatCount(p.digg)))
    if (p.friends) lines.push(field("Teman", formatCount(p.friends)))

    lines.push("", "Akun")
    const created = formatDate(p.created_at)
    if (created) lines.push(field("Dibuat", created))
    if (p.category) lines.push(field("Kategori", p.category))
    if (p.language) lines.push(field("Bahasa", p.language))
    lines.push(field("Verifikasi", p.verified ? "✅ Ya" : "Tidak"))
    lines.push(field("Privat", p.private ? "🔒 Ya" : "Tidak"))
    if (p.organization) lines.push(field("Tipe", "Akun Organisasi/Bisnis"))
    if (p.seller) lines.push(field("TikTok Seller", "Ya"))
    const nickChanged = formatDate(p.nickname_updated_at)
    if (nickChanged) lines.push(field("Ganti Nama", nickChanged))
    const usernameChanged = formatDate(p.username_updated_at)
    if (usernameChanged) lines.push(field("Ganti Username", usernameChanged))

    lines.push("", "Privasi")
    lines.push(field("Komentar", settingLabel(SETTING_ALL, p.commentSetting, "Tidak diketahui")))
    lines.push(field("Duet", settingLabel(SETTING_ALL, p.duetSetting, "Tidak diketahui")))
    lines.push(field("Stitch", settingLabel(SETTING_ALL, p.stitchSetting, "Tidak diketahui")))
    lines.push(field("Unduh Video", settingLabel(SETTING_ON, p.downloadSetting, "Dimatikan")))

    const body = lines.join("\n").trim().replaceAll("```", "'''")
    return `${CODE}\n${body}\n${CODE}`
}

const downloadAvatar = async (url) => {
    if (!url) return null
    try {
        const res = await fetch(url, {
            headers: {
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
                "Referer": "https://www.tiktok.com/",
            },
            signal: AbortSignal.timeout(15_000),
        })
        if (!res.ok) return null
        const type = res.headers.get("content-type") ?? ""
        if (type && !type.startsWith("image/")) return null
        const bytes = Buffer.from(await res.arrayBuffer())
        return bytes.length > 0 ? bytes : null
    } catch {
        return null
    }
}

plugin.execute = async (ctx) => {
    const { m, text } = ctx
    const input = String(text ?? "").trim()
    if (!input || /^(help|bantuan)$/i.test(input)) return await m.reply(USAGE)

    try { await m.react("🕒") } catch {}

    try {
        const profile = await fetchTikTokProfile(input)
        const caption = buildCaption(profile)
        const avatar = await downloadAvatar(profile.avatar)

        try { await m.react("✅") } catch {}
        return await m.reply(
            avatar
                ? { type: "image", media: avatar, mimetype: "image/jpeg", caption }
                : caption
        )
    } catch (error) {
        try { await m.react("❌") } catch {}
        return await m.reply(`❌ ${error?.message || error}`)
    }
}

export { buildCaption }
export default plugin
