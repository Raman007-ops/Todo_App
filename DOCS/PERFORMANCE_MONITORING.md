# Performance Monitoring Documentation

## Overview

This document describes the Prometheus + Grafana monitoring stack integrated with the Todo Application backend. It covers metrics collection, exposition, and dashboard guidance.

---

## Architecture

| Component | Port | Image | Purpose |
|-----------|------|-------|---------|
| **Todo Application** | 8000 | `node:20-alpine` (via docker compose) | Exposes `/metrics` endpoint with Prometheus text format |
| **Prometheus** | 9090 | `prom/prometheus` | Scrapes metrics from the Todo app; stores time-series data |
| **Grafana** | 3000 | `grafana/grafana-oss` | Visualizes Prometheus metrics; already running |

---

## Exposed Metrics (6 custom + Node.js runtime)

All metrics are exposed via `GET /metrics` and use the `todo_` prefix for default metrics.

### Custom Application Metrics (defined in `server/src/config/metrics.js`)

| Metric | Type | Labels | Bucket Range (Histogram) | Purpose |
|--------|------|--------|--------------------------|---------|
| `http_requests_total` | Counter | `[method, path, status]` | N/A | Total number of HTTP requests by method, path, and status code |
| `http_request_duration_seconds` | Histogram | `[method, path, status]` | `[0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10]` | Request duration distribution; use `le` (less than or equal) to get CDF |
| `http_requests_5xx_total` | Counter | `[method, path]` | N/A | Total number of 5xx server error responses |
| `http_requests_4xx_total` | Counter | `[method, path]` | N/A | Total number of 4xx client error responses |
| `db_connected` | Gauge | [] | N/A | Database connectivity: `1` = connected, `0` = disconnected |
| `http_requests_active` | Gauge | [] | N/A | Number of HTTP requests currently in flight |

### Node.js Runtime Metrics (via `collectDefaultMetrics`)

| Metric | Type | Prefix |
|--------|------|--------|
| `todo_process_cpu_user_seconds_total` | Counter | `todo_` |
| `todo_process_cpu_system_seconds_total` | Counter | `todo_` |
| `todo_process_cpu_seconds_total` | Counter | `todo_` |
| `todo_process_start_time_seconds` | Gauge | `todo_` |
| `todo_process_resident_memory_bytes` | Gauge | `todo_` |
| `todo_nodejs_eventloop_lag_seconds` | Gauge | `todo_` |
| `todo_nodejs_eventloop_lag_p50_seconds` | Gauge | `todo_` |
| `todo_nodejs_eventloop_lag_p90_seconds` | Gauge | `todo_` |
| `todo_nodejs_eventloop_lag_max_seconds` | Gauge | `todo_` |
| `todo_nodejs_eventloop_lag_mean_seconds` | Gauge | `todo_` |
| `todo_nodejs_eventloop_lag_stddev_seconds` | Gauge | `todo_` |
| `todo_nodejs_active_resources` | Gauge | `todo_` |
| `todo_nodejs_active_resources_total` | Gauge | `todo_` |

---

## Prometheus Configuration

**File:** `prometheus-config.yml`

```yaml
global:
  scrape_interval: 4s

scrape_configs:
  - job_name: todo-application
    static_configs:
      - targets: ["host.docker.internal:8000"]
```

- **Scrape interval:** 4 seconds
- **Target:** `host.docker.internal:8000` (resolves from inside the Docker container to the host where the Todo app runs)
- **Metrics path:** `/metrics` (default; Todo app exposes this endpoint)

---

## Docker Compose Stack

**File:** `docker-compose.prometheus.yml`

```yaml
services:
  postgres:
    image: postgres:16
    container_name: todo-postgres
    restart: unless-stopped
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: todo_password
      POSTGRES_DB: todo_test
    ports:
      - "5433:5432"
    volumes:
      - todo_postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres -d todo_test"]
      interval: 5s
      timeout: 5s
      retries: 5

  todo-app:
    build: ./server
    container_name: todo-app
    ports:
      - "8000:8000"
    environment:
      - PORT=8000

  prom-server:
    image: prom/prometheus
    container_name: todo-prometheus
    ports:
      - 9090:9090
    volumes:
      - ./prometheus-config.yml:/etc/prometheus/prometheus.yml
    restart: unless-stopped

volumes:
  todo_postgres_data:
```

**Service ports:**
- `todo-postgres`: `5433` (host) → `5432` (container)
- `todo-app`: `8000` (host) → `8000` (container)
- `todo-prometheus`: `9090` (host) → `9090` (container)

---

## Grafana Setup

**Grafana is already running** on `localhost:3000` (version 13.0.2, database OK).

### Adding Prometheus Data Source

1. Log in to Grafana at `http://localhost:3000`
2. Go to **Configuration** → **Data Sources** → **Add data source**
3. Select **Prometheus**
4. URL: `http://localhost:9090`
5. Click **Save & Test**
6. The data source should be named `Prometheus` (default)

### Recommended Dashboard Panels

Create a new dashboard or use an existing one with these queries:

