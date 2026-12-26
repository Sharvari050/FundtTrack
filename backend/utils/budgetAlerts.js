// Budget alert rules, in one place. Alerts are calculated from live totals and
// never stored, so they can never be out of date.
const WARNING_RATIO = 0.8;

function getAlert({ approved_budget: budget, utilized_amount: used }) {
  if (used > budget) return { level: 'exceeded', message: 'Expenditure has exceeded the approved budget.' };
  if (used === budget) return { level: 'fully_utilized', message: 'The approved budget is fully utilized.' };
  if (used >= budget * WARNING_RATIO) return { level: 'warning', message: 'Expenditure has reached 80% of the approved budget.' };
  return null;
}

const withAlert = (project) => ({ ...project, alert: getAlert(project) });

module.exports = { getAlert, withAlert };
