import { BOT_PN, OWNER_PNS, PAIRING_CODE } from "../config.js"

/**
 * cek bot pn, owner pn dan pairing code
 * @returns {{ error : string|undefined}}
 */
const botCheck = () => {
    /**@type {string[]} */
    const errorMessage = []

    const CONFIG_PATH = "./src/config.js"

    // bot pn check
    if (typeof BOT_PN !== "string" || BOT_PN.length === 0) {
        errorMessage.push(`Variabel BOT_PN kosong. Tolong buat file .env dan taruh di root isikan value BOT_PN=6285XXXXXX nomor mu`)
    }

    // pwner pn check
    if (!Array.isArray(OWNER_PNS) || OWNER_PNS.length === 0) {
        errorMessage.push(`Variabel OWNER_PNS kosong Tolong edit di ${CONFIG_PATH} dan pastikan harus array of string`)
    }

    // pairing code check
    const pairingCodeStrip = PAIRING_CODE.replaceAll("-", "")
    const string = "123456789ABCDEFGHJKLMNPQRSTVWXYZ"
    const isValid = pairingCodeStrip.split("").every(c => string.indexOf(c) !== -1)
    if (!isValid || pairingCodeStrip.length !== 8) {
        errorMessage.push(`Format pairing code salah. Karakter harus dalam list ini ${string}. Format kode pairing XXXX-XXXX atau XXXXXXXX. Tolong edit di ${CONFIG_PATH}`)
    }

    if (errorMessage.length) {
        const message = "Stop! kamu punya error\n" + errorMessage.map((v, i) => `${i + 1}. ${v}`).join('\n') + "\nbenerin dulu sana"
        return { error: message }
    } else {
        return { error: undefined }
    }
}

export { botCheck }