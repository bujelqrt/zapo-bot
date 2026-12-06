import { db } from "./database.js"

const add = db.prepare(`
    INSERT OR IGNORE INTO trusted_features ('jid', 'command', 'added_by')
    VALUES (:jid, :command, :added_by)
`)

const remove = db.prepare(`
    DELETE FROM trusted_features
    WHERE jid = :jid AND command = :command
`)

const selectByJid = db.prepare(`
    SELECT command FROM trusted_features
    WHERE jid = :jid
`)

const selectAll = db.prepare(`
    SELECT jid, command FROM trusted_features
`)

const trustedFeatureStmt = {
    add,
    remove,
    selectByJid,
    selectAll,
}

export { trustedFeatureStmt }
