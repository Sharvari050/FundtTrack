// Rule: the project budgets of a department may never add up to more than the
// funds allocated to it. Call these inside withTransaction().
const ApiError = require('./ApiError');

// Locks the department rows, so two admins saving at the same moment are
// handled one after the other and cannot both use the same money.
async function lockDepartments(run, ids) {
  for (const id of [...new Set(ids)].sort((a, b) => a - b)) {
    const [row] = await run('SELECT id FROM departments WHERE id = ? FOR UPDATE', [id]);
    if (!row) throw new ApiError(400, 'The selected department does not exist.', { department_id: 'does not exist' });
  }
}

// Run AFTER the change: if the total is now too high, the error undoes the change.
async function assertWithinAllocation(run, departmentId) {
  // Plain sums with a locking read, so rows committed by others are included.
  const [{ allocated }] = await run(
    'SELECT COALESCE(SUM(amount), 0) AS allocated FROM fund_allocations WHERE department_id = ? FOR SHARE', [departmentId]);
  const [{ committed }] = await run(
    'SELECT COALESCE(SUM(approved_budget), 0) AS committed FROM projects WHERE department_id = ? FOR SHARE', [departmentId]);
  if (committed > allocated) {
    const short = (committed - allocated).toLocaleString('en-IN');
    throw new ApiError(400, `Project budgets would exceed the funds allocated to this department by ₹${short}.`);
  }
}

module.exports = { lockDepartments, assertWithinAllocation };
