import { db } from "./database.js";

const editRow = db.prepare(`
    INSERT INTO config ('key', 'value')
    VALUES (:key, :value)
    ON CONFLICT DO UPDATE SET
    value = excluded.value
    RETURNING *
`)

const getRow = db.prepare(`
    SELECT * FROM config
    WHERE key = :key    
`)

const getAllRows = db.prepare(`SELECT * FROM config`)

const configStmt = {
    editRow,
    getRow,
    getAllRows
}

export { configStmt }