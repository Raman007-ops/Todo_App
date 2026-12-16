import {
  Counter,
  Histogram,
  Gauge,
  Registry,
  collectDefaultMetrics,
} from 'prom-client';

/**
 * Prometheus metrics registry — single source of truth for all application metrics.
 *
 * Metrics:
 *   http_requests_total       — Counter — total HTTP requests (label: method, path, status)
 *   http_request_duration_seconds — Histogram — API response time (label: method, path)
 *   http_requests_5xx_total   — Counter — server error responses
 *   http_requests_4xx_total   — Counter — client error responses
 *   db_connected              — Gauge — database connectivity health (1 = connected, 0 = disconnected)
 *   http_requests_active      — Gauge — number of requests currently in flight
 */
const metrics = new Registry();

collectDefaultMetrics({ register: metrics, prefix: 'todo_' });

const httpRequestsTotal = new Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'path', 'status'],
  registers: [metrics],
});

const httpRequestDuration = new Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'path', 'status'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
  registers: [metrics],
});

const httpRequests5xx = new Counter({
  name: 'http_requests_5xx_total',
  help: 'Total number of HTTP 5xx responses',
  labelNames: ['method', 'path'],
  registers: [metrics],
});

const httpRequests4xx = new Counter({
  name: 'http_requests_4xx_total',
  help: 'Total number of HTTP 4xx responses',
  labelNames: ['method', 'path'],
  registers: [metrics],
});

const dbConnected = new Gauge({
  name: 'db_connected',
  help: 'Database connectivity health (1 = connected, 0 = disconnected)',
  registers: [metrics],
});

const httpRequestsActive = new Gauge({
  name: 'http_requests_active',
  help: 'Number of HTTP requests currently in flight',
  registers: [metrics],
});

export { metrics, httpRequestsTotal, httpRequestDuration, httpRequests5xx, httpRequests4xx, dbConnected, httpRequestsActive };
export default metrics;
