
/**@type {import("../type/plugin.js").PluginWA} */
const plugin = {
    name: "menu",
    commands: ["menu"],
    categories: ["core"],
}

plugin.execute = async (ctx) => {
    const { client, jid, themeManager, text, m } = ctx

    const param = text?.trim()

    if (!param) {
        const config = themeManager.getConfig()
        return await client.message.send(jid, {
            extendedTextMessage: {
                ...config.theme_thumbnailLink?.extendedTextMessage,
                matchedText: config.theme_url,
                text: config.theme_url + "\n\n" + themeManager.getMainMenuText(),
                title: config.theme_title,
                description: config.theme_description,
                faviconMmsMetadata: config.theme_favicon?.extendedTextMessage
            }
        })
    }

    else if (param === "all") {
        return await client.message.send(jid, themeManager.getMenuAll())
    }

    else {
        const r = themeManager.getMenuCategory(param)
        if (r.error) return await m.reply(r.error)
        return await client.message.send(jid, r.data.text)
    }
}

export default plugin