import { basename } from "path"
/**
 * @import {PluginWAParam, PluginWA} from "../type/plugin.js"
 */

/**
 * 
 * @param {PluginWAParam} ctx 
 * @param {PluginWA} plugin
 */

const sendPlugin = (ctx, plugin) => {
    const wam = ctx.q ?? ctx.m
    return ctx.client.message.send(ctx.jid, {
        type: 'document',
        media: plugin.path,
        mimetype: 'text/javascript',
        fileName: basename(plugin.path),
        caption: `ini plugin ${plugin.name} nya`
    }, { quote: wam.key })
}

export { sendPlugin }