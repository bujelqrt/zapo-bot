import { isLocked, setLocked } from "../lib/lock-state.js"

const BOT_NAME = (process.env.BOT_NAME || "zapo").toLowerCase()

/** @type {import("../type/plugin.js").PluginWA} */
const plugin = {
    name: "lock",
    commands: ["lock", "unlock"],
    categories: ["owner"],
}

plugin.execute = async ({ m, command, prefix, text }) => {
    const action = command === "unlock" ? "unlock" : "lock"
    const keyword = text?.trim().split(/\s+/)[0]?.toLowerCase()

    if (keyword !== BOT_NAME) {
        const status = isLocked() ? "🔒 Locked" : "🔓 Unlocked"
        return await m.reply(
            `${status}\n\ngunakan \`${prefix || ""}lock ${BOT_NAME}\` atau \`${prefix || ""}unlock ${BOT_NAME}\` untuk mengubah status.`
        )
    }

    if (action === "lock") {
        if (isLocked()) return await m.reply("🔒 Bot sudah terkunci.")
        setLocked(true)
        return await m.reply("🔒 Bot dikunci.")
    }

    if (!isLocked()) return await m.reply("🔓 Bot sudah terbuka.")
    setLocked(false)
    return await m.reply("🔓 Bot dibuka.")
}

export default plugin
