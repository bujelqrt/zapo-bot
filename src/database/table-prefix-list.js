import { db } from "./database.js";

const addPrefix = db.prepare(`
    INSERT INTO prefix_list ('prefix')
    VALUES (:prefix)
    ON CONFLICT DO NOTHING
`)

const deletePrefix = db.prepare(`
    DELETE FROM prefix_list
    WHERE prefix = :prefix
`)

const selectAll = db.prepare(`
    SELECT * FROM prefix_list    
`)

const deleteAll = db.prepare(`
    DELETE FROM prefix_list`)

const prefixListStmt = {
    addPrefix,
    deletePrefix,
    selectAll,
    deleteAll
}

export { prefixListStmt }