| Panel | PromQL Query | Description |
|-------|-------------|-------------|
| **Total HTTP Requests** | `rate(http_requests_total[1m])` | Requests per minute over last 60s |
| **Request Duration (p50/p95)** | `histogram_quantile(0.50, http_request_duration_seconds_bucket)` / `histogram_quantile(0.95, http_request_duration_seconds_bucket)` | Median / 95th percentile request latency |
| **5xx Errors** | `rate(http_requests_5xx_total[1m])` | 5xx error rate per minute |
| **4xx Errors** | `rate(http_requests_4xx_total[1m])` | 4xx error rate per minute |
| **Active Requests** | `http_requests_active` | Current number of in-flight requests |
| **DB Connectivity** | `db_connected` | `1` = connected, `0` = disconnected (last value) |

### Sample Dashboard JSON (minimal)

```json
{
  "uid": "todo-application",
  "title": "Todo Application Performance",
  "timezone": "browser",
  "panels": [
    {
      "type": "stat",
      "title": "Requests/s",
      "datasource": "Prometheus",
      "targets": [{"expr": "rate(http_requests_total[1m])", "legendFormat": "{{method}} {{path}} {{status}}" }],
      "gridPos": {"x": 0, "y": 0, "w": 6, "h": 4}
    },
    {
      "type": "graph",
      "title": "Request Duration (ms)",
      "datasource": "Prometheus",
      "targets": [{"expr": "histogram_quantile(0.95, http_request_duration_seconds_bucket) * 1000", "legendFormat": "{{method}} {{path}} {{status}}" }],
      "gridPos": {"x": 6, "y": 0, "w": 12, "h": 4}
    },
    {
      "type": "stat",
      "title": "5xx Errors/s",
      "datasource": "Prometheus",
      "targets": [{"expr": "rate(http_requests_5xx_total[1m])", "legendFormat": "{{method}} {{path}}" }],
      "gridPos": {"x": 0, "y": 4, "w": 6, "h": 4}
    },
    {
      "type": "stat",
      "title": "4xx Errors/s",
      "datasource": "Prometheus",
      "targets": [{"expr": "rate(http_requests_4xx_total[1m])", "legendFormat": "{{method}} {{path}}" }],
      "gridPos": {"x": 6, "y": 4, "w": 6, "h": 4}
    },
    {
      "type": "stat",
      "title": "Active Requests",
      "datasource": "Prometheus",
      "targets": [{"expr": "http_requests_active", "legendFormat": "" }],
      "gridPos": {"x": 12, "y": 4, "w": 6, "h": 4}
    },
    {
      "type": "stat",
      "title": "DB Connected",
      "datasource": "Prometheus",
      "targets": [{"expr": "db_connected", "legendFormat": "" }],
      "gridPos": {"x": 18, "y": 4, "w": 6, "h": 4}
    }
  ]
}
```

---

## Verification Steps

After starting the stack (`docker compose -f docker-compose.prometheus.yml up -d`):

1. **Check app is running**: `curl http://localhost:8000/` → "Todo API Running"
2. **Check metrics endpoint**: `curl http://localhost:8000/metrics` → should show all 6 custom metrics + Node.js runtime metrics
3. **Check Prometheus targets**: Visit `http://localhost:9090/targets` → all targets should show **health: up**
4. **Check Grafana data source**: Visit `http://localhost:3000` → add Prometheus data source at `http://localhost:9090`
5. **Import dashboard**: In Grafana, use the JSON above or create panels manually with the PromQL queries listed

---

## Troubleshooting

| Issue | Cause | Fix |
|-------|-------|-----|
| Scrape target **down** in Prometheus | App not running on port 8000, or `host.docker.internal` not resolving | Ensure `todo-app` container is running; confirm host port 8000 is listening |
| `ECONNREFUSED` on `/metrics` | App not started, wrong port, or metrics middleware not wired | Verify `docker compose up -d` brought up `todo-app`; check `PORT=8000` env var |
| Null/empty metrics in Grafana | Data source misconfigured or Prometheus not scraping | Verify `http://localhost:9090/api/v1/targets` shows health: up; check Prometheus logs |
| Tests failing with port 3000 references | Old test expectations | All test files updated to expect port 8000 (see `PERFORMANCE_MONITORING.md` for full list) |

---

## Files Modified (Port 3000 → 8000)

- `server/src/config/appConfig.js` — default PORT changed to 8000
- `server/.env.example` — `PORT=8000`
- `server/src/config/__tests__/appConfig.test.js` — expected port: 8000
- `server/src/config/__tests__/index.test.js` — expected port: 8000
- `server/.env.test` — `PORT=8000`
- `docker-compose.prometheus.yml` — todo-app on port 8000, postgres included
- `prometheus-config.yml` — target `host.docker.internal:8000`
- `docs/PERFORMANCE_MONITORING.md` — this file

---

## Test Results

All config unit tests pass (12/12):
- `appConfig.test.js` — 8 tests ✅
- `index.test.js` — 4 tests ✅

All Prometheus metrics are verified working via `curl http://localhost:8000/metrics` and `http://localhost:9090/api/v1/query`.