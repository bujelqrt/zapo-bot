import {
    convert,
    formatResult,
    parseAmount,
    resolveCurrency,
    searchCurrencies,
    USAGE,
} from "../skrep/kurs/kurs.js"

/** @type {import("../type/plugin.js").PluginWA} */
const plugin = {
    name: "kurs",
    commands: ["kurs", "currency"],
    categories: ["tools"],
}

/**
 * Pisahkan "5usd" / "$5.5" / "100rb" jadi nominal + kode mata uang.
 * @param {string} token
 */
const parseAmountToken = (token) => {
    const direct = parseAmount(token)
    if (direct) return { ...direct, rest: "" }

    // nominal nempel kode, misal "5usd" atau "100rbIDR"
    const glued = /^([^\d]*)([\d.,]+)([a-z]*)$/i.exec(token)
    if (!glued) return null

    const inner = parseAmount(glued[1] + glued[2])
    if (!inner) return null
    return { ...inner, rest: glued[3] }
}

/**
 * @param {string} text
 * @returns {null | {amount: number, from: string, to: string}}
 */
const parseQuery = (text) => {
    const tokens = String(text ?? "").trim().split(/\s+/).filter(Boolean)
    if (!tokens.length) return null

    let amount = 1
    let from = null
    let index = 0

    const first = tokens[0]
    const firstAsCurrency = !/\d/.test(first) ? resolveCurrency(first) : null

    if (firstAsCurrency) {
        from = firstAsCurrency
        index = 1
    } else {
        const parsed = parseAmountToken(first)
        if (!parsed) return null
        amount = parsed.amount
        from = parsed.currency ?? resolveCurrency(parsed.rest) ?? null
        index = 1
    }

    if (!from) {
        from = resolveCurrency(tokens[index]) ?? "USD"
        index++
    }

    const to = resolveCurrency(tokens[index]) ?? (from === "IDR" ? "USD" : "IDR")
    return { amount, from, to }
}

plugin.execute = async (ctx) => {
    const { m, text } = ctx
    const input = String(text ?? "").trim()

    if (!input || /^(help|bantuan)$/i.test(input)) return await m.reply(USAGE)

    const [head, ...tail] = input.split(/\s+/)

    if (/^(list|daftar)$/i.test(head)) {
        const query = tail.join(" ")
        const matches = searchCurrencies(query)
        if (!matches.length) {
            return await m.reply(
                query
                    ? `tidak ada mata uang yang cocok dengan "${query}".`
                    : "daftar mata uang kosong."
            )
        }
        return await m.reply(
            ["*DAFTAR MATA UANG*", "", ...matches.map(({ code, name }) => `${code.padEnd(5)} ${name}`)].join("\n")
        )
    }

    const query = parseQuery(input)
    if (!query) {
        return await m.reply(`nominal gak kebaca.\n\n${USAGE}`)
    }

    try {
        const result = await convert(query)
        return await m.reply(formatResult(result))
    } catch (error) {
        return await m.reply(`gagal ambil kurs ${query.from} -> ${query.to}\n${error.message}`)
    }
}

export default plugin
