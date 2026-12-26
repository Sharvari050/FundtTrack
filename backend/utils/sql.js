// Helpers for building SQL. Only fixed text written by us goes into the SQL
// string; every user value goes into "params" and is sent separately.
const crypto = require('crypto');

// conditions: list of [sqlText, ...values]. Entries whose value is empty are skipped.
function buildWhere(conditions) {
  const active = conditions.filter(([, first]) => first !== null && first !== undefined);
  return {
    where: active.length ? `WHERE ${active.map(([sql]) => sql).join(' AND ')}` : '',
    params: active.flatMap(([, ...values]) => values),
  };
}

// Search several columns with LIKE. % and _ typed by the user are escaped.
function searchIn(columns, text) {
  if (!text) return ['', null];
  const pattern = `%${text.replace(/[\\%_]/g, '\\$&')}%`;
  return [`(${columns.map((c) => `${c} LIKE ?`).join(' OR ')})`, ...columns.map(() => pattern)];
}

// Insert a row, then give it a readable code based on its new id (PRJ-00012).
// A random temporary code is used first because the id is not known yet.
async function insertWithCode(run, table, codeColumn, prefix, row) {
  const data = { ...row, [codeColumn]: crypto.randomUUID() };
  const columns = Object.keys(data);
  const result = await run(
    `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
    Object.values(data));
  const code = `${prefix}-${String(result.insertId).padStart(5, '0')}`;
  await run(`UPDATE ${table} SET ${codeColumn} = ? WHERE id = ?`, [code, result.insertId]);
  return { id: result.insertId, code };
}

module.exports = { buildWhere, searchIn, insertWithCode };
