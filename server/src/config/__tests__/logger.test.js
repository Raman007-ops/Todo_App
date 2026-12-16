import { test, expect, vi, describe, beforeEach, afterEach } from 'vitest';

describe('logger.js — centralized Pino structured logger', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('exports a default pino logger instance', async () => {
    vi.mock('pino', () => ({
      default: vi.fn(() => ({
        info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn(), fatal: vi.fn(),
        child: vi.fn(),
      })),
    }));
    const { default: logger } = await import('../logger.js');
    expect(logger).toBeDefined();
    expect(typeof logger.info).toBe('function');
    expect(typeof logger.debug).toBe('function');
    expect(typeof logger.warn).toBe('function');
    expect(typeof logger.error).toBe('function');
    expect(typeof logger.fatal).toBe('function');
  });

  test('logger child accepts contextual fields userId/taskId/requestId', async () => {
    vi.mock('pino', () => ({
      default: vi.fn(() => ({
        info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn(), fatal: vi.fn(),
        child: vi.fn(() => ({ info: vi.fn() })),
      })),
    }));
    const { default: logger } = await import('../logger.js');
    const child = logger.child({ userId: 'user_123', taskId: 'task_456', requestId: 'req_789' });
    expect(child).toBeDefined();
    expect(typeof child.info).toBe('function');
    child.info('Test message');
    expect(logger.child).toHaveBeenCalledWith({ userId: 'user_123', taskId: 'task_456', requestId: 'req_789' });
  });
});
