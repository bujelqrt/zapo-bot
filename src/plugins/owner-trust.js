import {
    addTrustedUser,
    extractTrustTarget,
    getCanonicalCommand,
    getSenderIds,
} from "../lib/trust.js"

/** @type {import("../type/plugin.js").PluginWA} */
const plugin = {
    name: "trust",
    commands: ["trust", "trustuser"],
    categories: ["owner"],
}

plugin.execute = async ({ client, jid, m, text, prefix, command, pluginManager }) => {
    const tokens = text?.trim().split(/\s+/).filter(Boolean) ?? []
    const featureName = tokens[0]?.replace(/^\./, "").toLowerCase()

    if (!featureName) {
        return await m.reply(
            `Format salah.\nGunakan: \`${prefix || ""}${command} <fitur> <@tag/reply/nomor>\`\nContoh: \`${prefix || ""}${command} menu 628xxx\``
        )
    }

    const targetPlugin = pluginManager.get(featureName)
    if (!targetPlugin) {
        return await m.reply(`❌ Fitur \`${featureName}\` tidak ditemukan.`)
    }

    const target = extractTrustTarget(m, tokens.slice(1))
    if (!target) {
        return await m.reply("❌ Target tidak terdeteksi. Reply pesan, mention, atau masukkan nomor.")
    }

    const canonical = getCanonicalCommand(targetPlugin)
    const added = addTrustedUser(target, canonical, getSenderIds(m)[0] ?? null)
    const label = `@${target.split("@")[0]}`

    const message = added
        ? `🔓 *Trust berhasil!*\n\n👤 *User:* ${label}\n🔧 *Fitur:* \`${canonical}\`\n\n📌 Berlaku di dalam grup saja.`
        : `⚠️ User ini sudah ter-trust untuk fitur \`${canonical}\`.`

    return await client.message.send(jid, message, {
        quote: m,
        mentions: [target],
    })
}

export default plugin
