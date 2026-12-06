/** @type {import("../type/plugin.js").PluginWA} */
const plugin = {
    name: "ping",
    commands: ["ping"],
    categories: ["core"],
    options: {
        bypassPrefix: true
    }
}

plugin.execute = async (ctx) => await ctx.m.reply(`pong`)

export default plugin