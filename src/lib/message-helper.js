import { WaClient } from "zapo-js"
/**
 * @import {PluginWAParam} from "../type/plugin.js"
 */

/**
 * fungsi mengirimkan pesan ke chat dengan quoted pesan asli
 * @param {PluginWAParam} ctx 
 * @param {string} text 
 * @throws {Error}
 */
export const reply = async (ctx, text) => {
    if (typeof text !== "string" || !text) throw Error(`param teks bukan string atau gak boleh kosong, ${typeof text} diterima`)
    return ctx.client.message.send(ctx.jid, text, { quote: ctx.event })
}

export const react = async (ctx, emoji) => {
    if (typeof emoji !== "string" || !emoji) throw Error(`param teks bukan string atau gak boleh kosong, ${typeof emoji} diterima`)
    return await ctx.client.message.send(ctx.jid, { type: 'reaction', emoji: emoji, target: ctx.event })
}