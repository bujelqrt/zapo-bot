import { exec } from "node:child_process"
import { promisify } from "node:util"

const sh = promisify(exec)
const MAX_REPLY = 3500

/** @type {import("../type/plugin.js").PluginWA} */
const plugin = {
    name: "shell",
    commands: ["$"],
    categories: ["core"],
    options: {
        bypassPrefix: true
    }
}

plugin.execute = async (ctx) => {
    const { m, text, client, jid } = ctx

    if (!text) {
        return await m.reply("Masukkan perintah shell.")
    }

    try {
        const { stdout, stderr } = await sh(text?.trim(), {
            windowsHide: true,
            maxBuffer: 20 * 1024 * 1024
        })

        const output = (stdout || stderr || "Done.").trim()

        if (output.length <= MAX_REPLY) {
            return await m.reply(output)
        }

        return await client.message.send(jid, {
            type: 'document',
            media:  Buffer.from(output),
            fileName: 'shell-output.txt',
            mimetype: 'text/plain'
        })


    } catch (err) {
        const output = `${err.stdout || ""}${err.stderr || err.message}`.trim()

        if (output.length <= MAX_REPLY) {
            return await m.reply(output)
        }

         return await client.message.send(jid, {
            type: 'document',
            media:  Buffer.from(output),
            fileName: 'shell-error.txt',
            mimetype: 'text/plain'
        })
    }
}

export default plugin