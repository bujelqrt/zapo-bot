import { createMediaProcessor } from "@zapo-js/media-utils"

import { pluginManager } from "./src/manager/plugin.js"
import { prefixManager } from "./src/manager/prefix.js"
import { themeManager } from "./src/manager/theme.js"

import { db } from "./src/database/database.js"
global._ = {
    themeManager,
    pluginManager,
    prefixManager,
    db,
    imageUrl: "https://i.pinimg.com/originals/18/d5/cd/18d5cde56077c6669eda8013a9e697bb.png"
}

import { Agent } from "node:https"

import { createSqliteStore } from '@zapo-js/store-sqlite'
import { createStore, WaClient, ConsoleLogger } from 'zapo-js'

import { botCheck } from "./src/check/bot-check.js"
import { BOT_PN, PAIRING_CODE } from "./src/config.js"

import { messageHandler } from "./src/event/message.js"
import { installViewOnce } from "./src/lib/view-once.js"

import { mkdir } from "node:fs/promises"


let pairingRequest = false

const main = async () => {
    // cek anu
    const bot = botCheck()
    if (bot.error) {
        console.error(bot.error)
        process.exitCode = 1
        return
    }

    // zapo start

    await mkdir('.auth', {
        recursive: true
    })

    const store = createStore({
        backends: {
            sqlite: createSqliteStore({ path: '.auth/state.sqlite', driver: 'auto' })
        },
        providers: {
            auth: 'sqlite',
            signal: 'sqlite',
            preKey: 'sqlite',
            session: 'sqlite',
            identity: 'sqlite',
            senderKey: 'sqlite',
            appState: 'sqlite',
            privacyToken: 'sqlite',
            messages: 'none',
            threads: 'none',
            contacts: 'none'
        }
    })

    const client = new WaClient(
        {
            store,
            sessionId: 'default',
            connectTimeoutMs: 15_000,
            nodeQueryTimeoutMs: 30_000,
            history: { enabled: false, requireFullSync: false },
            proxy: {
                ws: new Agent()
            },
            media: {
                processor: createMediaProcessor(),
                generateThumbnail: true,
                generateWaveform: true,
                normalizeVoiceNote: true
            }
        },
        new ConsoleLogger('error')
    )

    installViewOnce(client)

    client.on('auth_qr', async ({ qr }) => {
        if (!pairingRequest) {
            pairingRequest = true
            const code = await client.auth.requestPairingCode(BOT_PN, true, PAIRING_CODE)
            console.log('Kode dikirim ke nomor ' + BOT_PN + '. Masukkan kode pairing berikut: ' + code.match(/.{1,4}/g)?.join('-') + '\n\n' +
`[!] jika tidak ada notifikasi..
1. buka aplikasi whatsapp
2. perangkat tertaut
3. tautkan perangkat
4. tautkan dengan nomor telepon saja
5. masukkan kode ${code.match(/.{1,4}/g)?.join('-')}`)
        }
    })

    client.on('connection', (event) => {
        console.log('connection:', event.status, event.reason)
    })

    client.on('message', async (event) => {
        await messageHandler(client, event)
    })

    await client.connect()
    global._.client = client

}

await main()