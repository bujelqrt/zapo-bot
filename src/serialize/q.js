
import { getContentType, toUserJid, WaMediaTransferClient } from "zapo-js"
import { Readable } from "stream"

const waMediaTransfer = new WaMediaTransferClient()
/**
 * @import {WaIncomingMessageEvent, proto, WaClient} from "zapo-js"
 * @import {MSerialize} from "./m.js"
 */

/**
 * @typedef {WaIncomingMessageEvent & {
 * client: WaClient
 * content: ReturnType <typeof getContentType>
 * text: string|undefined
 * reply: typeof reply,
 * download: typeof download,
 * react: typeof react,
 * }} QSerialize
 */

/**
 * 
 * @this {MSerialize}
 * @returns {QSerialize|undefined}
 */

function qSerialize() {
    if (!this?.message?.[this.content]?.contextInfo?.quotedMessage) return undefined

    /**@type {WaIncomingMessageEvent['message']} */
    const message = this.message[this.content].contextInfo.quotedMessage

    /**@type {proto.ContextInfo} */
    const contextInfo = this.message[this.content].contextInfo

    /**@type {WaIncomingMessageEvent['key']} */
    const key = {
        remoteJid: this.key.remoteJid,
        participant: contextInfo.participant,
        id: contextInfo.stanzaId,
        fromMe: contextInfo.participant === toUserJid(this.client.auth?.getCurrentCredentials()?.meLid)
    }
    const content = getContentType(message)

    const mClient = this.client
    const q = {
        key,
        message,
        content,
        reply,
        react,
        download
    }

    q.text =
        message?.[content]?.text ??
        message?.conversation ??
        message?.[content]?.caption

    Object.defineProperty(q, "client", {
        enumerable: false,
        get() { return mClient }
    })

    return q
}

/**
 * @this {QSerialize}
 * @param {string} text 
 */
function reply(text) {
    return this.client.message.send(this.key.remoteJid, text, {
        quote: this
    })
}

/**
 * @this {QSerialize}
 * @param {"bytes"} [dataType] 
 */
async function download(dataType) {
    // BYTES
    if (dataType === "bytes") {
        if (this?.content === "extendedTextMessage") {
            if (this?.message?.extendedTextMessage?.mediaKey) {
                const etm = this.message.extendedTextMessage
                try {
                    const bytes = await waMediaTransfer.downloadAndDecrypt({
                        mediaType: 'thumbnail-link',
                        mediaKey: etm.mediaKey,
                        directPath: etm.thumbnailDirectPath,
                        fileEncSha256: etm.thumbnailEncSha256,
                        fileSha256: etm.thumbnailSha256
                    })
                    return bytes
                } catch (error) {
                    if (error.message === "media MAC mismatch") {
                        console.log(error.message + 'mencoba mediatype image')
                        const bytes = await waMediaTransfer.downloadAndDecrypt({
                            mediaType: 'image',
                            mediaKey: etm.mediaKey,
                            directPath: etm.thumbnailDirectPath,
                            fileEncSha256: etm.thumbnailEncSha256,
                            fileSha256: etm.thumbnailSha256
                        })
                        return bytes
                    } else {
                        throw error
                    }
                }
            }

            else if (this?.message?.extendedTextMessage?.jpegThumbnail) {
                const bytes = this?.message?.extendedTextMessage?.jpegThumbnail
                return Buffer.from(bytes)
            }

            else {
                const bytes = await this.client.message.downloadBytes(this.message)
                return bytes
            }
        }
        else {
            const bytes = await this.client.message.downloadBytes(this.message)
            console.log(bytes)
            return bytes
        }
    }

    // STREAM
    else {
        if (this?.content === "extendedTextMessage") {
            if (this?.message?.extendedTextMessage?.mediaKey) {
                const etm = this.message.extendedTextMessage
                try {
                    const result = await waMediaTransfer.downloadAndDecryptStream({
                        mediaType: 'thumbnail-link',
                        mediaKey: etm.mediaKey,
                        directPath: etm.thumbnailDirectPath,
                        fileEncSha256: etm.thumbnailEncSha256,
                        fileSha256: etm.thumbnailSha256
                    })
                    return result.plaintext
                } catch (error) {
                    if (error.message === "media MAC mismatch") {
                        console.log(error.message + 'mencoba mediatype image')
                        const result = await waMediaTransfer.downloadAndDecryptStream({
                            mediaType: 'image',
                            mediaKey: etm.mediaKey,
                            directPath: etm.thumbnailDirectPath,
                            fileEncSha256: etm.thumbnailEncSha256,
                            fileSha256: etm.thumbnailSha256
                        })
                        return result.plaintext
                    } else {
                        throw error
                    }
                }
            }

            else if (this?.message?.extendedTextMessage?.jpegThumbnail) {
                const bytes = this?.message?.extendedTextMessage?.jpegThumbnail
                return Readable.from([bytes])
            }

            else {
                const bytes = await this.client.message.download(this.message)
                return bytes
            }
        }
        else if (this?.content === "groupStatusMessageV2") {
            return this.client.message.download(this.message.groupStatusMessageV2.message)
        }
        else {
            return this.client.message.download(this.message)
        }
    }
}

/**
 * @this {QSerialize}
 * @param {text} emoji 
 */
function react(emoji) {
    return this.client.message.send(this.key.remoteJid, {
        type: "reaction",
        target: this.key,
        emoji
    })
}

export { qSerialize }