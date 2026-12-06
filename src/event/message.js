/**
 * @import {WaClient, WaIncomingMessageEvent} from "zapo-js"
 * @import {PluginWAParam} from "../type/plugin.js"
 */

import { OWNER_PNS } from "../config.js"

import { isLocked } from "../lib/lock-state.js"
import { getUrlFromQuoted } from "../lib/fetch-util.js"
import { sendPlugin } from "../lib/send-plugin.js"
import {
    getCanonicalCommand,
    getSenderIds,
    isGroupEvent,
    isTrustedCommand,
} from "../lib/trust.js"
import { splitString } from "../lib/utils.js"

function platformCommandForUrl(url) {
    if (/play\.google\.com\/store\/apps/i.test(url)) return "getapp"
    if (/instagram\.com|instagr\.am/i.test(url)) return "ig"
    if (/tiktok\.com|vt\.tiktok\.com/i.test(url)) return "tt"
    if (/(^|\.)x\.com|twitter\.com/i.test(url)) return "x"
    if (/threads\.(?:com|net)/i.test(url)) return "threads"
    return ""
}

import { pluginManager } from "../manager/plugin.js"
import { prefixManager } from "../manager/prefix.js"
import { themeManager } from "../manager/theme.js"

import { mSerialize } from "../serialize/m.js"

/**
 * 
 * @param {WaClient} client 
 * @param {WaIncomingMessageEvent} event 
 * @returns {Promise<void>}
 */
const messageHandler = async (client, event) => {

    //Sconsole.log(event)

    const jid = event.key.remoteJid
    const senderIds = getSenderIds(event)
    const isOwner = Boolean(event.key?.fromMe) || senderIds.some((id) => OWNER_PNS.includes(id))
    const isGroup = isGroupEvent(event)

    // non-owner hanya boleh lewat trust di grup
    if (!isOwner && !isGroup) return
    if (event.offline) return

    const m = mSerialize(event, client)
    const q = m.q

    // prefix
    const prefixResolve = prefixManager.resolve(m?.text)

    // command
    const commandResolve = splitString(prefixResolve.string?.trimStart())

    const prefix = prefixResolve.prefix
    const command = commandResolve.first
    const text = commandResolve.rest?.trim()


    const plugin = pluginManager.get(command)
    if (plugin) {
        if (!prefixResolve.ok && !plugin?.options?.bypassPrefix) return

        const trusted = !isOwner && isGroup && isTrustedCommand(senderIds, getCanonicalCommand(plugin))
        if (!isOwner && !trusted) return

        if (isLocked() && plugin.name !== "lock") return

        try {
            /**@type {PluginWAParam} */
            const ctx = { client, event, pluginManager, jid, command, prefix, prefixManager, text, m, q, themeManager }

            if (text?.trim() === ".js") return await sendPlugin(ctx, plugin)

            return await plugin.execute(ctx)
        } catch (error) {
            console.log(error)
            return await client.message.send(jid, `💔 plugin fail\n${error.message}`, {
                quote: event
            })
        }
    }

    // auto-download ketika reply ke pesan yang berisi link supported (tanpa command)
    const quotedUrl = getUrlFromQuoted(q)
    const autoCmd = quotedUrl ? platformCommandForUrl(quotedUrl) : ""
    if (autoCmd && !command) {
        const autoPlugin = pluginManager.get(autoCmd)
        if (autoPlugin) {
            const trusted = !isOwner && isGroup && isTrustedCommand(senderIds, getCanonicalCommand(autoPlugin))
            if (isOwner || trusted) {
                if (!(isLocked() && autoPlugin.name !== "lock")) {
                    try {
                        const ctx = { client, event, pluginManager, jid, command: autoCmd, prefix, prefixManager, text: quotedUrl, m, q, themeManager }
                        return await autoPlugin.execute(ctx)
                    } catch (error) {
                        console.log(error)
                        return await client.message.send(jid, `💔 plugin fail\n${error.message}`, { quote: event })
                    }
                }
            }
        }
    }
}

export { messageHandler }

