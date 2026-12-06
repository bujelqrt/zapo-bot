import { existsSync } from "node:fs"
import { readFile, stat } from "node:fs/promises"
import { basename, extname, resolve } from "node:path"

const MIME_MAP = {
    ".js": "application/javascript",
    ".mjs": "application/javascript",
    ".cjs": "application/javascript",
    ".ts": "application/typescript",
    ".json": "application/json",
    ".txt": "text/plain",
    ".md": "text/markdown",
    ".html": "text/html",
    ".css": "text/css",
    ".csv": "text/csv",
    ".log": "text/plain",
    ".pdf": "application/pdf",
    ".zip": "application/zip",
    ".rar": "application/vnd.rar",
    ".7z": "application/x-7z-compressed",
    ".tar": "application/x-tar",
    ".gz": "application/gzip",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".gif": "image/gif",
    ".webp": "image/webp",
    ".svg": "image/svg+xml",
    ".mp4": "video/mp4",
    ".mp3": "audio/mpeg",
    ".ogg": "audio/ogg",
    ".wav": "audio/wav",
    ".sqlite": "application/vnd.sqlite3",
    ".db": "application/vnd.sqlite3",
    ".yml": "text/yaml",
    ".yaml": "text/yaml",
    ".xml": "application/xml",
}

const detectMime = (filePath) => MIME_MAP[extname(filePath).toLowerCase()] || "application/octet-stream"

/** @type {import("../type/plugin.js").PluginWA} */
const plugin = {
    name: "get file",
    commands: ["getfile", "gf", "ambilfile", "sendfile"],
    categories: ["owner"],
}

plugin.execute = async ({ m, text, prefix, command }) => {
    const input = text?.trim()
    if (!input) {
        return await m.reply(
            `*Format salah!*\nGunakan: ${prefix || ""}${command} <path file>\nContoh: ${prefix || ""}${command} ./src/plugins/owner-getfile.js`
        )
    }

    try {
        const fullPath = resolve(process.cwd(), input)

        if (!existsSync(fullPath)) {
            return await m.reply(`❌ Path tidak ditemukan: ${input}`)
        }

        const info = await stat(fullPath)
        if (!info.isFile()) {
            return await m.reply(`❌ Bukan file: ${input}`)
        }

        const media = await readFile(fullPath)

        return await m.reply({
            type: "document",
            media,
            mimetype: detectMime(fullPath),
            fileName: basename(fullPath),
        })
    } catch (err) {
        let message = "Terjadi error saat mengambil file"
        if (err.code === "ENOENT") {
            message = `File tidak ditemukan: ${input}`
        } else if (err.code === "EACCES") {
            message = `Tidak punya izin akses file: ${input}`
        } else {
            message += `\n${err.message}`
        }
        return await m.reply(`❌ ${message}`)
    }
}

export default plugin
