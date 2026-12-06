import { randomUUIDv7 } from "node:crypto"
import { mkdir, stat, writeFile, rename, rm } from "node:fs/promises"
import { Readable } from "node:stream"
import sharp from "sharp"
import { fileTypeFromFile } from "file-type"

const TEMP_PATH = './.temp/'

export const getImageMetadata = async (url) => {
    try {
        const response = await fetch(url)

        if (!response.ok) {
            throw new Error(`${response.status} ${response.statusText}\n${await response.text()}`)
        }

        if (!response.body) {
            throw new Error("response body is empty")
        }

        // download stream into file
        const stream = Readable.fromWeb(response.body)
        await mkdir(TEMP_PATH, { recursive: true })
        const oldPath = TEMP_PATH + randomUUIDv7()
        await writeFile(oldPath, stream)

        // rename file with extension (.bin for fallback)
        const fileType = await fileTypeFromFile(oldPath)
        const newPath = oldPath + '.' + (fileType?.ext ?? 'bin')
        await rename(oldPath, newPath)

        // get image / file metadata
        const metadata = await sharp(newPath).metadata()
        const fileStat = await stat(newPath)
        const path = newPath

        const result = {
            metadata,
            fileStat,
            fileType,
            path
        }

        return result

    } catch (e) {
        console.error(e)
        return undefined
    }
}

/**
 * 
 * @param {Readable} stream
 * @throws {Error} 
 */
export const resolveImage = async (stream) => {

    await mkdir(TEMP_PATH, { recursive: true })
    const oldPath = TEMP_PATH + randomUUIDv7()
    await writeFile(oldPath, stream)

    // rename file with extension (.bin for fallback)
    const fileType = await fileTypeFromFile(oldPath)
    if (!fileType) {
        await rm(oldPath)
        throw Error(`unknown filetype`)
    }

    const newPath = oldPath + '.' + fileType.ext
    await rename(oldPath, newPath)

    console.log(newPath)

    // get image / file metadata
    const metadata = await sharp(newPath).metadata()
    const fileStat = await stat(newPath)
    const path = newPath

    const result = {
        metadata,
        fileStat,
        fileType,
        path
    }

    return result
}

/**
 * resize fit gambar, gaada letterbox, di kasih space transparan, stream only
 * @param {import('stream').Readable} stream
 * @param {number} size
 */
export function resizeImageBox(stream, size = 48) {
    return stream.pipe(
        sharp()
            .resize(size, size, {
                fit: 'contain',
                position: 'centre',
                background: {
                    r: 0,
                    g: 0,
                    b: 0,
                    alpha: 0,
                },
            })
            .png()
    );
}

/**
 * Resize gambar dengan batas maksimal sisi terpanjang.
 * Tidak ada letterbox / transparan.
 * Stream only.
 *
 * @param {import('stream').Readable} stream
 * @param {number} size
 */
export function resizeImageKeepAspectRatio(stream, size = 48) {
    return stream.pipe(
        sharp()
            .resize({
                width: size,
                height: size,
                fit: 'inside',
                withoutEnlargement: true,
            })
            .jpeg()
    );
}