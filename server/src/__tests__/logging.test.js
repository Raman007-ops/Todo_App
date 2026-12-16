import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import request from 'supertest';

import app from '../server.js';
import logger from '../config/logger.js';

describe('HTTP request logging with pino-http (correlation ID)', () => {
  let infoSpy;

  beforeEach(() => {
    // Spy on the real logger's info method and suppress output.
    infoSpy = vi.spyOn(logger, 'info').mockImplementation(() => {});
  });

  afterEach(() => {
    infoSpy.mockRestore();
  });

  it('logs every incoming request through the centralized logger', async () => {
    await request(app).get('/health/live').expect(200);
    expect(infoSpy).toHaveBeenCalled();
  });
});
