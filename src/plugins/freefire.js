import * as ff from "../skrep/freefire.js"
import { spawn } from "node:child_process"
import { fileURLToPath } from "node:url"
import { dirname, join } from "node:path"

const LIKE_SCRIPT = join(dirname(fileURLToPath(import.meta.url)), "../skrep/freefire-like.cjs")

/** @type {import("../type/plugin.js").PluginWA} */
const plugin = {
    name: "free fire",
    commands: ["ff", "freefire", "ffstalk", "ffsearch", "fflike"],
    categories: ["stalk"],
}

const CODE = "```"
const USAGE = `${CODE}FREE FIRE

Usage:
  ff <accountId>           stalk pemain
  ff like <accountId>      kirim like ke pemain
  ff search <nama>         cari pemain (min 3 karakter)
  ff help${CODE}`

let cachedSession = null
let cachedAt = 0
const SESSION_TTL = 60 * 60 * 1000 // 1 jam

const createSessionWithRetry = async (attempts = 5) => {
    let lastErr
    for (let i = 0; i < attempts; i++) {
        try {
            const account = await ff.createAccount({ nickname: "Player" + Math.floor(Math.random() * 900000 + 100000), region: "IND" })
            if (account?.session?.serverUrl) return account.session
        } catch (e) {
            lastErr = e
        }
        await new Promise((r) => setTimeout(r, 1000))
    }
    throw lastErr || new Error("gagal membuat session")
}

const getSession = async (force = false) => {
    if (!force && cachedSession && Date.now() - cachedAt < SESSION_TTL) return cachedSession
    const session = await createSessionWithRetry()
    cachedSession = session
    cachedAt = Date.now()
    return cachedSession
}

const fmt = (v) => (v === null || v === undefined || v === "" ? "-" : v)

const fmtDate = (ts) => {
    if (!ts) return "-"
    const d = new Date(Number(ts) * 1000)
    if (Number.isNaN(d.getTime())) return String(ts)
    const dd = String(d.getDate()).padStart(2, "0")
    const mm = String(d.getMonth() + 1).padStart(2, "0")
    const yyyy = d.getFullYear()
    return `${dd}/${mm}/${yyyy}`
}

const formatStalk = (p) => {
    const lines = ["*Free Fire Player*", ""]
    lines.push(`- *Nickname:* ${fmt(p.nickname)}`)
    lines.push(`- *Account ID:* ${fmt(p.accountId)}`)
    lines.push(`- *Region:* ${fmt(p.region)}`)
    lines.push(`- *Level:* ${fmt(p.level)}`)
    lines.push(`- *Likes:* ${fmt(p.likes)}`)
    if (p.createdAt) lines.push(`- *Created At:* ${fmtDate(p.createdAt)}`)
    if (p.lastLoginAt) lines.push(`- *Last Login:* ${fmtDate(p.lastLoginAt)}`)
    if (p.signature) lines.push(`- *Signature:* ${p.signature}`)
    if (p.creditScore != null) lines.push(`- *Credit Score:* ${p.creditScore}`)
    if (p.releaseVersion) lines.push(`- *Release Version:* ${fmt(p.releaseVersion)}`)
    if (p.social?.gender != null) lines.push(`- *Gender:* ${fmt(p.social.gender)}`)
    if (p.social?.language) lines.push(`- *Language:* ${fmt(p.social.language)}`)
    if (p.profile?.avatarId != null) lines.push(`- *Avatar ID:* ${fmt(p.profile.avatarId)}`)
    if (p.clan) {
        lines.push("")
        lines.push("*Clan*")
        lines.push(`- *Name:* ${fmt(p.clan.name)}`)
        lines.push(`- *Clan ID:* ${fmt(p.clan.clanId)}`)
        if (p.clan.leaderId) lines.push(`- *Leader ID:* ${fmt(p.clan.leaderId)}`)
        if (p.clanLeader) lines.push(`- *Leader:* ${fmt(p.clanLeader.nickname)} (${p.clanLeader.accountId})`)
    }
    if (p.pet) {
        lines.push("")
        lines.push("*Pet*")
        lines.push(`- *Name:* ${fmt(p.pet.name)}`)
        lines.push(`- *Level:* ${fmt(p.pet.level)}`)
        lines.push(`- *Exp:* ${fmt(p.pet.exp)}`)
        if (p.pet.petId != null) lines.push(`- *Pet ID:* ${fmt(p.pet.petId)}`)
        if (p.pet.skillId != null) lines.push(`- *Skill ID:* ${fmt(p.pet.skillId)}`)
        if (p.pet.skinId != null) lines.push(`- *Skin ID:* ${fmt(p.pet.skinId)}`)
    }
    if (Array.isArray(p.modeStats) && p.modeStats.length) {
        lines.push("")
        lines.push("*Mode Stats*")
        for (const ms of p.modeStats.slice(0, 8)) {
            lines.push(`- Mode ${ms.mode}: ${ms.points} pts`)
        }
    }
    if (Array.isArray(p.mmr) && p.mmr.length) {
        lines.push("")
        lines.push("*MMR*")
        for (const m of p.mmr.slice(0, 8)) {
            lines.push(`- ${JSON.stringify(m)}`)
        }
    }
    if (p.profile?.clothes?.length) {
        lines.push("")
        lines.push(`*Outfit slots:* ${p.profile.clothes.length}`)
    }
    if (p.equipped?.length) {
        lines.push(`*Equipped:* ${p.equipped.length}`)
    }
    return lines.join("\n").trim()
}

