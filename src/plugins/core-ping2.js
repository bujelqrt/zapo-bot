/** @type {import("../type/plugin.js").PluginWA} */
const plugin = {
    name: "ping 2",
    commands: ["p2"],
    categories: ["core"],
    options: {
        bypassPrefix: true
    }
}

plugin.execute = async (ctx) => {
    const start = Date.now()
    const msg = await ctx.m.reply('pong')
    const diff =  Date.now() - start

    await ctx.client.message.send(ctx.jid, `roundtrip ${diff} ms`, {
        editKey: {id: msg.id}
    })
}

export default plugin
