const JID_RE = /^(\d+)(?::\d+)?@(s\.whatsapp\.net|lid)$/i

const parseJid = (value) => {
    const match = JID_RE.exec(String(value ?? "").trim())
    if (!match) return null
    const server = match[2].toLowerCase()
    return {
        user: match[1],
        server,
        jid: `${match[1]}@${server}`,
    }
}

const stripDevice = (value) => {
    const parsed = parseJid(value)
    return parsed ? parsed.jid : String(value ?? "").trim()
}

const cleanNumber = (value) => {
    let digits = String(value ?? "").replace(/\D/g, "")
    if (digits.startsWith("0")) digits = "62" + digits.slice(1)
    return digits
}

const getContextInfo = (m) => {
    return m?.message?.[m?.content]?.contextInfo ?? m?.message?.extendedTextMessage?.contextInfo
}

const getMentionedJids = (m) => {
    const mentioned = getContextInfo(m)?.mentionedJid
    return Array.isArray(mentioned) ? mentioned : []
}

const getQuotedParticipant = (m) => getContextInfo(m)?.participant ?? null

const formatNumber = (num) => {
    if (num.startsWith("62") && num.length >= 10) {
        if (num.length === 10) return `+62 ${num.slice(2, 5)}-${num.slice(5)}`
        if (num.length === 11) return `+62 ${num.slice(2, 5)}-${num.slice(5, 8)}-${num.slice(8)}`
        if (num.length === 12) return `+62 ${num.slice(2, 5)}-${num.slice(5, 9)}-${num.slice(9)}`
        return `+62 ${num.slice(2, 5)}-${num.slice(5, 9)}-${num.slice(9)}`
    }
    return `+${num}`
}

const getOperator = (num) => {
    if (!num.startsWith("62") || num.length < 5) return ""
    const prefix = num.slice(0, 5)

    switch (prefix) {
        case "62811":
        case "62812":
        case "62813":
        case "62821":
        case "62822":
        case "62823":
        case "62851":
        case "62852":
        case "62853":
            return "Telkomsel (by.U / simPATI / Halo)"
        case "62814":
        case "62815":
        case "62816":
        case "62855":
        case "62856":
        case "62857":
        case "62858":
            return "Indosat Ooredoo Hutchison (IM3)"
        case "62817":
        case "62818":
        case "62819":
        case "62859":
        case "62877":
        case "62878":
            return "XL Axiata"
        case "62831":
        case "62832":
        case "62833":
        case "62838":
            return "AXIS (XL Axiata)"
        case "62895":
        case "62896":
        case "62897":
        case "62898":
        case "62899":
            return "Tri / 3 (IOH)"
        case "62881":
        case "62882":
        case "62883":
        case "62884":
        case "62885":
        case "62886":
        case "62887":
        case "62888":
        case "62889":
            return "Smartfren"
        case "62828":
            return "Net1 Indonesia"
        default:
            return "Provider Seluler Indonesia"
    }
}

const getCountry = (num) => {
    if (num.startsWith("62")) return ["Indonesia (+62)", "🇮🇩"]
    if (num.startsWith("60")) return ["Malaysia (+60)", "🇲🇾"]
    if (num.startsWith("65")) return ["Singapura (+65)", "🇸🇬"]
    if (num.startsWith("66")) return ["Thailand (+66)", "🇹🇭"]
    if (num.startsWith("63")) return ["Filipina (+63)", "🇵🇭"]
    if (num.startsWith("1")) return ["Amerika Serikat / Kanada (+1)", "🇺🇸"]
    if (num.startsWith("44")) return ["Inggris Raya (+44)", "🇬🇧"]
    if (num.startsWith("81")) return ["Jepang (+81)", "🇯🇵"]
    if (num.startsWith("82")) return ["Korea Selatan (+82)", "🇰🇷"]
    if (num.startsWith("86")) return ["China (+86)", "🇨🇳"]
    if (num.startsWith("91")) return ["India (+91)", "🇮🇳"]
    if (num.startsWith("966")) return ["Arab Saudi (+966)", "🇸🇦"]
    if (num.startsWith("971")) return ["Uni Emirat Arab (+971)", "🇦🇪"]
    if (num.startsWith("7")) return ["Rusia / Kazakhstan (+7)", "🇷🇺"]
    if (num.startsWith("61")) return ["Australia (+61)", "🇦🇺"]
    if (num.startsWith("49")) return ["Jerman (+49)", "🇩🇪"]
    if (num.startsWith("33")) return ["Prancis (+33)", "🇫🇷"]
    if (num.startsWith("55")) return ["Brasil (+55)", "🇧🇷"]
    if (num.startsWith("90")) return ["Turki (+90)", "🇹🇷"]
    return ["Internasional", "🌐"]
}

