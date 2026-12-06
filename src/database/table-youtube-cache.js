import { db } from "./database.js";

const upsert = db.prepare(`
    INSERT INTO youtube_cache (
        'video_id',
        'title',
        'duration',
        'size',
        'timestamp',
        'proto_message')
    VALUES (:videoId, :title, :duration, :size, :timestamp, :protoMessage)
    ON CONFLICT DO UPDATE SET
        title = coalesce(excluded.title, title),
        duration = coalesce(excluded.duration, duration),
        size = coalesce(excluded.size, size),
        timestamp = excluded.timestamp,
        proto_message = excluded.proto_message
`)

const proto = db.prepare(`
    SELECT 
    video_id as videoId,
	timestamp as timestamp,
	proto_message as protoMessage,
    title,
    duration,
    size
    FROM youtube_cache
    WHERE video_id = :videoId
`)

const youtubeCacheSTMT = {
    upsert,
    proto
}

export { youtubeCacheSTMT }