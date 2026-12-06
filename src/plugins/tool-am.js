import {
  sendMagicLink,
  extractOobCode,
  signInWithEmailLink,
  activatePremium,
  PRODUCT_ID,
} from "../skrep/am.js"

/** @type {import("../type/plugin.js").PluginWA} */
const plugin = {
  name: "alight motion premium",
  commands: ["am", "alight", "motion"],
  categories: ["tools"],
}

const CODE = "```"
const USAGE = `${CODE}*ALIGHT MOTION PREMIUM*

Usage:
  am <email>
  am <email> <link>
  am help

Contoh:
  am user@gmail.com
  am user@gmail.com link${CODE}`

plugin.execute = async (ctx) => {
  const { m, text, prefix, command } = ctx
  const input = String(text ?? "").trim()

  if (!input || /^(help|bantuan)$/i.test(input)) return await m.reply(USAGE)

  const tokens = input.split(/\s+/)
  const email = tokens[0]

  if (!email || !email.includes("@")) return await m.reply(USAGE)

  // Step 1: send magic link only
  if (tokens.length === 1) {
    await m.react("🕒")
    const sendResult = await sendMagicLink(email)
    if (!sendResult.ok) {
      await m.react("❌")
      return await m.reply(`gagal kirim magic link ke ${email}\n${sendResult.reason}`)
    }
    await m.react("✅")
    return await m.reply(
      `Magic link terkirim ke ${email}. Cek inbox/spam, lalu balas dengan:\n${prefix ?? "."}${command} ${email} <oobCode/link>`
    )
  }

  // Step 2: sign in + activate
  const oobCode = extractOobCode(tokens.slice(1).join(" "))
  if (!oobCode) return await m.reply(`oobCode tidak valid.\n\n${USAGE}`)

  await m.react("🕒")

  const authResult = await signInWithEmailLink(email, oobCode)
  if (!authResult.ok) {
    await m.react("❌")
    return await m.reply(`gagal sign in: ${authResult.reason}`)
  }

  const activateResult = await activatePremium(authResult.idToken)
  if (!activateResult.ok) {
    await m.react("❌")
    return await m.reply(`gagal aktivasi premium: ${activateResult.reason}`)
  }

  await m.react("✅")
  return await m.reply(
    [
      "```ALIGHT MOTION PREMIUM",
      "",
      `Email     : ${email}`,
      `OrderId   : ${activateResult.orderId}`,
      `ProductId : ${PRODUCT_ID}`,
      "Status    : PREMIUM_ACTIVE",
      "```",
    ].join("\n")
  )
}

export default plugin