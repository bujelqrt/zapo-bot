import { db } from "./database.js"

const upsert = db.prepare(`
    INSERT INTO soundcloud_cache (
        track_id,
        title,
        duration,
        size,
        timestamp,
        proto_message
    )
    VALUES (:trackId, :title, :duration, :size, :timestamp, :protoMessage)
    ON CONFLICT(track_id) DO UPDATE SET
        title = coalesce(excluded.title, title),
        duration = coalesce(excluded.duration, duration),
        size = coalesce(excluded.size, size),
        timestamp = excluded.timestamp,
        proto_message = excluded.proto_message
`)

const proto = db.prepare(`
    SELECT
        track_id AS trackId,
        timestamp AS timestamp,
        proto_message AS protoMessage,
        title,
        duration,
        size
    FROM soundcloud_cache
    WHERE track_id = :trackId
`)

const upsertQuery = db.prepare(`
    INSERT INTO soundcloud_query_cache (query, track_id, timestamp)
    VALUES (:query, :trackId, :timestamp)
    ON CONFLICT(query) DO UPDATE SET
        track_id = excluded.track_id,
        timestamp = excluded.timestamp
`)

const getQuery = db.prepare(`
    SELECT track_id AS trackId
    FROM soundcloud_query_cache
    WHERE query = :query
`)

const soundcloudCacheSTMT = {
    upsert,
    proto,
    upsertQuery,
    getQuery,
}

export { soundcloudCacheSTMT }
