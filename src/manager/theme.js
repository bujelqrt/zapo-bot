/**
 * @import {CommonResponse} from "../type/common.js
 */

import { createReadStream } from "node:fs"
import { Readable } from "node:stream"
import { resizeImageKeepAspectRatio, resizeImageBox } from "../lib/image-processing.js"
import { streamToBuffer } from "../lib/utils.js"

import { mkdir, rename, rm, readFile } from "node:fs/promises"
import { WaClient, proto } from "zapo-js"
import { configStmt } from "../database/table-config.js"
import { resolveImage } from "../lib/image-processing.js"
import { pluginManager } from "./plugin.js"


/**
 * @typedef {object} CategoryResult
 * @property {string} text
 * @property {string[]} commands
 */

// /**
// * @typedef {object} ThemeConfig
// * @property {string} url
// * @property {string} title
// * @property {string} description
// * @property {string} commandRows
// * @property {string} categoryRows
// */




class ThemeManager {

    /**@type {string[]} */
    #categoriesArray = []

    /**@type {string} */
    #mainMenuText = ''

    /**@type {string} */
    #allMenuText = ''

    /**@type {Map<string, CategoryResult}>} */
    #categoriesMap = new Map()

    // default value for config
    #config = {
        theme_url: `https://github.com/WolfyFlutter`,
        theme_title: `Angelina Bot`,
        theme_description: `with zapo`,
        theme_commandRows: `  ▸  @commands [@name]`,
        theme_categoryRows: `▨  *@category*`,

        /**@type {proto.Message | undefined} */
        theme_thumbnailLink: undefined,

