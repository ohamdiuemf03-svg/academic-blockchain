import { AppError } from '../utils/AppError.js';

export const validate = (schema) => {
    return (req, res, next) => {
        try {
            const result = schema.parse(req.body);
            req.validated = result;
            next();
        } catch (error) {
            if (error.name === 'ZodError') {
                const messages = error.errors.map(e => `${e.path.join('.')}: ${e.message}`);
                next(new AppError('Validation failed', 400, 'VALIDATION_ERROR', messages));
            } else {
                next(error);
            }
        }
    };
};

export const validateParams = (schema) => {
    return (req, res, next) => {
        try {
            const result = schema.parse(req.params);
            req.validatedParams = result;
            next();
        } catch (error) {
            if (error.name === 'ZodError') {
                const messages = error.errors.map(e => `${e.path.join('.')}: ${e.message}`);
                next(new AppError('Validation failed', 400, 'VALIDATION_ERROR', messages));
            } else {
                next(error);
            }
        }
    };
};
