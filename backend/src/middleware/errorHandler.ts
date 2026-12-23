import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../errors/AppError.js';

export interface ErrorResponseBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

interface ErrorResponse {
  status: number;
  body: ErrorResponseBody;
}

/** Errors thrown by Express's JSON body parser carry an HTTP status and a type. */
interface BodyParserError {
  status: number;
  type: string;
}

const BODY_PARSER_ERRORS: Record<string, { code: string; message: string }> = {
  'entity.parse.failed': { code: 'INVALID_JSON', message: 'Request body is not valid JSON' },
  'entity.too.large': { code: 'PAYLOAD_TOO_LARGE', message: 'Request body is too large' },
};

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new AppError(404, 'NOT_FOUND', `Route ${req.method} ${req.path} not found`));
};

// Express recognises error handlers by their four parameters, so `_next` must stay.
export const errorHandler: ErrorRequestHandler = (err: unknown, _req, res, _next) => {
  const { status, body } = toErrorResponse(err);
  if (status >= 500) {
    console.error(err);
  }
  res.status(status).json(body);
};

function toErrorResponse(err: unknown): ErrorResponse {
  if (err instanceof AppError) {
    const details = err.details === undefined ? {} : { details: err.details };
    return { status: err.statusCode, body: { error: { code: err.code, message: err.message, ...details } } };
  }

  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message }));
    return {
      status: 400,
      body: { error: { code: 'VALIDATION_ERROR', message: 'Request validation failed', details } },
    };
  }

  if (isBodyParserError(err)) {
    const known = BODY_PARSER_ERRORS[err.type] ?? { code: 'BAD_REQUEST', message: 'Bad request' };
    return { status: err.status, body: { error: known } };
  }

  // Never leak internal details (stack traces, SQL) to the client.
  return { status: 500, body: { error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' } } };
}

function isBodyParserError(err: unknown): err is BodyParserError {
  if (typeof err !== 'object' || err === null) return false;
  const candidate = err as Partial<BodyParserError>;
  return (
    typeof candidate.type === 'string' &&
    typeof candidate.status === 'number' &&
    candidate.status >= 400 &&
    candidate.status < 500
  );
}
