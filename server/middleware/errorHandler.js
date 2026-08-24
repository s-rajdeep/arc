const errorHandler = (err, req, res, next) => {
  const statusCode = (res.statusCode && res.statusCode !== 200) ? res.statusCode : (err.status || 500);
  console.error('[API Error]', err.message || err);
  
  res.status(statusCode).json({
    success: false,
    error: err.message || 'An unexpected internal server error occurred.',
    message: err.message || 'An unexpected internal server error occurred.',
    stack: process.env.NODE_ENV === 'production' ? null : err.stack
  });
};

module.exports = errorHandler;
