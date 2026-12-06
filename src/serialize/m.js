import { downloadMediaMessage, getContentType, proto, WaMediaTransferClient } from "zapo-js"
import { qSerialize } from "./q.js"

const waMediaTransfer = new WaMediaTransferClient()

/**
 * @import {WaIncomingMessageEvent, WaClient} from "zapo-js"
 */

/**
 * @typedef {WaIncomingMessageEvent & {
 * client: WaClient
 * text: string
 * content: ReturnType <typeof getContentType>
 * reply: typeof reply
 * download: typeof download
 * react: typeof react
 * q: ReturnType <typeof qSerialize>
 * }} MSerialize
 */

/**
 * 
 * @param {WaIncomingMessageEvent} event 
 * @param {WaClient} client 
 * @returns {MSerialize}
 */
const mSerialize = (event, client) => {

    /**@type {MSerialize} */
    const m = {
        ...event,
        content: getContentType(event?.message),
        reply,
        download,
        react
    }

    Object.defineProperty(m, "client", {
        enumerable: false,
        get() { return client }
    })

    m.text =
    event?.message?.[m.content]?.text ??
    event?.message?.conversation ??
    event?.message?.[m.content]?.caption

    m.q = qSerialize.call(m)

    return m
}

/**
 * @this {MSerialize}
 * @param {string} text 
 */
function reply(text) {
    return this.client.message.send(this.key.remoteJid, text, {
        quote: this
    })
}

/**
 * @this {MSerialize}
 * @param {"buffer"} [dataType] 
 */
async function download(dataType) {
    if (this?.content === "extendedTextMessage" && this?.message?.extendedTextMessage?.mediaKey) {
        const etm = this.message.extendedTextMessage
        if (dataType === "buffer") {
            const bytes = await waMediaTransfer.downloadAndDecrypt({
                mediaType: 'thumbnail-link',
                mediaKey: etm.mediaKey,
                directPath: etm.thumbnailDirectPath,
                fileEncSha256: etm.thumbnailEncSha256,
                fileSha256: etm.thumbnailSha256
            })
            return Buffer.from(bytes)
        }
        const { plaintext } = await waMediaTransfer.downloadAndDecryptStream({
            mediaType: 'thumbnail-link',
            mediaKey: etm.mediaKey,
            directPath: etm.thumbnailDirectPath,
            fileEncSha256: etm.thumbnailEncSha256,
            fileSha256: etm.thumbnailSha256
        })
        return plaintext
    }

    if (dataType === "buffer") {
        const bytes = await this.client.message.downloadBytes(this)
        return Buffer.from(bytes)
    }
    return this.client.message.download(this)
}

/**
 * @this {MSerialize}
 * @param {text} emoji 
 */
function react(emoji) {
    return this.client.message.send(this.key.remoteJid, {
        type: "reaction",
        target: this,
        emoji
    })
}

export { mSerialize }