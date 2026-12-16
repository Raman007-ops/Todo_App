import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest';

// Mutable state shared between the mock factory and the tests
const mockState = {
  createdMetrics: [],
  registryInstance: null,
};

vi.mock('prom-client', () => {
  return {
    Registry: class {
      constructor() {
        mockState.registryInstance = this;
        this._metrics = [];
      }
      registerMetric(m) {
        this._metrics.push(m);
        mockState.createdMetrics.push(m);
      }
      getMetricsAsString() { return ''; }
    },
    register: { getMetricsAsString: vi.fn(() => '') },
    Counter: class {
      constructor(opts) {
        this.name = opts.name;
        this.type = 'counter';
        this.opts = opts;
        if (opts.registers) opts.registers.forEach((r) => r.registerMetric(this));
      }
      inc() {}
      labels() { return this; }
    },
    Histogram: class {
      constructor(opts) {
        this.name = opts.name;
        this.type = 'histogram';
        this.opts = opts;
        if (opts.registers) opts.registers.forEach((r) => r.registerMetric(this));
      }
      observe() {}
      startTimer() { return () => 0; }
    },
    Gauge: class {
      constructor(opts) {
        this.name = opts.name;
        this.type = 'gauge';
        this.opts = opts;
        if (opts.registers) opts.registers.forEach((r) => r.registerMetric(this));
      }
      set() {}
      inc() {}
      dec() {}
    },
    collectDefaultMetrics: vi.fn(),
  };
});

describe('metrics.js — prom-client metrics registry', () => {
  beforeEach(() => {
    mockState.createdMetrics = [];
    mockState.registryInstance = null;
    vi.resetModules();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('exports a default prom-client Registry instance', async () => {
    const { default: metrics } = await import('../metrics.js');
    expect(metrics).toBeDefined();
    expect(typeof metrics.getMetricsAsString).toBe('function');
  });

  test('registers http_requests_total counter metric', async () => {
    await import('../metrics.js');
    const m = mockState.createdMetrics.find((x) => x.name === 'http_requests_total');
    expect(m).toBeDefined();
    expect(m.type).toBe('counter');
  });

  test('registers http_request_duration_seconds histogram metric', async () => {
    await import('../metrics.js');
    const m = mockState.createdMetrics.find((x) => x.name === 'http_request_duration_seconds');
    expect(m).toBeDefined();
    expect(m.type).toBe('histogram');
  });

  test('registers http_requests_5xx_total counter metric', async () => {
    await import('../metrics.js');
    const m = mockState.createdMetrics.find((x) => x.name === 'http_requests_5xx_total');
    expect(m).toBeDefined();
    expect(m.type).toBe('counter');
  });

  test('registers http_requests_4xx_total counter metric', async () => {
    await import('../metrics.js');
    const m = mockState.createdMetrics.find((x) => x.name === 'http_requests_4xx_total');
    expect(m).toBeDefined();
    expect(m.type).toBe('counter');
  });

  test('registers db_connected gauge metric', async () => {
    await import('../metrics.js');
    const m = mockState.createdMetrics.find((x) => x.name === 'db_connected');
    expect(m).toBeDefined();
    expect(m.type).toBe('gauge');
  });

  test('registers http_requests_active gauge metric', async () => {
    await import('../metrics.js');
    const m = mockState.createdMetrics.find((x) => x.name === 'http_requests_active');
    expect(m).toBeDefined();
    expect(m.type).toBe('gauge');
  });

  test('provides register and getMetricsAsString for exposing metrics', async () => {
    const { default: metrics } = await import('../metrics.js');
    expect(metrics.getMetricsAsString()).toBe('');
    expect(typeof metrics.getMetricsAsString).toBe('function');
  });
});
