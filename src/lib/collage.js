import sharp from "sharp"

export async function makeCollage(buffers, size = 512, gap = 4) {
    const items = (buffers || []).filter(Boolean)
    if (items.length === 0) throw new Error("no images")
    if (items.length === 1) return items[0]

    const count = items.length
    const cols = Math.ceil(Math.sqrt(count))
    const rows = Math.ceil(count / cols)
    const cell = size
    const width = cols * cell + (cols - 1) * gap
    const height = rows * cell + (rows - 1) * gap

    const canvas = sharp({
        create: {
            width,
            height,
            channels: 4,
            background: { r: 0, g: 0, b: 0, alpha: 1 },
        },
    })

    const resized = await Promise.all(
        items.map(async (buf) => {
            return sharp(buf)
                .resize(cell, cell, { fit: "cover", position: "center" })
                .toBuffer()
        })
    )

    const composites = resized.map((buf, idx) => {
        const col = idx % cols
        const row = Math.floor(idx / cols)
        return {
            input: buf,
            left: col * (cell + gap),
            top: row * (cell + gap),
        }
    })

    return canvas.composite(composites).jpeg({ quality: 85 }).toBuffer()
}