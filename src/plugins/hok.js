import * as hok from "../skrep/hok.js"

/** @type {import("../type/plugin.js").PluginWA} */
const plugin = {
    name: "honor of kings",
    commands: ["hok", "hokstalk", "hokplayer"],
    categories: ["stalk"],
}

const CODE = "```"
const USAGE = `${CODE}HONOR OF KINGS (HOK)

Usage:
  hok <nama/openid>            stalk pemain
  hok stalk <nama/openid>      stalk pemain
  hok search <query>           cari di direktori lokal
  hok player <openid>          profil camp pemain
  hok weekly <openid>          laporan mingguan
  hok refresh                  refresh direktori publik
  hok help${CODE}`

const downloadImage = async (url) => {
    if (!url) return null
    try {
        const res = await fetch(url, { signal: AbortSignal.timeout(15_000) })
        if (!res.ok) return null
        const type = res.headers.get("content-type") ?? ""
        if (type && !type.startsWith("image/")) return null
        const bytes = Buffer.from(await res.arrayBuffer())
        return bytes.length > 0 ? bytes : null
    } catch {
        return null
    }
}

const fetchCommunity = async (openid) => {
    try {
        const { session } = await hok.createSession()
        return await hok.getPlayer(openid, { session })
    } catch {
        return null
    }
}

const fmt = (v) => (v === null || v === undefined || v === "" || (typeof v === "number" && Number.isNaN(v)) ? "-" : v)

const formatCommunity = (data) => {
    if (!data) return ""
    const lines = ["", "*Community Data*"]
    if (data.entrance) {
        lines.push(`- *Has Weekly:* ${fmt(data.entrance.has_weekly)}`)
    }
    if (data.weekly?.overview) {
        const o = data.weekly.overview
        lines.push(`- *Total Matches:* ${fmt(o.total)}`)
        lines.push(`- *Avg Win Rate:* ${fmt(o.average_win_rate)}`)
        lines.push(`- *Avg Score:* ${fmt(o.average_score)}`)
        lines.push(`- *Highest Score:* ${fmt(o.highest_score)}`)
        lines.push(`- *Highest Kill:* ${fmt(o.highest_kill)}`)
        lines.push(`- *Highest Assists:* ${fmt(o.highest_assists)}`)
        if (o.brief_text) lines.push(`- *Brief:* ${o.brief_text}`)
    }
    if (data.honor && !data.honor.errmsg) {
        const h = data.honor
        lines.push(`- *Season Honor:* win ${fmt(h.win_rate)}, mvp ${fmt(h.mvp_times)}, legendary ${fmt(h.legendary_times)}`)
    }
    if (data.heroes) {
        const count = Array.isArray(data.heroes?.heroes) ? data.heroes.heroes.length : (Array.isArray(data.heroes) ? data.heroes.length : "-")
        lines.push(`- *Heroes:* ${count}`)
    }
    if (data.errors?.length) {
        lines.push(`- *Errors:* ${data.errors.map((e) => e.code || e.message).join(", ")}`)
    }
    return lines.join("\n")
}

const formatPlayer = (matched, profile) => {
    const id = profile?.identity || matched || {}
    const lines = ["*HOK Player*", ""]
    lines.push(`- *Nickname:* ${id.nickname || matched?.nickname || "-"}`)
    lines.push(`- *OpenID:* ${matched?.openid || profile?.openid || "-"}`)
    if (id.characName && id.characName !== id.nickname) lines.push(`- *Charac:* ${id.characName}`)
    if (id.regionIcon) lines.push(`- *Region Icon:* ${id.regionIcon}`)
    if (id.sources?.length) lines.push(`- *Sources:* ${id.sources.join(", ")}`)
    if (profile?.honor) {
        const h = profile.honor
        lines.push("")
        lines.push("*Honor*")
        if (h.honorTitle) lines.push(`- *Title:* ${h.honorTitle}`)
        if (h.rank != null) lines.push(`- *Rank:* ${h.rank} (title ${h.rankTitle ?? "-"})`)
        if (h.lane) lines.push(`- *Lane:* ${h.lane}`)
        if (h.location) lines.push(`- *Location:* ${h.location}`)
        if (h.heroId != null) lines.push(`- *Hero:* ${h.heroId}`)
    }
    if (profile?.clans?.length) {
        lines.push("")
        lines.push("*Clans*")
        for (const c of profile.clans.slice(0, 5)) {
            lines.push(`- ${c.name} (${c.memberCount}/${c.maxMemberCount})${c.location ? ` - ${c.location}` : ""}`)
        }
    }
    if (profile?.posts?.length) {
        lines.push("")
        lines.push("*Recent Posts*")
        for (const p of profile.posts.slice(0, 3)) {
            const text = p.text ? `: ${String(p.text).slice(0, 80)}` : ""
            lines.push(`- ${p.createdAt || "-"} | likes ${p.likes ?? 0}, comments ${p.comments ?? 0}${text}`)
        }
    }
    lines.push("")
    lines.push(`- *Posts:* ${profile?.posts?.length ?? 0}`)
    if (!profile?.honor) lines.push(`- *Honor:* -`)
    if (profile?.errors?.length) {
        lines.push(`- *Errors:* ${profile.errors.map((e) => e.code || e.message).join(", ")}`)
    }
    return lines.join("\n").trim()
}

