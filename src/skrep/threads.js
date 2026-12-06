const httpFetch = globalThis.fetch
const browserUA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Safari/537.36"

const pageHeaders = {
    "user-agent": browserUA,
    "accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "accept-language": "en-US,en;q=0.9",
    "sec-fetch-dest": "document",
    "sec-fetch-mode": "navigate",
    "sec-fetch-site": "none",
}

function findThreadsUrl(str) {
    if (!str) return null
    const clean = String(str).replace(/^["'“”\s]+/, "")
    const match = clean.match(/https?:\/\/[^\s"']*(?:threads\.(?:com|net))[^\s"']*/)
    if (!match) return null
    const raw = match[0].replace(/[.,;:!?)\]"'”]+$/, "")
    if (!raw) return null
    try { return decodeURIComponent(raw) } catch { return raw }
}

function extractIdentifier(url) {
    const postMatch = url.match(/threads\.(?:com|net)\/(?:@|%40)([A-Za-z0-9_.]+)\/post\/([A-Za-z0-9_-]+)/)
    if (postMatch) {
        const code = postMatch[2]
        return { code, fetchUrl: `https://www.threads.com/@${postMatch[1]}/post/${code}/` }
    }
    const shareMatch = url.match(/threads\.(?:com|net)\/(?:share|t)\/([A-Za-z0-9_-]+)/)
    if (shareMatch) return { code: shareMatch[1], fetchUrl: `https://www.threads.com/share/${shareMatch[1]}/` }
    const anyMatch = url.match(/threads\.(?:com|net)\/(?:post)\/([A-Za-z0-9_-]+)/)
    if (anyMatch) return { code: anyMatch[1], fetchUrl: `https://www.threads.com/share/${anyMatch[1]}/` }
    return null
}

function grabJson(html, start) {
    let depth = 0
    for (let i = start; i < html.length; i++) {
        const c = html[i]
        if (c === "{") depth++
        else if (c === "}") {
            depth--
            if (depth === 0) return html.slice(start, i + 1)
        } else if (c === '"') {
            i++
            while (i < html.length && html[i] !== '"') {
                if (html[i] === "\\") i++
                i++
            }
        }
    }
    return ""
}

function extractRelayBlocks(html) {
    const blocks = []
    let from = 0
    const marker = '"result":{"data":'
    while (true) {
        const idx = html.indexOf(marker, from)
        if (idx < 0) break
        const start = html.indexOf("{", idx)
        if (start < 0) break
        const text = grabJson(html, start)
        if (text) {
            try {
                const parsed = JSON.parse(text)
                if (parsed && typeof parsed === "object") blocks.push(parsed)
            } catch { }
        }
        from = start + 1
    }
    return blocks
}

function postsFromRelated(block) {
    const posts = []
    const related = block.data?.relatedPosts?.threads
    if (Array.isArray(related)) {
        for (const thread of related) {
            for (const ti of thread?.thread_items ?? []) {
                if (ti?.post) posts.push(ti.post)
            }
        }
    }
    return posts
}

function repliesFromDirect(block) {
    const out = []
    const replyEdges = block.data?.media?.text_post_app_info?.direct_replies?.edges
    if (Array.isArray(replyEdges)) {
        for (const edge of replyEdges) {
            for (const rep of edge?.node?.posts?.edges ?? []) {
                const reply = rep?.node
                if (reply?.caption?.text || reply?.user?.username) {
                    out.push({
                        id: String(reply.id ?? reply.pk ?? ""),
                        username: reply.user?.username || "-",
                        text: reply.caption?.text || "",
                    })
                }
            }
        }
    }
    return out
}

async function fetchTextRetry(url, init, attempts = 3) {
    let lastErr = null
    for (let i = 0; i < attempts; i++) {
        if (i > 0) await new Promise((r) => setTimeout(r, 700 * i))
        try {
            const res = await httpFetch(url, init)
            if (res.status >= 500) { lastErr = new Error(`HTTP ${res.status}`); continue }
            const text = await res.text()
            return { ok: res.ok, status: res.status, url: res.url, text }
        } catch (e) { lastErr = e }
    }
    throw lastErr
}

export async function fetchThreads(input) {
    const startedAt = Date.now()
    const url = findThreadsUrl(typeof input === "string" ? input : "")
    if (!url) throw new Error("link Threads tidak ditemukan")
    const identifier = extractIdentifier(url)
    if (!identifier) throw new Error("link Threads tidak valid: " + url)

    let res = null
    try {
        res = await fetchTextRetry(identifier.fetchUrl, { headers: pageHeaders, redirect: "follow" })
    } catch { }
    if (!res || !res.ok) throw new Error("gagal mengambil halaman Threads: " + url)
    const html = res.text

    const canonicalMatch = res.url.match(/threads\.(?:com|net)\/[^/]+\/post\/([A-Za-z0-9_-]+)/)
    const canonical = canonicalMatch?.[1] || null

    const blocks = extractRelayBlocks(html)
    const directReplies = blocks.flatMap(repliesFromDirect)

    let match = null
    for (const block of blocks) {
        const edges = block.data?.data?.edges
        const posts = []
        const replies = []
        if (Array.isArray(edges)) {
            edges.forEach((edge, i) => {
                const ti = edge?.node?.thread_items?.[0]
                if (!ti?.post) return
                if (i === 0) posts.push(ti.post)
                else {
                    const reply = ti.post
                    if (reply.caption?.text || reply.user?.username) {
                        replies.push({ username: reply.user?.username || "-", text: reply.caption?.text || "" })
                    }
                }
            })
        } else {
            const media = block.data?.media
            if (media?.pk || media?.fbid) posts.push(media)
        }
        if (!posts.length) continue

        const wanted = posts.find((p) => p.code === canonical || (identifier.code && p.code === identifier.code))
        if (wanted) { match = { post: wanted, replies }; break }
        if (!match) match = { post: posts.find((p) => p.code) || posts[0], replies }
    }

    if (!match) {
        for (const block of blocks) {
            const wanted = postsFromRelated(block).find((p) => p.code === canonical || (identifier.code && p.code === identifier.code))
            if (wanted) { match = { post: wanted, replies: [] }; break }
        }
    }

    if (!match) throw new Error("media tidak ditemukan (post privat atau link salah): " + url)

    const seen = new Set()
    const merged = []
    for (const r of [...match.replies, ...directReplies]) {
        const key = r.id || `${r.username}|${r.text}`
        if (seen.has(key)) continue
        seen.add(key)
        merged.push({ username: r.username, text: r.text })
    }

    const post = match.post
    const pickImage = (iv) => iv?.candidates?.[0]?.url || ""
    const pickVideo = (versions) => {
        if (!versions || !versions.length) return ""
        return versions.find((v) => v.type === 101)?.url || versions[0].url || ""
    }

    const image = []
    const video = []
    const ptype = post.media_type
    if (ptype === 8 && Array.isArray(post.carousel_media)) {
        for (const item of post.carousel_media) {
            const isVideo = item.media_type === 2
            const iurl = isVideo ? pickVideo(item.video_versions) : pickImage(item.image_versions2)
            if (iurl) (isVideo ? video : image).push({ url: iurl, thumbnail: pickImage(item.image_versions2) })
        }
    } else if (ptype === 2) {
        const vurl = pickVideo(post.video_versions)
        if (vurl) video.push({ url: vurl, thumbnail: pickImage(post.image_versions2) })
    } else {
        const iurl = pickImage(post.image_versions2)
        if (iurl) image.push({ url: iurl })
    }
    if (!image.length && !video.length) throw new Error("post ini tidak memiliki media (hanya teks): " + url)

    return {
        displayUri: image[0]?.url || video[0]?.thumbnail || "",
        user: {
            username: post.user?.username || "-",
            fullname: post.user?.full_name || "-",
            url: post.user?.username ? `https://www.threads.com/@${post.user.username}` : "",
        },
        post: {
            caption: post.caption?.text || "",
            likeCount: post.like_count ?? 0,
            commentCount: post.text_post_app_info?.direct_reply_count ?? 0,
            id: post.pk ?? post.fbid ?? "",
            permalink: canonicalMatch ? res.url : url,
        },
        previewComment: merged.slice(0, 5).map((r) => ({
            username: r.username,
            text: r.text.replace(/\s*\n+\s*/g, " ").trim(),
        })),
        type: video.length ? "video" : "image",
        image,
        video,
        elapsedMs: Date.now() - startedAt,
    }
}

export async function downloadThreadsBytes(mediaUrl, maxBytes = 0) {
    mediaUrl = String(mediaUrl || "").trim()
    if (!mediaUrl) throw new Error("URL media kosong")
    const res = await httpFetch(mediaUrl, { headers: { "user-agent": browserUA, referer: "https://www.threads.com/" } })
    if (!res.ok && res.status !== 206) throw new Error(`unduhan media gagal: HTTP ${res.status}`)
    const contentLength = Number(res.headers.get("content-length")) || 0
    if (maxBytes > 0 && contentLength > maxBytes) throw new Error("ukuran media melebihi batas")
    const buf = Buffer.from(await res.arrayBuffer())
    if (maxBytes > 0 && buf.length > maxBytes) throw new Error("ukuran media melebihi batas")
    return buf
}

export { fetchThreads as fetch, downloadThreadsBytes as downloadBytes }
