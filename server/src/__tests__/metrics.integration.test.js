import { describe, it, expect } from 'vitest';
import request from 'supertest';

import app from '../server.js';

describe('Prometheus metrics integration', () => {
  it('exposes /metrics endpoint in Prometheus text format', async () => {
    const res = await request(app).get('/metrics');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/plain');
    expect(res.text).toContain('http_requests_total');
  });

  it('includes http_request_duration_seconds histogram in metrics output', async () => {
    const res = await request(app).get('/metrics');
    expect(res.text).toContain('http_request_duration_seconds');
  });

  it('includes http_requests_5xx_total counter in metrics output', async () => {
    const res = await request(app).get('/metrics');
    expect(res.text).toContain('http_requests_5xx_total');
  });

  it('includes http_requests_4xx_total counter in metrics output', async () => {
    const res = await request(app).get('/metrics');
    expect(res.text).toContain('http_requests_4xx_total');
  });

  it('includes db_connected gauge in metrics output', async () => {
    const res = await request(app).get('/metrics');
    expect(res.text).toContain('db_connected');
  });

  it('includes http_requests_active gauge in metrics output', async () => {
    const res = await request(app).get('/metrics');
    expect(res.text).toContain('http_requests_active');
  });
});
