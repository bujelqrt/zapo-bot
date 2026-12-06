import { trustedFeatureStmt } from "../database/table-trusted-feature.js"

const trustCache = new Map()

for (const { jid, command } of trustedFeatureStmt.selectAll.all()) {
    if (!trustCache.has(jid)) trustCache.set(jid, new Set())
    trustCache.get(jid).add(command)
}

export const getCanonicalCommand = (plugin) => plugin?.commands?.[0]

export const getChatJid = (event) => event?.key?.remoteJid

export const isGroupEvent = (event) => {
    const chat = getChatJid(event)
    return event?.key?.isGroup === true || Boolean(chat?.endsWith("@g.us"))
}

export const getSenderIds = (event) => {
    const key = event?.key
    const group = isGroupEvent(event)
    const values = group
        ? [key?.participant, key?.participantAlt]
        : [key?.remoteJid, key?.remoteJidAlt]

    return [...new Set(values.filter(Boolean))]
}

export const getContextInfo = (m) => {
    return m?.message?.[m?.content]?.contextInfo ?? m?.message?.extendedTextMessage?.contextInfo
}

export const getMentionedJids = (m) => {
    const mentioned = getContextInfo(m)?.mentionedJid
    return Array.isArray(mentioned) ? mentioned : []
}

export const getQuotedParticipant = (m) => getContextInfo(m)?.participant ?? null

export const normalizeTargetJid = (value) => {
    const raw = String(value ?? "").trim().replace(/^@/, "")
    if (!raw) return null

    const full = /^(\d+)@(s\.whatsapp\.net|lid)$/i.exec(raw)
    if (full) return `${full[1]}@${full[2].toLowerCase()}`

    if (raw.includes("@")) return null

    const digits = raw.replace(/\D/g, "")
    if (!digits) return null
    return `${digits}@s.whatsapp.net`
}

export const extractTrustTarget = (m, tokens = []) => {
    const candidates = []
    const push = (value) => {
        const jid = normalizeTargetJid(value)
        if (jid && !candidates.includes(jid)) candidates.push(jid)
    }

    push(getQuotedParticipant(m))
    for (const jid of getMentionedJids(m)) push(jid)
    for (const token of tokens) {
        if (token.startsWith("@")) continue
        push(token)
    }

    return candidates[0] ?? null
}

export const isTrustedCommand = (jids, command) => {
    if (!command) return false
    return jids.some((jid) => trustCache.get(jid)?.has(command))
}

export const addTrustedUser = (jid, command, addedBy = null) => {
    const added = trustedFeatureStmt.add.run({
        jid,
        command,
        added_by: addedBy,
    }).changes > 0

    if (!trustCache.has(jid)) trustCache.set(jid, new Set())
    trustCache.get(jid).add(command)
    return added
}

export const removeTrustedUser = (jid, command) => {
    const removed = trustedFeatureStmt.remove.run({ jid, command }).changes > 0
    const commands = trustCache.get(jid)
    if (commands?.delete(command) && commands.size === 0) trustCache.delete(jid)
    return removed
}

export const getTrustedCommands = (jids) => {
    const found = new Set()
    for (const jid of jids) {
        for (const command of trustCache.get(jid) ?? []) found.add(command)
    }
    return found
}
