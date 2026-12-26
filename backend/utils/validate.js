// A small input validator. Example:
//   const data = validate({ name: { type: 'string', required: true, max: 100 } }, req.body);
// Returns ONLY the fields listed in the rules, already cleaned, or throws a
// 400 error describing every invalid field. Never trust data from the browser.
const ApiError = require('./ApiError');

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isRealDate(text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const date = new Date(`${text}T00:00:00Z`);
  // "2026-02-31" would roll over to March, so compare it with the input.
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text) && text >= '2000-01-01' && text <= '2100-12-31';
}

// Each checker returns { value } when valid or { error } when not.
const checkers = {
  string(raw, rule) {
    if (typeof raw !== 'string') return { error: 'must be text' };
    const value = raw.trim();
    const max = rule.max || 255;
    if (rule.min && value.length < rule.min) return { error: `must be at least ${rule.min} characters` };
    if (value.length > max) return { error: `must be at most ${max} characters` };
    if (rule.pattern && !rule.pattern.test(value)) return { error: rule.message || 'has an invalid format' };
    return { value };
  },
  email(raw) {
    const value = String(raw).trim().toLowerCase();
    return EMAIL.test(value) && value.length <= 150 ? { value } : { error: 'must be a valid email address' };
  },
  money(raw) {
    const text = String(raw).trim();
    if (!/^\d{1,12}(\.\d{1,2})?$/.test(text) || Number(text) <= 0) {
      return { error: 'must be an amount above 0 with at most 2 decimals' };
    }
    return { value: Number(text) };
  },
  id(raw) {
    const value = Number(raw);
    return Number.isInteger(value) && value > 0 && value <= 4294967295 ? { value } : { error: 'must be a valid selection' };
  },
  date(raw) {
    return isRealDate(String(raw)) ? { value: String(raw) } : { error: 'must be a valid date' };
  },
  enum(raw, rule) {
    return rule.values.includes(raw) ? { value: raw } : { error: `must be one of: ${rule.values.join(', ')}` };
  },
  boolean(raw) {
    if (raw === true || raw === 'true') return { value: true };
    if (raw === false || raw === 'false') return { value: false };
    return { error: 'must be true or false' };
  },
};

function validate(rules, input) {
  const source = input && typeof input === 'object' ? input : {};
  const clean = {};
  const errors = {};

  for (const [field, rule] of Object.entries(rules)) {
    const raw = source[field];
    const isEmpty = raw === undefined || raw === null || (typeof raw === 'string' && raw.trim() === '');
    if (isEmpty) {
      if (rule.required) errors[field] = 'is required';
      else clean[field] = rule.default ?? null;
      continue;
    }
    const { value, error } = checkers[rule.type](raw, rule);
    if (error) errors[field] = error;
    else clean[field] = value;
  }

  if (Object.keys(errors).length > 0) {
    const [field, problem] = Object.entries(errors)[0];
    throw new ApiError(400, `${field.replaceAll('_', ' ')} ${problem}`, errors);
  }
  return clean;
}

// Shortcut for ids in the URL, such as /api/projects/7
const idParam = (req, name = 'id') => validate({ [name]: { type: 'id', required: true } }, req.params)[name];

module.exports = { validate, idParam };
