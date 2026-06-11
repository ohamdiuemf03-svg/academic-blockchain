import { AppError } from '../utils/AppError.js';

export const errorHandler = (err, req, res, next) => {
    const isOperational = err.isOperational || false;
    const statusCode = err.statusCode || 500;
    const code = err.code || 'INTERNAL_ERROR';
    const message = err.message || 'Internal server error';

    const clientResponse = {
        success: false,
        error: {
            code,
            message: isOperational ? message : 'An error occurred. Please try again later.'
        }
    };

    if (process.env.NODE_ENV === 'development' || !isOperational) {
        clientResponse.error.stack = err.stack;
        if (err.details) clientResponse.error.details = err.details;
    }

    console.error({
        timestamp: new Date().toISOString(),
        path: req.path,
        method: req.method,
        code,
        message: err.message,
        stack: err.stack
    });

    res.status(statusCode).json(clientResponse);
};

export const notFoundHandler = (req, res, next) => {
    const error = new AppError(`Route ${req.originalUrl} not found`, 404, 'NOT_FOUND');
    next(error);
};