const formatWeekly = (report) => {
    const o = report?.overview || {}
    const lines = ["*HOK Weekly Report*", ""]
    lines.push(`- *OpenID:* ${report?.openid || "-"}`)
    lines.push(`- *Zone:* ${report?.zoneId || "-"}`)
    lines.push(`- *Total Matches:* ${o.total ?? "-"}`)
    lines.push(`- *Avg Win Rate:* ${o.average_win_rate ?? "-"}`)
    lines.push(`- *Avg Score:* ${o.average_score ?? "-"}`)
    lines.push(`- *Highest Score:* ${o.highest_score ?? "-"}`)
    lines.push(`- *Highest Kill:* ${o.highest_kill ?? "-"}`)
    lines.push(`- *Highest Assists:* ${o.highest_assists ?? "-"}`)
    if (o.brief_text) lines.push(`- *Brief:* ${o.brief_text}`)
    if (Array.isArray(report?.heroes) && report.heroes.length) {
        lines.push("")
        lines.push("*Heroes:* " + report.heroes.length)
    }
    if (Array.isArray(report?.matches) && report.matches.length) {
        lines.push("*Matches:* " + report.matches.length)
    }
    return lines.join("\n").trim()
}

plugin.execute = async (ctx) => {
    const { client, m, text } = ctx
    const chatJid = m.key.remoteJid
    const input = String(text ?? "").trim()
    if (!input || /^(help|bantuan)$/i.test(input)) return await m.reply(USAGE)

    const tokens = input.split(/\s+/)
    const head = tokens[0]
    const arg = tokens.slice(1).join(" ").trim()

    try { await m.react("🕒") } catch {}

    const finish = async (payload) => {
        try { await m.react("✅") } catch {}
        return await m.reply(payload)
    }

    const fail = async (err) => {
        try { await m.react("❌") } catch {}
        return await m.reply(`❌ ${err?.message || err}`)
    }

    try {
        if (/^(stalk)$/i.test(head)) {
            if (!arg) return await m.reply(USAGE)
            const result = await hok.stalkPlayer(arg)
            if (!result.matched) {
                return await fail(new Error(`tidak ditemukan: ${arg}`))
            }
            const report = formatPlayer(result.matched, result.profile)
            const community = await fetchCommunity(result.matched?.openid || arg)
            const fullReport = community ? `${report}\n${formatCommunity(community)}` : report
            const avatar = result.profile?.identity?.avatar || result.matched?.avatar
            const img = await downloadImage(avatar)
            if (img) {
                try { await m.react("✅") } catch {}
                return await client.message.send(chatJid, { type: "image", media: img, mimetype: "image/jpeg", caption: fullReport }, { quote: m })
            }
            return await finish(fullReport)
        }

        if (/^(search|cari)$/i.test(head)) {
            if (!arg) return await m.reply(USAGE)
            const matches = await hok.findPlayers(arg, { limit: 10 })
            if (!matches.length) return await fail(new Error(`tidak ditemukan: ${arg}`))
            const lines = ["*HOK Search*", "", ...matches.slice(0, 10).map((p, i) => `${i + 1}. ${p.nickname || "-"} (${p.openid})`)]
            return await finish(lines.join("\n"))
        }

        if (/^(player|profil|profile)$/i.test(head)) {
            if (!arg) return await m.reply(USAGE)
            const profile = await hok.getCampPlayer(arg)
            const report = formatPlayer({ openid: arg, nickname: profile?.identity?.nickname }, profile)
            const community = await fetchCommunity(arg)
            const fullReport = community ? `${report}\n${formatCommunity(community)}` : report
            const avatar = profile?.identity?.avatar
            const img = await downloadImage(avatar)
            if (img) {
                try { await m.react("✅") } catch {}
                return await client.message.send(chatJid, { type: "image", media: img, mimetype: "image/jpeg", caption: fullReport }, { quote: m })
            }
            return await finish(fullReport)
        }

        if (/^(weekly|mingguan|report)$/i.test(head)) {
            if (!arg) return await m.reply(USAGE)
            const { session } = await hok.createSession()
            const report = await hok.getWeeklyReport({ openid: arg, session })
            return await finish(formatWeekly(report))
        }

        if (/^(refresh)$/i.test(head)) {
            const res = await hok.refreshDirectory({ leaderboardPages: 1, topicPages: 1 })
            return await finish(`direktori: ${res.before} -> ${res.after} (fetched ${res.fetched}, baru ${res.newPlayers})`)
        }

        // default: stalk whole input
        const result = await hok.stalkPlayer(input)
        if (!result.matched) return await fail(new Error(`tidak ditemukan: ${input}`))
        const report = formatPlayer(result.matched, result.profile)
        const community = await fetchCommunity(result.matched?.openid || input)
        const fullReport = community ? `${report}\n${formatCommunity(community)}` : report
        const avatar = result.profile?.identity?.avatar || result.matched?.avatar
        const img = await downloadImage(avatar)
        if (img) {
            try { await m.react("✅") } catch {}
            return await client.message.send(chatJid, { type: "image", media: img, mimetype: "image/jpeg", caption: fullReport }, { quote: m })
        }
        return await finish(fullReport)
    } catch (error) {
        return await fail(error)
    }
}

export default plugin