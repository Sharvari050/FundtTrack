// Every error ends up here and becomes a clean JSON reply.
const ApiError = require('../utils/ApiError');

function notFound(req, res, next) {
  next(new ApiError(404, 'API address not found.'));
}

// Express recognises an error handler by its four parameters.
function errorHandler(error, req, res, next) { // eslint-disable-line no-unused-vars
  let { status, message, fields } = error;

  // Translate common MySQL errors into messages people can understand.
  if (error.code === 'ER_DUP_ENTRY') [status, message] = [409, 'A record with the same name, code or email already exists.'];
  if (error.code === 'ER_ROW_IS_REFERENCED_2') [status, message] = [409, 'This record is in use by other records, so it cannot be deleted.'];
  if (error.code === 'ER_NO_REFERENCED_ROW_2') [status, message] = [400, 'A selected record no longer exists.'];
  if (error.type === 'entity.parse.failed') message = 'The request is not valid JSON.';

  if (!status || status >= 500) {
    console.error(error); // full details stay in the server log only
    status = 500;
    message = 'Something went wrong on the server. Please try again.';
  }
  res.status(status).json({ error: message, ...(fields && { fields }) });
}

module.exports = { notFound, errorHandler };
