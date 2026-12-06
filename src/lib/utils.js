import { Readable } from "node:stream"


export const nowSecond = () => {
    return Math.floor(Date.now() / 1000)
}

export const streamFromUrl = async (url) => {
    const response = await fetch(url)

    if (!response.ok) {
        throw new Error(`${response.status} ${response.statusText}\n${await response.text()}`)
    }

    if (!response.body) {
        throw new Error("response body is empty")
    }

    // download stream into file
    const stream = Readable.fromWeb(response.body)

    return stream
}


/**
 * Mengubah jumlah byte menjadi string yang mudah dibaca.
 *
 * @param {number} bytes
 * @param {number} decimals
 * @returns {string}
 */
export const formatBytes = (bytes, decimals = 2) => {
    if (bytes === 0) return "0 Bytes"

    const k = 1024
    const sizes = ["Bytes", "KB", "MB", "GB", "TB", "PB"]

    const i = Math.floor(Math.log(bytes) / Math.log(k))

    return `${parseFloat(
        (bytes / Math.pow(k, i)).toFixed(decimals)
    )} ${sizes[i]}`
}

/**
 * @param {Readable} stream
 * @returns {Promise<Buffer>}
 */
export const streamToBuffer = async (stream) => {
    const chunks = []

    for await (const chunk of stream) {
        chunks.push(chunk)
    }

    return Buffer.concat(chunks)
}

/**
 * @typedef {object} SplitStringOutput
 * @property {string|undefined} first
 * @property {string|undefined} rest
 */

/**
 * 
 * @param {string|undefined} input 
 * @returns {SplitStringOutput}
 */
export const splitString = (input) => {
    if (typeof input !== "string" || !input) return { first: undefined, rest: undefined }

    const spaceIndex = input.indexOf(" ")
    const enterIndex = input.indexOf("\n")

    if (spaceIndex === -1 && enterIndex === -1) {
        return {
            first: input,
            rest: undefined
        }
    } else if (enterIndex === -1) {
        return {
            first: input.substring(0, spaceIndex),
            rest: input.substring(spaceIndex)
        }
    } else if (spaceIndex === -1) {
        return {
            first: input.substring(0, enterIndex),
            rest: input.substring(enterIndex)
        }
    } else {
        if (enterIndex < spaceIndex) {
            return {
                first: input.substring(0, enterIndex),
                rest: input.substring(enterIndex)
            }
        } else {
            return {
                first: input.substring(0, spaceIndex),
                rest: input.substring(spaceIndex)
            }
        }
    }
}