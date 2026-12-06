/**
 * @import {WaClient, WaIncomingMessageEvent} from "zapo-js"
 * @import {pluginManager} from "../manager/plugin.js"
 * @import {prefixManager, PrefixResolve} from "../manager/prefix.js"
 * @import {themeManager} from "../manager/theme.js"
 * @import {SplitStringOutput} from "../lib/utils.js"
 * @import {MSerialize} "../serialize/m.js"
 * @import {QSerialize} "../serialize/q.js"
 */

/**
 * @typedef {object} PluginWA
 * @property {string} name plugin name
 * @property {string[]} commands plugin command
 * @property {string[]} categories plugin kategori
 * @property {string} path absolute path plugin
 * @property {PluginWAExecute} execute async function return promise any dengan param PluginWAParam
 * @property {PluginWAOptions} [options]
 */

/**
 * @typedef {object} PluginWAParam
 * @property {WaClient} client
 * @property {WaIncomingMessageEvent} event
 * @property {string} jid
 * @property {typeof pluginManager} pluginManager
 * @property {typeof prefixManager} prefixManager
 * @property {typeof themeManager} themeManager
 * @property {PrefixResolve["prefix"]} prefix
 * @property {SplitStringOutput["first"]} command
 * @property {SplitStringOutput["rest"]} text
 * @property {MSerialize} m
 * @property {QSerialize} [q]
 */

/**
 * @callback PluginWAExecute
 * @param {PluginWAParam} ctx
 * @returns {Promise <any>}
 */

/**
 * @typedef {object} PluginWAOptions
 * @property {boolean} [bypassPrefix]
 */

export { }