// An error with an HTTP status code. Controllers "throw new ApiError(404, ...)"
// and middleware/errorHandler.js turns it into a JSON reply.
class ApiError extends Error {
  constructor(status, message, fields) {
    super(message);
    this.status = status;
    this.fields = fields; // optional: { fieldName: 'what is wrong' }
  }
}

module.exports = ApiError;
