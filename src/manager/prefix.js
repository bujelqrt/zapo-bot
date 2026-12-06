import { pluginManager } from "./plugin.js"
import { prefixListStmt } from "../database/table-prefix-list.js"
import { configStmt } from "../database/table-config.js"

/**@import {CommonResponse} from "../type/common.js" */

/**
 * @typedef {object} PrefixResolve
 * @property {string|undefined} prefix
 * @property {string|undefined} string
 * @property {boolean} ok
 */

/**
 * @typedef {object} GetConfigResult
 * @property {boolean} isActive
 * @property {string[]} prefixList
 */

class PrefixManager {
    String = {
        ENABLE: `prefix diaktifkan`,
        DISABLE: `prefix matikan`,
        ALREADY_ENABLE: `prefix sudah aktif, tidak ada perubahan`,
        ALREADY_DISABLE: `prefix sudah mati. tidak ada perubahan`
    }

    CONFIG_KEY = 'is_prefix_active'


    /**@type {string[]} */
    prefixList = []

    /**@type {boolean} */
    isPrefixActive = undefined

    /**
     * 
     * @param {string|undefined} input 
     * @returns {PrefixResolve}
     */
    resolve = (input) => {
        if (typeof input !== "string" || !input) return {
            ok: false,
            prefix: undefined,
            string: undefined,
        }

        if (!this.isPrefixActive) return {
            ok: true,
            prefix: undefined,
            string: input,
        }

        let matchedPrefix

        for (const prefix of this.prefixList) {
            if (input.startsWith(prefix) && (!matchedPrefix || prefix.length > matchedPrefix.length)) {
                matchedPrefix = prefix
            }
        }

        if (matchedPrefix) {
            return {
                ok: true,
                prefix: matchedPrefix,
                string: input.substring(matchedPrefix.length) || undefined,
            }
        }

        return {
            ok: false,
            prefix: undefined,
            string: input,
        }
    }

    /**
     * @returns {CommonResponse <string>}
     */
    enablePrefix = () => {
        if (this.isPrefixActive === true) return { error: this.String.ALREADY_ENABLE }
        const dbr = configStmt.editRow.get({
            key: this.CONFIG_KEY,
            value: '1'
        })
        this.isPrefixActive = Boolean(parseInt(dbr.value))
        return { data: this.String.ENABLE }
    }

    /**
     * @returns {CommonResponse <string>}
     */
    disablePrefix = () => {
        if (this.isPrefixActive === false) return { error: this.String.ALREADY_DISABLE }
        const dbr = configStmt.editRow.get({
            key: this.CONFIG_KEY,
            value: '0'
        })
        this.isPrefixActive = Boolean(parseInt(dbr.value))
        return { data: this.String.DISABLE }
    }

    /**
     * @returns {GetConfigResult}
     */
    getConfig = () => {
        return {
            isActive: this.isPrefixActive,
            prefixList: this.prefixList
        }
    }

    /**
     * 
     * @param {string|undefined} newPrefix 
     * @returns {CommonResponse <string>}
     */
    addPrefix = (newPrefix) => {
        const paramType = typeof newPrefix
        if (paramType !== "string") return { error: `param harus string, ${paramType} diterima.` }

        const newPrefixTrim = newPrefix.trim()

        if(!newPrefixTrim) return {error: `prefix gak boleh kosong`}

        const plugin = pluginManager.get(newPrefixTrim)
        if (plugin?.options?.bypassPrefix) return { error: `prefix bentrok dengan plugin \`${plugin.name}\` yang punya option bypassPrefix. nothing change` }

        const dbr = prefixListStmt.addPrefix.run({ prefix: newPrefixTrim })
        if (dbr.changes) {
            this.syncPrefixList()
            return { data: `prefix ${newPrefixTrim} berhasil ditambahkan` }
        } else {
            return { error: `prefix sudah ada. nothing change` }
        }
    }

    /**
     * 
     * @param {string|undefined} userPrefixUntrim 
     * @returns {CommonResponse <string>}
     */
    deletePrefix = (userPrefixUntrim) => {
        const paramType = typeof userPrefixUntrim
        if (paramType !== "string") return { error: `param harus string, ${paramType} diterima.` }

        const userPrefix = userPrefixUntrim.trim()

        if(!userPrefix) return {error: `prefix gak boleh kosong`}

        if (this.prefixList.length <= 1) return { error: `tidak bisa menghapus prefix terakhir.` }

        const dbr = prefixListStmt.deletePrefix.run({ prefix: userPrefix })
        if (dbr.changes) {
            this.syncPrefixList()
            return { data: `prefix ${userPrefix} berhasil di hapus` }
        } else {
            const angka = /^\d+$/.test(userPrefix)
            if (!angka) return { error: `prefix tidak ada` }
            const integer = parseInt(userPrefix)
            if (integer <= 0) return { error: `invalid index. gak boleh kurang dari atau sama dengan 0` }
            if (integer > this.prefixList.length) return { error: `invalid. index prefix maksimal cuma ${this.prefixList.length}` }
            const prefix = this.prefixList[integer - 1]
            const dbr = prefixListStmt.deletePrefix.run({ prefix: prefix })
            if (!dbr.changes) return { error: 'prefix tidak ada' }
            this.syncPrefixList()
            return { data: `prefix ${prefix} berhasil di hapus` }
        }
    }

    /**
     * @returns {CommonResponse <string>}
     */
    resetPrefix = () => {
        this.disablePrefix()
        prefixListStmt.deleteAll.run()
        this.init()
        return {
            data: `prefix di reset ke default`
        }
    }

    syncPrefixList = () => {
        this.prefixList = prefixListStmt.selectAll.all().map(v => v?.prefix)
    }

    init = () => {
        this.syncPrefixList()
        if (this.prefixList.length === 0) {
            this.addPrefix(".")
        }

        const dbr = configStmt.getRow.get({ key: this.CONFIG_KEY })
        if (dbr === undefined) {
            this.disablePrefix()
        } else {
            this.isPrefixActive = Boolean(parseInt(dbr.value))
        }
    }
}

const prefixManager = new PrefixManager()
prefixManager.init()

export { prefixManager }