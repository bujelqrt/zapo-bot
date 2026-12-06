import { lookup } from "node:dns/promises"
import { isIP } from "node:net"

/**
 * Sumber utama ip-api.com (field ISP/AS/region code persis seperti format hasil),
 * cadangan ipinfo.io kalau ip-api kena limit atau gagal.
 */
const IP_API_FIELDS = [
    "status", "message", "query", "country", "countryCode", "region", "regionName",
    "city", "zip", "timezone", "isp", "org", "as", "lat", "lon",
].join(",")

/** @type {import("../type/plugin.js").PluginWA} */
const plugin = {
    name: "ip track",
    commands: ["ip", "trackip", "ipinfo"],
    categories: ["tools"],
}

const USAGE = `*IP TRACK RESULT*

Usage   : ip <ip atau domain>
Contoh  : ip 8.8.8.8
          ip rdp.yardansh.com`

const fetchJson = async (url) => {
    const res = await fetch(url, { headers: { accept: "application/json" } })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return await res.json()
}

/**
 * Terima "https://contoh.com/path", "https://https://contoh.com", "//contoh.com",
 * "contoh.com:443", "user@contoh.com", "[2001:db8::1]" -> hostname/IP saja.
 */
const normalizeHost = (input) => {
    let value = String(input ?? "").trim()
    if (!value) return null

    // buang skema berulang (https://https://host, http://https://host)
    value = value.replace(/^(?:[a-z][a-z0-9+.-]*:\/\/)+/i, "")
    // buang slash di depan (//host)
    value = value.replace(/^\/+/, "")
    // buang path, query, fragment
    value = value.split(/[/?#]/)[0]
    // buang userinfo (user:pass@host)
    if (value.includes("@")) value = value.split("@").pop()

    if (value.startsWith("[") && value.endsWith("]")) value = value.slice(1, -1)
    if (!isIP(value)) value = value.replace(/:\d+$/, "").replace(/^www\./i, "").replace(/\.$/, "")
    return value || null
}

const resolveTarget = async (input) => {
    const value = normalizeHost(input)
    if (!value) return null
    if (isIP(value)) return value
    const { address } = await lookup(value)
    return address
}

const lookupIpApi = async (ip) => {
    const data = await fetchJson(`http://ip-api.com/json/${encodeURIComponent(ip)}?fields=${IP_API_FIELDS}`)
    if (data.status !== "success") throw new Error(data.message || "lookup gagal")

    return {
        ip: data.query,
        country: data.country,
        countryCode: data.countryCode,
        region: data.regionName || data.region,
        regionCode: data.regionName ? data.region : null,
        city: data.city,
        zip: data.zip,
        timezone: data.timezone,
        isp: data.isp,
        org: data.org,
        as: data.as,
        lat: data.lat,
        lon: data.lon,
    }
}

const countryName = (code) => {
    if (!code) return null
    try {
        return new Intl.DisplayNames(["en"], { type: "region" }).of(code) || code
    } catch {
        return code
    }
}

const lookupIpInfo = async (ip) => {
    const data = await fetchJson(`https://ipinfo.io/${encodeURIComponent(ip)}/json`)
    if (data.bogon || data.error) throw new Error(data.error?.message || "IP private/bogon tidak punya data publik")

    const [lat, lon] = String(data.loc ?? "").split(",")
    const org = data.org ?? ""
    const parsedAs = /^(AS\d+)\s*(.*)$/.exec(org)

    return {
        ip: data.ip ?? ip,
        country: countryName(data.country),
        countryCode: data.country,
        region: data.region,
        regionCode: null,
        city: data.city,
        zip: data.postal,
        timezone: data.timezone,
        isp: parsedAs ? parsedAs[2] : org,
        org: null,
        as: org,
        lat,
        lon,
    }
}

const pick = (value) => (value == null || value === "" ? "-" : String(value))

const formatResult = (info) => {
    const country = info.country
        ? `${info.country}${info.countryCode ? ` (${info.countryCode})` : ""}`
        : "-"
    const region = info.region
        ? `${info.region}${info.regionCode ? ` (${info.regionCode})` : ""}`
        : "-"

    return [
        "```IP TRACK RESULT",
        "",
        `IP        : ${pick(info.ip)}`,
        `Country   : ${country}`,
        `Region    : ${region}`,
        `City      : ${pick(info.city)}`,
        `ZIP       : ${pick(info.zip)}`,
        `Timezone  : ${pick(info.timezone)}`,
        "",
        `ISP       : ${pick(info.isp)}`,
        `Org       : ${pick(info.org)}`,
        `AS        : ${pick(info.as)}`,
        "",
        "Location",
        `Latitude  : ${pick(info.lat)}`,
        `Longitude : ${pick(info.lon)}`,
        "```",
    ].join("\n")
}

plugin.execute = async (ctx) => {
    const { m, text } = ctx
    const input = String(text ?? "").trim()

    if (!input) return await m.reply(USAGE)

    let ip
    try {
        ip = await resolveTarget(input)
    } catch {
        return await m.reply(`domain \`${input}\` gak bisa di-resolve.`)
    }

    let info
    try {
        info = await lookupIpApi(ip)
    } catch (firstError) {
        try {
            info = await lookupIpInfo(ip)
        } catch {
            return await m.reply(`gagal track \`${input}\`\n${firstError.message}`)
        }
    }

    return await m.reply(formatResult(info))
}

export default plugin
