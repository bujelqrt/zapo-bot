import { DatabaseSync } from "node:sqlite"
import { mkdir } from "fs/promises"

await mkdir('./data', { recursive: true })
const db = new DatabaseSync("./data/database.db", {})

db.exec(`
  -- 1. Matikan sinkronisasi file ke disk (Sangat Cepat, tapi berisiko jika mati lampu)
PRAGMA synchronous = OFF;

-- 2. Ubah mode jurnal ke WAL (Write-Ahead Logging) untuk concurrency yang lebih baik
PRAGMA journal_mode = WAL;

-- 3. Simpan data sementara di dalam RAM, bukan di disk
PRAGMA temp_store = MEMORY;

-- 4. Alokasikan ukuran cache yang lebih besar (contoh: 10.000 halaman)
PRAGMA cache_size = 10000;`)

db.exec(`
    CREATE TABLE IF NOT EXISTS prefix_list (
    id INTEGER PRIMARY KEY,
    prefix text UNIQUE NOT NULL,
    timestamp INTEGER NOT NULL DEFAULT (unixepoch('subsec') * 1000)
    )
`)

db.exec(`
    CREATE TABLE IF NOT EXISTS config (
    key text PRIMARY KEY,
    value text
    ) WITHOUT ROWID
`)

db.exec(`
  CREATE TABLE IF NOT EXISTS youtube_cache (
    idx INTEGER PRIMARY KEY,
    video_id TEXT UNIQUE,
    title TEXT,
    duration INTEGER,
    size INTEGER,
    timestamp INTEGER,
    proto_message BLOB
  )
`)

db.exec(`
  CREATE TABLE IF NOT EXISTS soundcloud_cache (
    idx INTEGER PRIMARY KEY,
    track_id TEXT UNIQUE,
    title TEXT,
    duration INTEGER,
    size INTEGER,
    timestamp INTEGER,
    proto_message BLOB
  )
`)

db.exec(`
  CREATE TABLE IF NOT EXISTS soundcloud_query_cache (
    query TEXT PRIMARY KEY,
    track_id TEXT NOT NULL,
    timestamp INTEGER
  ) WITHOUT ROWID
`)

db.exec(`
  CREATE TABLE IF NOT EXISTS trusted_features (
    jid TEXT NOT NULL,
    command TEXT NOT NULL,
    added_by TEXT,
    created_at INTEGER NOT NULL DEFAULT (unixepoch()),
    PRIMARY KEY (jid, command)
  )
`)


export { db }