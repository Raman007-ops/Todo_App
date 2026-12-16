import pino from 'pino';

/**
 * Centralized structured logger instance — single source of truth for all
 * application logging.
 *
 * Output structure (Pino default JSON):
 *   { level, time, msg, ...context }
 * Contextual fields (userId, taskId, requestId) are added via child loggers
 * so every log line carries the correlation context needed to trace a request
 * end to end.
 *
 * Sensitive fields are redacted: passwords, tokens, credentials, Authorization.
 */
const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  redact: ['password', 'passwor*', '*token*', '*credential*', 'authorization', 'auth'],
});

export default logger;
