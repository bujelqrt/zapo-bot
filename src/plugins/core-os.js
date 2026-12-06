import os from "node:os"
import { formatBytes } from "../lib/utils.js"

/** @type {import("../type/plugin.js").PluginWA} */
const plugin = {
    name: "os information",
    commands: ["os"],
    categories: ["core"],
    fileName: "core-os.js"
}

plugin.execute = async (ctx) => {
    const { m } = ctx

    const print = [
        `OS : ${os.type()} ${os.release()}`,
        `Platform : ${os.platform()}`,
        `Architecture : ${os.arch()}`,
        `Hostname : ${os.hostname()}`,
        `Kernel : ${os.version()}`,
        `Uptime : ${Math.floor(os.uptime() / 86400)}d ${Math.floor(os.uptime() / 3600) % 24}h ${Math.floor(os.uptime() / 60) % 60}m`,
        `CPU : ${os.cpus()[0]?.model ?? "Unknown"}`,
        `CPU Cores : ${os.cpus().length}`,
        `Total Memory : ${formatBytes(os.totalmem())}`,
        `Free Memory : ${formatBytes(os.freemem())}`
    ].join("\n")

    return await m.reply(print)
}

export default plugin
