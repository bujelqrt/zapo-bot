import { formatBytes } from "../lib/utils.js"

/** @type {import("../type/plugin.js").PluginWA} */
const plugin = {
    name: "memory usage",
    commands: ["mem", "rss"],
    categories: ["core"]
}

plugin.execute = async (ctx) => {
    const { m } = ctx
    const print = Object.entries(process.memoryUsage())
        .map(([name, bytes]) => `${name} : ${formatBytes(bytes)}`)
        .join('\n')
    return await m.reply(print)
}

export default plugin