const findMember = (groupMeta, candidates) => {
    if (!groupMeta?.participants?.length || candidates.size === 0) return null
    return (
        groupMeta.participants.find((participant) => {
            return [participant.jid, participant.phoneNumber, participant.lid]
                .filter(Boolean)
                .some((value) => candidates.has(stripDevice(value)))
        }) ?? null
    )
}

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

/** @type {import("../type/plugin.js").PluginWA} */
const plugin = {
    name: "stalk wa",
    commands: ["stalk", "infor", "whois", "stalkwa", "profile", "infowa"],
    categories: ["tools"],
}

plugin.execute = async (ctx) => {
    const { client, m, text, prefix, command } = ctx
    const chatJid = m.key.remoteJid
    const isGroup = Boolean(m.key.isGroup) || chatJid.endsWith("@g.us")
    const usage = [
        "*Cara Penggunaan:*",
        `- Reply pesan target: ${prefix ?? ""}${command}`,
        `- Tag pengguna: ${prefix ?? ""}${command} @user`,
        `- Masukkan nomor: ${prefix ?? ""}${command} 628xxxxxxxx`,
        `- Profil sendiri: ${prefix ?? ""}${command}`,
    ].join("\n")

    try {
        await client.presence.sendChatstate(chatJid, { state: "composing" })
    } catch {
        // typing indicator bukan hal wajib
    }

    const finish = async (payload) => {
        try {
            await client.presence.sendChatstate(chatJid, { state: "paused" })
        } catch {
            // abaikan
        }
        return await client.message.send(chatJid, payload, { quote: m })
    }

    const replyText = (body) => finish({ type: "text", text: body })

    const mentioned = getMentionedJids(m).map(parseJid).filter(Boolean)
    const raw = String(text ?? "").trim()

    let target = mentioned[0] ?? null
    let targetPN = null
    let targetLID = null
    let pushName = ""

    if (!target && raw) {
        if (/@(lid|s\.whatsapp\.net)/i.test(raw)) {
            target = parseJid(raw)
            if (!target) return await replyText("❌ JID tidak valid.\n\n" + usage)
        } else {
            const number = cleanNumber(raw)
            if (number.length < 8) return await replyText("❌ Format nomor tidak valid.\n\n" + usage)

            let result
            try {
                ;[result] = await client.profile.getLidsByPhoneNumbers([number])
            } catch (error) {
                return await replyText(`❌ Gagal memeriksa nomor di WhatsApp: ${error.message}`)
            }

            if (!result || result.invalid) {
                return await replyText(`❌ Nomor +${number} tidak valid.`)
            }
            if (result.status === "out") {
                return await replyText(`❌ Nomor +${number} tidak terdaftar di WhatsApp.`)
            }

            targetPN = parseJid(result.phoneJid)
            targetLID = parseJid(result.lidJid)
            target = targetPN ?? targetLID

            if (!target) {
                const fallback = cleanNumber(result.phoneJid ?? number)
                target = { user: fallback, server: "s.whatsapp.net", jid: `${fallback}@s.whatsapp.net` }
                targetPN = target
            }
        }
    }

    if (!target && getQuotedParticipant(m)) {
        target = parseJid(getQuotedParticipant(m))
        if (!target && !isGroup) target = parseJid(chatJid)
    }

    if (!target) {
        const selfIds = isGroup
            ? [m.key.participant, m.key.participantAlt]
            : [m.key.remoteJid, m.key.remoteJidAlt]
        const parsed = selfIds.map(parseJid).filter(Boolean)

        targetPN = parsed.find((jid) => jid.server === "s.whatsapp.net") ?? null
        targetLID = parsed.find((jid) => jid.server === "lid") ?? null
        target = targetPN ?? targetLID
        pushName = m.pushName ?? ""
    }

    if (!target) return await replyText("❌ Target tidak ditemukan.\n\n" + usage)

    if (!targetPN && target.server === "s.whatsapp.net") targetPN = target
    if (!targetLID && target.server === "lid") targetLID = target

    const groupMeta = isGroup
        ? await client.group.queryGroupMetadata(chatJid).catch(() => null)
        : null

    const candidates = new Set([target.jid, targetPN?.jid, targetLID?.jid].filter(Boolean))
    const member = findMember(groupMeta, candidates)

    if (member) {
        const memberJid = parseJid(member.jid)
        const pn = parseJid(member.phoneNumber) ?? (memberJid?.server === "s.whatsapp.net" ? memberJid : null)
        const lid = parseJid(member.lid) ?? (memberJid?.server === "lid" ? memberJid : null)

        targetPN = targetPN ?? pn
        targetLID = targetLID ?? lid
        pushName = pushName || member.displayName || ""
    }

    // kalau target dari mention/reply berupa LID, coba lengkapi dari data grup
    if (!targetPN && targetLID && groupMeta) {
        const pair = findMember(groupMeta, new Set([targetLID.jid]))
        const pn = parseJid(pair?.phoneNumber)
        if (pn) targetPN = pn
    }

    const queryJid = targetPN?.jid ?? target.jid

    const [profiles, picture, businessProfiles, verified] = await Promise.all([
        client.profile.getProfiles([queryJid]).catch(() => []),
        client.profile.getProfilePicture(queryJid, "image").catch(() => null),
        client.business.getBusinessProfile([queryJid]).catch(() => []),
        client.business.getVerifiedName(queryJid).catch(() => null),
    ])

    const profile = profiles.find((item) => stripDevice(item.jid) === queryJid) ?? profiles[0] ?? null
    const biz = businessProfiles.find((item) => stripDevice(item.jid) === queryJid) ?? businessProfiles[0] ?? null
    const bio = String(profile?.status ?? "").trim()

    const targetNumber = targetPN?.user ?? (target.server === "s.whatsapp.net" ? target.user : "")
    const isVerified = Boolean(verified?.name)
    const isBusiness = Boolean(biz) || isVerified

    const lines = ["*WhatsApp Profile Info*", ""]

    if (targetNumber) lines.push(`- *Tag:* @${targetNumber}`)
    else if (targetLID) lines.push(`- *Tag LID:* @${targetLID.user}`)
    else lines.push(`- *Tag JID:* @${target.user}`)

    if (pushName) lines.push(`- *Push Name:* ${pushName}`)
    if (member?.displayName && member.displayName !== pushName) {
        lines.push(`- *Nama Grup:* ${member.displayName}`)
    }

    if (targetNumber) {
        lines.push(`- *Nomor HP:* ${formatNumber(targetNumber)}`)
        lines.push(`- *JID Phone:* ${targetNumber}@s.whatsapp.net`)
    }
    if (targetLID) lines.push(`- *JID LID:* ${targetLID.jid}`)

    let accountType = "WhatsApp Standar (Personal)"
    if (isVerified) accountType = `WhatsApp Business (Terverifikasi ✅)${verified.name && verified.name !== pushName ? ` - ${verified.name}` : ""}`
    else if (isBusiness) accountType = "WhatsApp Business"
    lines.push(`- *Tipe Akun:* ${accountType}`)

    if (bio) lines.push(`- *Bio / About:* ${bio}`)

    if (targetNumber) {
        const [country, flag] = getCountry(targetNumber)
        const operator = getOperator(targetNumber)
        lines.push(`- *Negara:* ${flag} ${country}`)
        if (operator) lines.push(`- *Provider:* ${operator}`)
        lines.push(`- *Direct Chat:* https://wa.me/${targetNumber}`)
    }

    if (isGroup) {
        let role = "Anggota"
        if (member?.isSuperAdmin) role = "👑 Pembuat Grup / Super Admin"
        else if (member?.isAdmin) role = "🛡️ Admin Grup"
        else if (!member) role = "Bukan Anggota Grup"

        if (groupMeta?.subject) lines.push(`- *Grup:* ${groupMeta.subject} (Jabatan: ${role})`)
        else lines.push(`- *Jabatan Grup:* ${role}`)
    }

    if (biz) {
        lines.push("", "*Profil Bisnis*")

        const categories = (biz.categories ?? []).map((item) => item.name).filter(Boolean)
        if (categories.length > 0) lines.push(`- *Kategori:* ${categories.join(", ")}`)

        const description = String(biz.description ?? biz.profileOptions?.description ?? "").trim()
        if (description) lines.push(`- *Deskripsi:* ${description}`)
        if (biz.email) lines.push(`- *Email:* ${biz.email}`)
        if (biz.address) lines.push(`- *Alamat:* ${biz.address}`)

        const websites = (biz.websites ?? [])
            .map((item) => String(item.url ?? "").trim())
            .filter(Boolean)
            .sort()
        if (websites.length > 0) lines.push(`- *Website:* ${websites.join(", ")}`)

        if (biz.businessHours?.timezone) lines.push(`- *Zona Waktu:* ${biz.businessHours.timezone}`)
    }

    const report = lines.join("\n").trim()
    const mentionJid = targetNumber
        ? `${targetNumber}@s.whatsapp.net`
        : targetLID
            ? targetLID.jid
            : target.jid

    const image = picture?.url ? await downloadImage(picture.url) : null

    try {
        await client.presence.sendChatstate(chatJid, { state: "paused" }).catch(() => {})
        return await client.message.send(
            chatJid,
            image
                ? { type: "image", media: image, mimetype: "image/jpeg", caption: report }
                : { type: "text", text: report },
            { quote: m, mentions: [mentionJid] }
        )
    } catch (error) {
        return await client.message.send(chatJid, `❌ Gagal stalk profil: ${error.message}`, {
            quote: m,
        })
    }
}

export default plugin
