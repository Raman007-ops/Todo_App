import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import userRoutes from "./features/users/userRoutes.js";
import todoRoutes from "./features/Todos/TodoRoutes.js";
import accountRoutes from "./features/auth/accountRoutes.js";
import { notFoundHandler } from "./middleware/not-found.js";
import { errorHandler } from "./middleware/error-handler.js";
import { requestIdMiddleware } from "./middleware/request-id.js";
import rateLimit from "express-rate-limit";
import config from "./config/index.js";
import logger from "./config/logger.js";
import { setupSwagger } from "./config/swagger.js";
import { metrics, httpRequestsTotal, httpRequestDuration, httpRequests5xx, httpRequests4xx, dbConnected, httpRequestsActive } from "./config/metrics.js";

const app = express();


app.use(cors({
  origin: config.app.allowedOrigins,
  credentials: true,
}));
app.use(helmet());
app.use(express.json());
app.use(cookieParser());


const limiter = rateLimit;


// Skip rate limiting in test environment; also controlled via config flag
if (!config.app.enableRateLimit) {
  // No rate limiting anywhere
} else {
  app.use('/v1/', limiter({ windowMs: 15 * 60 * 1000, max: 100 }));

  const authLimiter = limiter({ windowMs: 15 * 60 * 1000, max: 5 });
  app.use('/v1/auth', authLimiter);

  const refreshLimiter = limiter({ windowMs: 15 * 60 * 1000, max: 10 });
  app.use('/v1/auth/refresh', refreshLimiter);
}


app.use(requestIdMiddleware);

// HTTP request logging with correlation ID — every request gets a
// structured log entry tying it to req.requestId (X-Request-Id).
app.use(pinoHttp({
  logger,
  genReqId: (req) => req.requestId,
  redact: ['password', 'passwor*', '*token*', '*credential*', 'authorization', 'auth'],
}));

// Metrics middleware — track every request
app.use((req, res, next) => {
  httpRequestsActive.inc();
  const end = httpRequestDuration.startTimer({ method: req.method, path: req.path });
  res.on('finish', () => {
    httpRequestsActive.dec();
    end({ status: res.statusCode });
    httpRequestsTotal.inc({ method: req.method, path: req.path, status: res.statusCode });
    if (res.statusCode >= 500) {
      httpRequests5xx.inc({ method: req.method, path: req.path });
    } else if (res.statusCode >= 400) {
      httpRequests4xx.inc({ method: req.method, path: req.path });
    }
  });
  next();
});

app.get("/metrics", async (req, res) => {
  res.set('Content-Type', metrics.contentType);
  res.send(await metrics.metrics());
});

app.get("/", (req, res) => {
  res.send("Todo API Running");
});

app.get("/health/live", (req, res) => {
  dbConnected.set(1);
  res.status(200).json({ status: "ok" });
});

app.get("/health/ready", async (req, res, next) => {
  try {
    const { db } = await import("./db/index.js");
    const { sql } = await import("drizzle-orm");
    await db.execute(sql`SELECT 1`);
    dbConnected.set(1);
    res.status(200).json({ status: "ok", database: "ok" });
  } catch (error) {
    dbConnected.set(0);
    res.status(503).json({ status: "unavailable", database: "unreachable" });
  }
});

app.use("/v1/auth", userRoutes);
app.use("/v1/tasks", todoRoutes);
app.use("/v1/account", accountRoutes);

// Setup Swagger documentation - must be mounted before error handlers
setupSwagger(app);

app.use(notFoundHandler);


app.use(errorHandler);

const PORT = config.app.port;

if (config.app.startServer) {
  app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
    console.log(`Swagger documentation available at http://localhost:${PORT}/api-docs`);
  });
}

export default app;