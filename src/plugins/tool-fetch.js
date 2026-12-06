import { Readable } from 'node:stream'
import { MAX_SIZE, TEXT_CAP_BYTES, extractUrl, getUrlFromQuoted, buildHeaders, mediaFetch, readTextCapped, downloadRangedChunks, normalizeYoutubeMp4Audio } from '../lib/fetch-util.js'

const BUFFER_LIMIT = 128 * 1024 * 1024
/** Safe per-message text ceiling so WhatsApp does not nack oversized stanzas with 479. */
const WA_TEXT_LIMIT = 40_000

/** @type {import('../type/plugin.js').PluginWA} */
const plugin = {
    name: 'URL Fetcher',
    commands: ['fetch', 'get', 'f'],
    categories: ['tools'],
}

plugin.execute = async (ctx) => {
    const { client, jid, text, m, q } = ctx

    const target = q ?? m
    const args = text ? text.trim().split(/\s+/) : []

    const asDocument = args.includes('-d')
    if (asDocument) args.splice(args.indexOf('-d'), 1)

    const cleanText = args.join(' ').trim()
    const url = extractUrl(cleanText) || getUrlFromQuoted(q) || extractUrl(m?.text ?? '')

    if (!url) {
        return await m.reply('Enter a URL or reply to a message containing a URL.\n\nExample:\nfetch https://example.com/file.jpg\nfetch https://example.com/file.jpg -d')
    }

    if (!url.startsWith('http://') && !url.startsWith('https://')) {
        return await m.reply('Invalid URL. Must start with http:// or https://')
    }

    try {
        const isGoogleVideo = url.includes('googlevideo.com')
        const requestHeaders = buildHeaders(url)
        if (isGoogleVideo) requestHeaders.Range = 'bytes=0-0'
        const response = await mediaFetch(url, requestHeaders, { timeout: 30000 })

        if (!response.ok) {
            await response.body?.cancel().catch(() => {})
            return await m.reply(`\`\`\`Failed to fetch URL.\nStatus: ${response.status} ${response.statusText}\`\`\``)
        }

        const contentType = response.headers.get('content-type') || ''
        const contentLength = parseInt(response.headers.get('content-length') || '0')

        if (contentLength > MAX_SIZE) {
            await response.body?.cancel().catch(() => {})
            return await m.reply(`\`\`\`File too large (max 1GB).\nSize: ${(contentLength / 1024 / 1024).toFixed(2)}MB\`\`\``)
        }

        const filename = url.split('/').pop()?.split('?')[0] || 'file'
        const mime = contentType.split(';')[0].trim()

        if (isGoogleVideo) {
            const total = Number((response.headers.get('content-range') || '').match(/\/(\d+)$/)?.[1] || '0')
            await response.body?.cancel().catch(() => undefined)
            if (!total) {
                return await m.reply('```Could not read googlevideo content length.```')
            }
            if (total > MAX_SIZE) {
                return await m.reply(`\`\`\`File too large (max 1GB).\nSize: ${(total / 1024 / 1024).toFixed(2)}MB\`\`\``)
            }
            if (total > BUFFER_LIMIT) {
                return await m.reply(`\`\`\`File too large to buffer (max ${Math.floor(BUFFER_LIMIT / 1024 / 1024)}MB).\nSize: ${(total / 1024 / 1024).toFixed(2)}MB\`\`\``)
            }
            if (mime.startsWith('audio/')) {
                const chunks = []
                for await (const chunk of downloadRangedChunks(url, total)) {
                    chunks.push(chunk)
                }
                const rawBuf = Buffer.concat(chunks)
                const mediaPayload = mime === 'audio/mp4' ? await normalizeYoutubeMp4Audio(rawBuf) : rawBuf
                return await client.message.send(jid, { type: 'audio', media: mediaPayload, mimetype: mime }, { quote: target })
            }
            const media = Readable.from(downloadRangedChunks(url, total), { objectMode: false, highWaterMark: 4 * 1024 * 1024 })
            return await client.message.send(jid, { type: 'video', media, mimetype: mime || 'video/mp4' }, { quote: target })
        }

        const asStream = () => response.body ? Readable.fromWeb(response.body) : Buffer.alloc(0)

        const sendSniffed = async () => {
            const { fileTypeFromBuffer } = await import('file-type')
            if (!response.body) {
                return await client.message.send(jid, { type: 'document', media: Buffer.alloc(0), mimetype: 'application/octet-stream', fileName: filename }, { quote: target })
            }
            const reader = response.body.getReader()
            const headChunks = []
            let headBytes = 0
            while (headBytes < 4100) {
                const { value, done } = await reader.read()
                if (done) break
                if (value?.byteLength) {
                    headChunks.push(Buffer.from(value))
                    headBytes += value.byteLength
                }
            }
            const headBuf = Buffer.concat(headChunks)
            const sniffed = await fileTypeFromBuffer(headBuf)
            const media = Readable.from((async function* () {
                if (headBuf.length) yield headBuf
                try {
                    while (true) {
                        const { value, done } = await reader.read()
                        if (done) break
                        if (value?.byteLength) yield value
                    }
                } finally {
                    reader.releaseLock()
                }
            })())
            if (sniffed && sniffed.mime.startsWith('image/') && sniffed.ext !== 'svg') {
                return await client.message.send(jid, { type: 'image', media, mimetype: sniffed.mime }, { quote: target })
            }
            if (sniffed && sniffed.mime.startsWith('video/')) {
                return await client.message.send(jid, { type: 'video', media, mimetype: sniffed.mime }, { quote: target })
            }
            if (sniffed && sniffed.mime.startsWith('audio/')) {
                return await client.message.send(jid, { type: 'audio', media, mimetype: sniffed.mime }, { quote: target })
            }
            const sniffMime = sniffed?.mime ?? 'application/octet-stream'
            const sniffFileName = sniffed && !filename.includes('.') ? `${filename}.${sniffed.ext}` : filename
            return await client.message.send(jid, { type: 'document', media, mimetype: sniffMime, fileName: sniffFileName }, { quote: target })
        }

        if (asDocument) {
            return await client.message.send(jid, {
                type: 'document',
                media: asStream(),
                mimetype: mime || 'application/octet-stream',
                fileName: filename,
            }, { quote: target })
        }

        if (contentType.startsWith('image/')) {
            return await client.message.send(jid, { type: 'image', media: asStream(), mimetype: mime }, { quote: target })
        }

        if (contentType.startsWith('video/')) {
            return await client.message.send(jid, { type: 'video', media: asStream(), mimetype: mime }, { quote: target })
        }

        if (contentType.startsWith('audio/')) {
            return await client.message.send(jid, { type: 'audio', media: asStream(), mimetype: mime }, { quote: target })
        }

        if (
            contentType.includes('application/pdf') ||
            contentType.includes('application/zip') ||
            contentType.includes('application/msword') ||
            contentType.includes('application/vnd')
        ) {
            return await client.message.send(jid, {
                type: 'document',
                media: asStream(),
                mimetype: mime,
                fileName: filename,
            }, { quote: target })
        }

        const replyTextOrDocument = async (bodyText, { ext, mime: docMime, fence = '', truncated = false }) => {
            const framed = fence !== null ? `\`\`\`${fence}\n${bodyText}\`\`\`` : bodyText
            if (!truncated && framed.length <= WA_TEXT_LIMIT) {
                return await m.reply(framed)
            }
            const fileName = filename.includes('.') ? filename : `${filename}.${ext}`
            return await client.message.send(jid, {
                type: 'document',
                media: Buffer.from(bodyText, 'utf8'),
                mimetype: docMime,
                fileName,
                ...(truncated ? { caption: `Truncated at ${Math.floor(TEXT_CAP_BYTES / 1024 / 1024)}MB cap.` } : {}),
            }, { quote: target })
        }

        if (contentType.includes('application/json')) {
            const { text: raw, truncated } = await readTextCapped(response.body, TEXT_CAP_BYTES)
            let formatted = raw
            if (!truncated) {
                try {
                    formatted = JSON.stringify(JSON.parse(raw), null, 2)
                } catch {
                    formatted = raw
                }
            }
            return await replyTextOrDocument(formatted, { ext: 'json', mime: 'application/json', fence: '', truncated })
        }

        if (contentType.includes('text/html')) {
            const { text: html, truncated } = await readTextCapped(response.body, TEXT_CAP_BYTES)
            return await replyTextOrDocument(html, { ext: 'html', mime: 'text/html', fence: 'html', truncated })
        }

        if (contentType.startsWith('text/')) {
            const { text: txt, truncated } = await readTextCapped(response.body, TEXT_CAP_BYTES)
            return await replyTextOrDocument(txt, { ext: 'txt', mime: mime || 'text/plain', fence: null, truncated })
        }

        return await sendSniffed()

    } catch (e) {
        await m.reply(`\`\`\`Error: ${e.message}\`\`\``)
    }
}

export default plugin