        /**@type {proto.Message | undefined} */
        theme_favicon: undefined
    }

    #readConfigFromDB = () => {
        // config load
        const dbr = configStmt.getAllRows.all()
        const rows = dbr.filter(row => row.key.startsWith('theme'))
        for (const row of rows) {
            if (row.key === "theme_thumbnailLink" || row.key === "theme_favicon") {
                if (!row.value) continue
                const buffer = Buffer.from(row.value, 'base64url')
                this.#config[row.key] = proto.Message.decode(buffer)
            } else {
                this.#config[row.key] = row.value
            }
        }
    }

    #cleanup = () => {
        this.#categoriesArray.length = 0
        this.#mainMenuText = ''
        this.#categoriesMap.clear()
        this.#allMenuText = ''
    }

    rebuildMenu = () => {
        this.#cleanup()
        this.#readConfigFromDB()

        pluginManager.array.map(plugin => {
            const command = plugin.commands.sort((a, b) => a.localeCompare(b)).join(', ')
            const name = plugin.name

            // dekor row disini, menu <categories>
            const normalizedRow = this.#config.theme_commandRows.replaceAll('@commands', command).replaceAll('@name', name).replaceAll('@enter', '\n')
            return { normalizedRow, plugin }
        })
            .forEach(v => {
                for (const category of v.plugin.categories ?? []) {
                    const arr = this.#categoriesMap.get(category)
                    if (!arr) this.#categoriesMap.set(category, {
                        normalizedRows: [],
                        commands: []
                    })
                    this.#categoriesMap.get(category).normalizedRows.push(v.normalizedRow)
                    for (const command of v.plugin.commands) {
                        this.#categoriesMap.get(category).commands.push(command)
                    }
                }
            })

        this.#categoriesArray = this.#categoriesMap.keys()
            .toArray()
            .sort((a, b) => a.localeCompare(b))

        this.#categoriesArray
            .forEach(category => {
                const normalizedRows = this.#categoriesMap.get(category).normalizedRows
                    .sort((a, b) => a.localeCompare(b))
                    .join('\n')
                // dekorasi disini juga, command menu <category>
                const done = `${this.#config.theme_categoryRows}\n${normalizedRows}`.replaceAll(`@category`, category)
                this.#categoriesMap.get(category).text = done

                // dekorasi disini, comand menu all
                this.#allMenuText += `${done}\n\n` //category + "\n" + normalizedRows + "\n\n"
                delete this.#categoriesMap.get(category).normalizedRows
            })

        this.#allMenuText = this.#allMenuText.trimEnd()

        // dekor disini, command menu
        this.#mainMenuText = `daftar kategori menu\n${this.#categoriesArray.map(v => `${this.#config.theme_categoryRows.replaceAll(`@category`, v)}`).join('\n')}`


    }

    ensureJpegThumbnail = async () => {
        if (!this.#config?.theme_thumbnailLink?.extendedTextMessage?.jpegThumbnail) {
            await this.useDefaultThumbnail()
        }
    }

    getConfig = () => this.#config


    /**
     * 
     * @param {string} userInput
     * @returns {CommonResponse<CategoryResult>} 
     */
    getMenuCategory = (userInput) => {
        const paramType = typeof userInput
        if (paramType !== "string" || userInput.length === 0) return { error: `param harus tipe string dan gak boleh kosong. diterima ${paramType}` }
        const category = this.#categoriesMap.get(userInput)
        if (!category) return { error: `category \`${userInput}\` tidak ditemukan` }
        return { data: category }
    }
    getMainMenuText = () => this.#mainMenuText
    getMenuAll = () => this.#allMenuText

    /**
     * 
     * @param {string} url 
     * @returns {CommonResponse<string>}
     */
    updateUrl = (url) => {
        const urlType = typeof url
        if (urlType !== 'string') return { error: `url harus string, ${urlType} diterima` }
        const urlTrim = url.trim()
        if (!/^https?:\/\/.+\..+/.test(urlTrim)) return { error: `invalid url` }
        if (this.#config.theme_url === urlTrim) return { error: `url sama. nothing change` }
        const dbr = configStmt.editRow.get({ key: 'theme_url', value: urlTrim })
        this.#config.theme_url = dbr.value
        return { data: `url berhasil di update` }
    }

    /**
     * 
     * @param {string} string 
     * @returns {CommonResponse <string>}
     */
    updateTitle = (string) => {
        const stringType = typeof string
        if (stringType !== "string") return { error: `tipe data harus string, ${stringType} diterima` }
        if (string.length === 0 && !this.#config.theme_description) return { error: `tidak bisa clear title karena description kosong.` }
        if (this.#config.theme_title === string) return { error: `title ${this.#config.theme_title ? `sama` : `sudah clear`}. nothing change` }
        const dbr = configStmt.editRow.get({ key: 'theme_title', value: string })
        this.#config.theme_title = dbr.value
        if (!string) return { data: `title berhasil di hapus` }
        return { data: `title berhasil diubah menjadi [${string}]` }
    }

    /**
    * 
    * @param {string} string 
    * @returns {CommonResponse <string>}
    */
    updateDescription = (string) => {
        const stringType = typeof string
        if (stringType !== "string") return { error: `tipe data harus string, ${stringType} diterima` }
        if (string.length === 0 && !this.#config.theme_title) return { error: `tidak bisa clear description karena title kosong` }
        if (this.#config.theme_description === string) return { error: `title ${this.#config.theme_description ? `sama` : `sudah clear`}. nothing change` }
        const dbr = configStmt.editRow.get({ key: 'theme_description', value: string })
        this.#config.theme_description = dbr.value
        if (!string) return { data: `description berhasil di hapus` }
        return { data: `description berhasil diubah menjadi [${string}]` }
    }

    /**
     * 
     * @param {string} string 
     * @returns {CommonResponse<string>}
     */
    updateCommandRows = (string) => {
        const stringType = typeof string
        if (stringType !== "string") return { error: `param type harus string, ${stringType} diterima` }
        if (!/@name|@commands/gms.test(string)) return { error: `wajib ada keyword \`@commands\` atau \`@name\`, posisi bebas` }
        if (this.#config.theme_commandRows === string) return { error: `command rows sama, nothing change` }
        const dbr = configStmt.editRow.get({
            key: 'theme_commandRows',
            value: string
        })

        this.#config.theme_commandRows = dbr.value
        this.rebuildMenu()
        return { data: `berhasil` }
    }

    updateCategoryRows = (string) => {
        const stringType = typeof string
        if (stringType !== "string") return { error: `param type harus string, ${stringType} diterima` }
        if (!/@category/gms.test(string)) return { error: `wajib ada keyword \`@category\`, posisi bebas` }
        if (this.#config.theme_categoryRows === string) return { error: `category rows sama. nothing change` }
        const dbr = configStmt.editRow.get({
            key: 'theme_categoryRows',
            value: string
        })

        this.#config.theme_categoryRows = dbr.value
        this.rebuildMenu()
        return { data: `berhasil` }
    }

    /**
     * @param {WaClient} client
     * @param {Readable} stream 
     * @returns {Promise<CommonResponse <string>}
     */
    updateThumbnail = async (client, stream) => {
        let path
        try {
            const img = await resolveImage(stream)
            path = img.path

            const media = await client.message.upload(createReadStream(img.path), {
                type: 'thumbnail-link',
                mimetype: img.metadata.mediaType
            })
            const jpegThumbnailStream = resizeImageKeepAspectRatio(createReadStream(img.path), 50)
            const jpegThumbnail = await streamToBuffer(jpegThumbnailStream)

            const result = {
                thumbnailDirectPath: media.directPath,
                thumbnailEncSha256: media.fileEncSha256,
                thumbnailSha256: media.fileSha256,
                mediaKey: media.mediaKey,
                mediaKeyTimestamp: media.mediaKeyTimestamp,
                thumbnailHeight: img.metadata.height,
                thumbnailWidth: img.metadata.width,
                jpegThumbnail,
            }
            const protoMessage = new proto.Message({ extendedTextMessage: result })
            const binary = proto.Message.encode(protoMessage).finish()
            const b64url = Buffer.from(binary).toString('base64url')
            const dbr = configStmt.editRow.get({
                key: `theme_thumbnailLink`,
                value: b64url
            })
            const buffer = Buffer.from(dbr.value, 'base64url')
            this.#config[dbr.key] = proto.Message.decode(buffer)
            await mkdir('./data', { recursive: true })
            await rename(img.path, './data/thumbnail.' + img.fileType.ext)
            return { data: `berhasil memperbarui thumbnail link` }
        } catch (error) {
            console.error(error)
            if (path) await rm(path, { force: true })
            return { error: error.message }
        }

    }


    /**
     * @param {WaClient} client
     * @param {Readable} stream 
     * @returns {Promise<CommonResponse <string>>}
     */
    updateFavicon = async (client, stream) => {
        let path
        try {
            const downscaleImage = resizeImageBox(stream)
            const img = await resolveImage(downscaleImage)
            path = img.path

            const media = await client.message.upload(createReadStream(img.path), {
                type: 'thumbnail-link',
                mimetype: img.metadata.mediaType
            })

            const result = {
                thumbnailDirectPath: media.directPath,
                thumbnailEncSha256: media.fileEncSha256,
                thumbnailSha256: media.fileSha256,
                mediaKey: media.mediaKey,
                mediaKeyTimestamp: media.mediaKeyTimestamp,
                thumbnailHeight: img.metadata.height,
                thumbnailWidth: img.metadata.width,
            }
            const protoMessage = new proto.Message({ extendedTextMessage: result })
            const binary = proto.Message.encode(protoMessage).finish()
            const b64url = Buffer.from(binary).toString('base64url')
            const dbr = configStmt.editRow.get({
                key: `theme_favicon`,
                value: b64url
            })
            const buffer = Buffer.from(dbr.value, 'base64url')
            this.#config[dbr.key] = proto.Message.decode(buffer)
            await mkdir('./data', { recursive: true })
            await rename(img.path, './data/favicon.' + img.fileType.ext)
            return { data: `berhasil memperbarui favicon` }
        } catch (error) {
            console.error(error)
            return { error: error.message }
        } finally {
            if (path) await rm(path, { force: true })
        }

    }

    deleteFavicon = async () => {
        const dbr = configStmt.editRow.get({
            key: `theme_favicon`,
            value: null
        })
        this.#config[dbr.key] = dbr.value ?? undefined
        await mkdir('./data', { recursive: true })
        return { data: `berhasil memperbarui favicon` }
    }

    /**
     * @returns {Promise <CommonResponse<string>>}
     */
    useDefaultThumbnail = async () => {
        const jpegThumbnail = new Uint8Array(await readFile("./src/media/furry1.png"))

        const result = {
            jpegThumbnail,
        }
        const protoMessage = new proto.Message({ extendedTextMessage: result })
        const binary = proto.Message.encode(protoMessage).finish()
        const b64url = Buffer.from(binary).toString('base64url')
        const dbr = configStmt.editRow.get({
            key: `theme_thumbnailLink`,
            value: b64url
        })
        const buffer = Buffer.from(dbr.value, 'base64url')
        this.#config[dbr.key] = proto.Message.decode(buffer)
        return { data: `thumbnail diset ke default` }
    }

}

const themeManager = new ThemeManager()
themeManager.rebuildMenu()
await themeManager.ensureJpegThumbnail()

export { themeManager }

