import { getImageMetadata, resizeImageKeepAspectRatio } from "../lib/image-processing.js"
import { createReadStream } from "fs"
import { rm } from "fs/promises"
import { streamToBuffer } from "../lib/utils.js"

const INLINE_THUMBNAIL = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAQAAAAnOwc2AAAADElEQVR4nGNgGG4AAADSAAFQmYCvAAAAAElFTkSuQmCC", "base64")

/** @type {import("../type/plugin.js").PluginWA} */
const plugin = {
    name: "create thumbnail",
    commands: ["ct"],
    categories: ["debug"]
}

plugin.execute = async (ctx) => {
    const { client, jid, text, m } = ctx

    if (!text) return await m.reply(`masukkan url`)
    const url = text?.trim()
    if (!url?.startsWith("http")) return await m.reply(`masukkan url yang valid`)

    // image upload
    const img = await getImageMetadata(url)
    const media = await client.message.upload(createReadStream(img.path), {
        type: 'thumbnail-link',
        mimetype: img.metadata.mediaType ?? 'image/jpeg'
    })


    // jpegThumbnailGenerate
    const stream = resizeImageKeepAspectRatio(createReadStream(img.path))
    let jpegThumbnail = await streamToBuffer(stream)

    await client.message.send(jid, {
        extendedTextMessage: {
            title: 'title',
            description: 'description',
            matchedText: 'https://example.com',
            text: `https://example.com` + `\n` + `your text goes here`,
            jpegThumbnail,

            thumbnailDirectPath: media.directPath,
            thumbnailEncSha256: media.fileEncSha256,
            thumbnailSha256: media.fileSha256,

            mediaKey: media.mediaKey,
            mediaKeyTimestamp: media.mediaKeyTimestamp,

            thumbnailHeight: img.metadata.height,
            thumbnailWidth: img.metadata.width,

            faviconMmsMetadata: {
                mediaKey: media.mediaKey,
                mediaKeyTimestamp: media.mediaKeyTimestamp,
                thumbnailDirectPath: media.directPath,
                thumbnailEncSha256: media.fileEncSha256,
                thumbnailSha256: media.fileSha256,

                thumbnailHeight: img.metadata.height,
                thumbnailWidth: img.metadata.width,

            }
        }
    })

    await rm(img.path)
}

export default plugin
