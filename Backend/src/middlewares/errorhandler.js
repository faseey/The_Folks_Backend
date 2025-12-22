// lib/middleware/errorHandler.js or src/middleware/errorHandler.js

// Global error handling middleware
const errorHandler = (err, req, res, next) => {
  console.error(' Error:', err);

    if (err.name === 'PrismaClientInitializationError') {
    return res.status(503).json({
      success: false,
      message: 'Database connection failed. Please try again later.',
      error: 'DB_CONNECTION_ERROR',
    });
  }

  if (err.name === 'PrismaClientKnownRequestError') {
    return res.status(503).json({
      success: false,
      message: 'Database request failed. Please try again.',
      error: 'DB_REQUEST_ERROR',
    });
  }

  // Handle Prisma Database Errors
if (err.code === 'P1001' || err.code === 'P2024') {
    // Both mean the DB is unreachable or too busy to respond
    return res.status(503).json({
      success: false,
      message: 'Database connection failed or timed out. Please try again later.',
      error: 'DB_CONNECTION_ERROR',
    });
  }
  if (err.code === 'P1002') {
    // Database timeout
    return res.status(503).json({
      success: false,
      message: 'Database operation timeout. Please try again.',
      error: 'DB_TIMEOUT',
    });
  }

  if (err.code === 'P2025') {
    // Record not found
    return res.status(404).json({
      success: false,
      message: 'Record not found.',
      error: 'NOT_FOUND',
    });
  }

  if (err.code && err.code.startsWith('P')) {
    // Other Prisma errors
    return res.status(400).json({
      success: false,
      message: 'Database operation failed. Please try again.',
      error: err.code,
    });
  }

  //  Handle JWT/Auth Errors
  if (err.name === 'JsonWebTokenError') {
    return res.status(401).json({
      success: false,
      message: 'Invalid token. Please sign in again.',
      error: 'INVALID_TOKEN',
    });
  }

  if (err.name === 'TokenExpiredError') {
    return res.status(401).json({
      success: false,
      message: 'Token expired. Please sign in again.',
      error: 'TOKEN_EXPIRED',
    });
  }

  //  Handle Validation Errors
  if (err.name === 'ValidationError') {
    return res.status(400).json({
      success: false,
      message: 'Validation failed.',
      error: err.message,
    });
  }

  // Handle Network Errors
  if (err.code === 'ECONNREFUSED' || err.code === 'ENOTFOUND') {
    return res.status(503).json({
      success: false,
      message: 'Service temporarily unavailable. Please try again later.',
      error: 'SERVICE_UNAVAILABLE',
    });
  }
  

  // Default error response
  return res.status(500).json({
    success: false,
    message: 'Something went wrong. Please try again later.',
    error: process.env.NODE_ENV === 'development' ? err.message : 'INTERNAL_SERVER_ERROR',
  });
};

module.exports = errorHandler;