const runLikeScript = (uid) => new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [LIKE_SCRIPT, "like", String(uid)], { cwd: process.cwd() })
    let stdout = ""
    let stderr = ""
    const timer = setTimeout(() => {
        try { child.kill("SIGKILL") } catch {}
        reject(new Error("like timeout (10 menit)"))
    }, 10 * 60 * 1000)
    child.stdout.on("data", (chunk) => { stdout += chunk.toString() })
    child.stderr.on("data", (chunk) => { stderr += chunk.toString() })
    child.on("error", (err) => { clearTimeout(timer); reject(err) })
    child.on("close", (code) => {
        clearTimeout(timer)
        if (code !== 0 && !stdout.trim()) {
            return reject(new Error((stderr || `exit ${code}`).trim().slice(0, 500)))
        }
        try {
            resolve(JSON.parse(stdout))
        } catch (e) {
            reject(new Error(`gagal parse output: ${(stderr || stdout).trim().slice(0, 500)}`))
        }
    })
})

const formatLike = (r) => {
    const lines = ["*Free Fire Like*", ""]
    if (r.nickname) lines.push(`- *Nickname:* ${r.nickname}`)
    lines.push(`- *Target UID:* ${r.target_uid}`)
    if (r.region) lines.push(`- *Region:* ${r.region}`)
    lines.push(`- *Attempted:* ${r.attempted ?? 0}`)
    lines.push(`- *Sent:* ${r.sent ?? 0}`)
    lines.push(`- *Failed:* ${r.failed ?? 0}`)
    if (r.rate_limited) lines.push(`- *Rate limited:* ${r.rate_limited}`)
    if (r.retries) lines.push(`- *Retries:* ${r.retries}`)
    if (r.likes_before != null || r.likes_after != null) {
        lines.push(`- *Likes:* ${r.likes_before ?? "-"} -> ${r.likes_after ?? "-"} (gained ${r.likes_gained ?? 0})`)
    }
    if (r.stopped_reason) lines.push(`- *Stopped:* ${r.stopped_reason}`)
    if (r.hint) lines.push(`- *Hint:* ${r.hint}`)
    if (r.reader_error) lines.push(`- *Reader error:* ${r.reader_error}`)
    lines.push("")
    lines.push(`eligible likers: ${r.eligible_likers ?? 0}, skipped expired: ${r.skipped_expired_tokens ?? 0}, not live: ${r.skipped_not_live ?? 0}, level: ${r.skipped_level ?? 0}, protected: ${r.skipped_protected ?? 0}, dead: ${r.skipped_dead ?? 0}, host mismatch: ${r.skipped_host_mismatch ?? 0}`)
    return lines.join("\n").trim()
}

plugin.execute = async (ctx) => {
    const { m, text, command } = ctx
    const invoked = String(command || "").toLowerCase()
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
        if (/^(search|cari)$/i.test(head)) {
            if (!arg || arg.length < 3) return await m.reply(USAGE)
            const session = await getSession()
            const results = await ff.search(arg, session)
            if (!results.length) return await fail(new Error(`tidak ditemukan: ${arg}`))
            const lines = ["*Free Fire Search*", "", ...results.slice(0, 10).map((r, i) => `${i + 1}. ${r.nickname || "-"} (${r.accountId}) - Lv${r.level ?? "-"}`)]
            return await finish(lines.join("\n"))
        }

        const likeTarget = /^(like)$/i.test(head) ? arg : (invoked === "fflike" ? input : null)
        if (likeTarget) {
            if (!likeTarget) return await m.reply(USAGE)
            try { await m.react("🔥") } catch {}
            const result = await runLikeScript(likeTarget)
            return await finish(formatLike(result))
        }


        const target = /^(stalk)$/i.test(head) ? arg : input
        if (!target) return await m.reply(USAGE)

        let session = await getSession()
        let profile
        try {
            profile = await ff.stalk(target, session)
        } catch (e) {
            // retry sekali dengan session baru
            cachedSession = null
            cachedAt = 0
            session = await getSession(true)
            profile = await ff.stalk(target, session)
        }
        if (!profile) return await fail(new Error(`tidak ditemukan: ${target}`))
        return await finish(formatStalk(profile))
    } catch (error) {
        // reset cache on auth failure
        if (/login|token|session|unauthor/i.test(String(error?.message || ""))) {
            cachedSession = null
            cachedAt = 0
        }
        return await fail(error)
    }
}

export default plugin