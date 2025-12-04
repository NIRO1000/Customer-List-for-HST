import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";

const app = express();

declare module 'http' {
  interface IncomingMessage {
    rawBody: unknown
  }
}
app.use(express.json({
  verify: (req, _res, buf) => {
    req.rawBody = buf;
  }
}));
app.use(express.urlencoded({ extended: false }));

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }

      log(logLine);
    }
  });

  next();
});

(async () => {
  try {
    const nodeEnv = process.env.NODE_ENV || 'development';
    log(`Starting server in ${nodeEnv} mode`);
    
    // Check critical environment variables
    const requiredSecrets = ['DATABASE_URL', 'SESSION_SECRET'];
    const missingSecrets = requiredSecrets.filter(secret => !process.env[secret]);
    if (missingSecrets.length > 0) {
      console.error(`FATAL: Missing required environment variables: ${missingSecrets.join(', ')}`);
      process.exit(1);
    }
    
    log('Registering routes...');
    const server = await registerRoutes(app);
    log('Routes registered successfully');

    app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
      const status = err.status || err.statusCode || 500;
      const message = err.message || "Internal Server Error";
      console.error('Error handling request:', err);
      res.status(status).json({ message });
    });

    // importantly only setup vite in development and after
    // setting up all the other routes so the catch-all route
    // doesn't interfere with the other routes
    if (nodeEnv === "development") {
      log('Setting up Vite development server...');
      await setupVite(app, server);
      log('Vite setup complete');
    } else {
      log('Setting up static file serving for production...');
      serveStatic(app);
      log('Static file serving configured');
    }

    // ALWAYS serve the app on the port specified in the environment variable PORT
    // Other ports are firewalled. Default to 5000 if not specified.
    // this serves both the API and the client.
    // It is the only port that is not firewalled.
    const port = parseInt(process.env.PORT || '5000', 10);
    log(`Attempting to start server on port ${port}...`);
    
    server.listen({
      port,
      host: "0.0.0.0",
      reusePort: true,
    }, () => {
      log(`✓ Server successfully started on port ${port}`);
      log(`✓ Environment: ${nodeEnv}`);
      log(`✓ Ready to accept connections`);
    });
    
    // Handle server errors
    server.on('error', (err: Error) => {
      console.error('FATAL: Server error:', err);
      process.exit(1);
    });
    
  } catch (error) {
    console.error('FATAL: Failed to start server:', error);
    console.error('Stack trace:', error instanceof Error ? error.stack : 'No stack trace available');
    process.exit(1);
  }
})();
