import * as mlbb from "../skrep/mlbb.js"

/** @type {import("../type/plugin.js").PluginWA} */
const plugin = {
    name: "mobile legends",
    commands: ["ml", "mlbb", "mlstalk"],
    categories: ["stalk"],
}

const CODE = "```"
const USAGE = `${CODE}MOBILE LEGENDS (MLBB)

Usage:
  ml <roleId (zoneId)>   stalk pemain
  ml help${CODE}`

const formatPlayer = (data) => {
    const p = data.profile || {}
    const s = data.stats || {}
    const lines = ["*MLBB Player*", ""]
    lines.push(`- *Name:* ${p.name || "-"}`)
    lines.push(`- *Role ID:* ${data.roleId ?? "-"}`)
    lines.push(`- *Zone ID:* ${data.zoneId ?? "-"}`)
    if (p.level != null) lines.push(`- *Level:* ${p.level}`)
    if (p.rank?.fullName) lines.push(`- *Rank:* ${p.rank.fullName}`)
    if (p.rankPoints != null) lines.push(`- *Rank Points:* ${p.rankPoints}`)
    if (p.highestRankPoints != null) lines.push(`- *Highest Rank Points:* ${p.highestRankPoints}`)
    if (p.signature) lines.push(`- *Signature:* ${p.signature}`)
    if (p.creditScore != null) lines.push(`- *Credit Score:* ${p.creditScore}`)
    if (p.likes != null) lines.push(`- *Likes:* ${p.likes}`)
    if (p.heroCount != null) lines.push(`- *Heroes:* ${p.heroCount}`)
    if (p.skinCount != null) lines.push(`- *Skins:* ${p.skinCount}`)
    if (p.collection) {
        lines.push(`- *Collection Level:* ${p.collection.level ?? "-"}`)
        lines.push(`- *Collection Points:* ${p.collection.points ?? "-"}`)
    }
    lines.push("")
    lines.push("*Career*")
    lines.push(`- *Total Matches:* ${s.totalMatches ?? "-"}`)
    lines.push(`- *Wins:* ${s.wins ?? "-"}`)
    lines.push(`- *Win Rate:* ${s.winRate ?? "-"}%`)
    lines.push(`- *MVP:* ${s.mvp ?? "-"}`)
    if (s.kills) {
        lines.push(`- *Double:* ${s.kills.double ?? 0}, *Triple:* ${s.kills.triple ?? 0}, *Quadra:* ${s.kills.quadra ?? 0}, *Penta:* ${s.kills.penta ?? 0}`)
    }
    if (s.avg?.kda != null) lines.push(`- *Avg KDA:* ${s.avg.kda}`)
    if (s.byType && Object.keys(s.byType).length) {
        lines.push("")
        lines.push("*By Mode*")
        for (const [k, v] of Object.entries(s.byType).slice(0, 5)) {
            lines.push(`- Mode ${k}: ${v.matches ?? 0} matches, ${v.wins ?? 0} wins`)
        }
    }
    if (data.errors && Object.keys(data.errors).length) {
        lines.push("")
        lines.push(`*Errors:* ${Object.values(data.errors).join(", ")}`)
    }
    return lines.join("\n").trim()
}

plugin.execute = async (ctx) => {
    const { m, text } = ctx
    const input = String(text ?? "").trim()
    if (!input || /^(help|bantuan)$/i.test(input)) return await m.reply(USAGE)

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
        const data = await mlbb.stalk(input)
        if (!data.profile) return await fail(new Error(`tidak ditemukan: ${input}`))
        return await finish(formatPlayer(data))
    } catch (error) {
        return await fail(error)
    }
}

export default plugin