/**
 * @type {Map <string, string>}
 */
const youtubeQueryCache = new Map()

/**
 * 
 * @param {string} query 
 * @param {string} youtubeVideoId
 * @returns {void}
 */
export const addCache = (query, youtubeVideoId) => {
    if (typeof query !== "string" || query?.trim()?.length === 0) return undefined
    if (typeof youtubeVideoId !== "string" || youtubeVideoId?.trim()?.length === 0) return undefined
    const cleanQuwey = query.toLocaleLowerCase()
    youtubeQueryCache.set(cleanQuwey, youtubeVideoId)
}

/**
 * 
 * @param {string} query 
 * @returns {string|undefined}
 */
export const getCache = (query) => {
    if (typeof query !== "string" || query?.trim()?.length === 0) return undefined
    const cleanQuwey = query.toLocaleLowerCase()
    return youtubeQueryCache.get(cleanQuwey)
}

global.a = youtubeQueryCache