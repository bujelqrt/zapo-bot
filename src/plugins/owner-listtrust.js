import {
    extractTrustTarget,
    getSenderIds,
    getTrustedCommands,
} from "../lib/trust.js"

/** @type {import("../type/plugin.js").PluginWA} */
const plugin = {
    name: "list trust",
    commands: ["listtrust", "trustlist"],
    categories: ["owner"],
}

plugin.execute = async ({ m, text, pluginManager }) => {
    const tokens = text?.trim().split(/\s+/).filter(Boolean) ?? []
    const target = extractTrustTarget(m, tokens)
    const identifiers = target ? [target] : getSenderIds(m)
    const commands = getTrustedCommands(identifiers)
    const label = target ?? m.pushName ?? identifiers[0]

    if (!commands.size) {
        return await m.reply(`⚠️ ${label} belum memiliki fitur yang di-trust.`)
    }

    const lines = [`*📋 Fitur Terpercaya untuk ${label}:*`, ""]
    for (const command of commands) {
        const targetPlugin = pluginManager.get(command)
        const aliases = targetPlugin?.commands?.slice(1) ?? []
        lines.push(`\`${command}\``)
        lines.push(`alias: ${aliases.length ? `_${aliases.join(", ")}_` : "-"}`)
        lines.push("")
    }

    return await m.reply(lines.join("\n").trim())
}

export default plugin
