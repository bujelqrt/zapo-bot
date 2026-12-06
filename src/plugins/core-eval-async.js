import util from "node:util"

/** @type {import("../type/plugin.js").PluginWA} */
const plugin = {
    name: "eval async",
    commands: ["!!"],
    categories: ["core"],
    options: {
        bypassPrefix: true
    }
}

plugin.execute = async (ctx) => {
    const code = ctx.text?.trimStart()
    console.log(code)
    if (!code) return await ctx.m.reply(`mana code js nya?`)
    const { client, jid, m, text, command, prefix, prefixManager, pluginManager, event, q } = ctx
    try {
        let result = await eval(`(async () => { ${code} })()`)
        if (typeof (result) !== 'string') result = util.inspect(result)
        const wam = q ?? m
        return await wam.reply(result)
    } catch (e) {
        console.log(e)
        return await m.reply(e.message)
    }
}

export default plugin