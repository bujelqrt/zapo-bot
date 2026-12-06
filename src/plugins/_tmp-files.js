/** @type {import("../type/plugin.js").PluginWA} */
const plugin = {
    name: "tmp files",
    commands: ["upcm"],
    categories: ["core"],
}

plugin.execute = async (ctx) => {
    const { m, q } = ctx
    const wam = q ?? m
    const result = await upload(await wam.download(), 'file.jpg')
    return await wam.reply(JSON.stringify(result, null, 2))
}

const upload = async (stream, filename = 'file') => {
    const boundary = `----NodeFormBoundary${crypto.randomUUID()}`

    const encoder = new TextEncoder()

    async function* multipart() {
        yield encoder.encode(
            `--${boundary}\r\n` +
            `Content-Disposition: form-data; name="file"; filename="${filename}"\r\n` +
            `Content-Type: application/octet-stream\r\n` +
            `\r\n`
        )

        // stream langsung masuk ke HTTP request
        for await (const chunk of stream) {
            yield chunk
        }

        yield encoder.encode(`\r\n--${boundary}--\r\n`)
    }

    const response = await fetch(
        'https://api.onlyfiles.com/v1/upload',
        {
            method: 'POST',
            headers: {
                'Content-Type': `multipart/form-data; boundary=${boundary}`
            },
            body: multipart(),
            duplex: 'half'
        }
    )

    if (!response.ok) {
        throw new Error(
            `${response.status} ${response.statusText} ${await response.text()}`
        )
    }

    return response.json()
}

export default plugin