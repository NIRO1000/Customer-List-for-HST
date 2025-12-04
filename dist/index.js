// server/index.ts
import express2 from "express";

// server/routes.ts
import { createServer } from "http";

// shared/schema.ts
import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
var customerLists = pgTable("customer_lists", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  emailBody: text("email_body").notNull(),
  eventName: text("event_name").notNull(),
  eventDate: text("event_date").notNull(),
  venue: text("venue").notNull(),
  generatedDate: text("generated_date").notNull(),
  totalCustomers: integer("total_customers").notNull(),
  totalSeats: integer("total_seats").notNull(),
  customers: text("customers").notNull(),
  // JSON string of customer array
  receivedAt: text("received_at").notNull()
});
var insertCustomerListSchema = createInsertSchema(customerLists).pick({
  emailBody: true,
  eventName: true,
  eventDate: true,
  venue: true,
  generatedDate: true,
  totalCustomers: true,
  totalSeats: true,
  customers: true,
  receivedAt: true
});

// server/storage.ts
import { drizzle } from "drizzle-orm/neon-serverless";
import { Pool, neonConfig } from "@neondatabase/serverless";
import { desc } from "drizzle-orm";
import ws from "ws";
neonConfig.webSocketConstructor = ws;
var DatabaseStorage = class {
  db;
  constructor() {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    this.db = drizzle(pool);
  }
  async saveCustomerList(insertCustomerList) {
    const result = await this.db.insert(customerLists).values(insertCustomerList).returning();
    return result[0];
  }
  async getLatestCustomerList() {
    const result = await this.db.select().from(customerLists).orderBy(desc(customerLists.receivedAt)).limit(1);
    return result[0];
  }
};
var storage = new DatabaseStorage();

// server/routes.ts
import { z } from "zod";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import { Pool as Pool2 } from "@neondatabase/serverless";
var webhookPayloadSchema = z.object({
  emailBody: z.string(),
  webhookToken: z.string().optional()
});
var passwordSchema = z.object({
  password: z.string()
});
function parseEmailBody(emailBody) {
  const lines = emailBody.split(/\r?\n/).filter((line) => line.trim());
  let generatedDate = "";
  for (let i = 0; i < Math.min(lines.length, 30); i++) {
    if (lines[i].includes("Generated On:")) {
      generatedDate = lines[i].replace(/.*Generated On:\s*/, "").trim();
      break;
    }
  }
  let eventName = "";
  let eventDate = "";
  let venue = "";
  for (let i = 0; i < Math.min(lines.length, 30); i++) {
    const line = lines[i].split("	")[0].trim();
    if (line.includes(" on ") && line.match(/\d{2}-\d{2}-\d{4}/)) {
      const eventMatch = line.match(/^(.+?)\s+on\s+(.+)$/);
      if (eventMatch) {
        eventName = eventMatch[1].trim();
        eventDate = eventMatch[2].trim();
      }
      if (i > 0) {
        const prevLine = lines[i - 1].split("	")[0].trim();
        if (prevLine && !prevLine.includes(":") && !prevLine.includes("for Event")) {
          venue = prevLine;
        }
      }
      break;
    }
  }
  let customerStartIndex = lines.findIndex(
    (line) => line.includes("Customer #") && line.includes("Order #")
  );
  if (customerStartIndex === -1) {
    customerStartIndex = lines.findIndex(
      (line) => line.trim() === "Print Status"
    );
  }
  const customers = [];
  if (customerStartIndex !== -1) {
    const firstDataLine = lines[customerStartIndex + 1] || "";
    const isNewlineSeparated = firstDataLine.trim().match(/^\d+$/) !== null;
    if (isNewlineSeparated) {
      for (let i = customerStartIndex + 1; i < lines.length; i += 7) {
        if (i + 6 >= lines.length) break;
        const customerId = lines[i]?.trim() || "";
        const orderId = lines[i + 1]?.trim() || "";
        const name = lines[i + 2]?.trim() || "";
        const seatCountStr = lines[i + 3]?.trim() || "0";
        const section = lines[i + 4]?.trim() || "";
        const seats = lines[i + 5]?.trim() || "";
        const printStatus = lines[i + 6]?.trim() || "";
        const row = "";
        if (!orderId || !name) continue;
        const seatCount = parseInt(seatCountStr) || 0;
        const nameParts = name.split(/[,\s]+/).filter((p) => p.length > 0);
        const initials = nameParts.slice(0, 2).map((p) => p[0]?.toUpperCase()).join("");
        customers.push({
          customerId,
          orderId,
          name,
          seatCount,
          section,
          row,
          seats,
          printStatus,
          initials
        });
      }
    } else {
      for (let i = customerStartIndex + 1; i < lines.length; i++) {
        const line = lines[i];
        if (!line || !line.trim()) continue;
        let customerId = "";
        let orderId = "";
        let name = "";
        let seatCount = 0;
        let section = "";
        let row = "";
        let seats = "";
        let printStatus = "";
        if (line.includes("	")) {
          const parts = line.split("	").map((p) => p.trim());
          if (parts.length >= 8) {
            customerId = parts[0];
            orderId = parts[1];
            name = parts[2];
            seatCount = parseInt(parts[3]) || 0;
            section = parts[4];
            row = parts[5] || "";
            seats = parts[6];
            printStatus = parts[7];
          }
        } else if (line.includes("|")) {
          const parts = line.split("|").map((p) => p.trim());
          if (parts.length >= 8) {
            customerId = parts[0];
            orderId = parts[1];
            name = parts[2];
            seatCount = parseInt(parts[3]) || 0;
            section = parts[4];
            row = parts[5];
            seats = parts[6];
            printStatus = parts[7];
          }
        } else {
          const compactMatch = line.match(/^(\d+)(\d{10})(.+?)(\d+)(General Admission)([\d\-]+)(\d+)\s+of\s+(\d+)\s+Tickets?\s+Printed/);
          if (compactMatch) {
            customerId = compactMatch[1];
            orderId = compactMatch[2];
            name = compactMatch[3].trim();
            seatCount = parseInt(compactMatch[4]);
            section = compactMatch[5];
            seats = compactMatch[6];
            const printedCount = compactMatch[7];
            const totalCount = compactMatch[8];
            printStatus = `${printedCount} of ${totalCount} Tickets Printed`;
            row = seats.match(/^(\d+)/) ? seats.match(/^(\d+)/)?.[1] || "" : "";
          }
        }
        if (!orderId || !name) continue;
        const nameParts = name.split(/[,\s]+/).filter((p) => p.length > 0);
        const initials = nameParts.slice(0, 2).map((p) => p[0]?.toUpperCase()).join("");
        customers.push({
          customerId,
          orderId,
          name,
          seatCount,
          section,
          row,
          seats,
          printStatus,
          initials
        });
      }
    }
  }
  const totalCustomers = customers.length;
  const totalSeats = customers.reduce((sum, customer) => sum + customer.seatCount, 0);
  const printedTickets = customers.reduce((sum, customer) => {
    const match = customer.printStatus.match(/(\d+)\s+of\s+\d+/);
    return sum + (match ? parseInt(match[1]) : 0);
  }, 0);
  const gaSeats = customers.filter((c) => c.section.toLowerCase().includes("general")).reduce((sum, c) => sum + c.seatCount, 0);
  return {
    eventName,
    eventDate,
    venue,
    generatedDate,
    customers,
    totalCustomers,
    totalSeats,
    printedTickets,
    gaSeats
  };
}
async function registerRoutes(app2) {
  if (!process.env.SESSION_SECRET) {
    throw new Error("SESSION_SECRET environment variable is required for secure session management");
  }
  if (!process.env.ACCESS_PASSWORD) {
    throw new Error("ACCESS_PASSWORD environment variable is required for authentication");
  }
  if (!process.env.WEBHOOK_TOKEN) {
    throw new Error("WEBHOOK_TOKEN environment variable is required for webhook security");
  }
  app2.set("trust proxy", 1);
  const PostgresSessionStore = connectPgSimple(session);
  const sessionPool = new Pool2({ connectionString: process.env.DATABASE_URL });
  app2.use(session({
    store: new PostgresSessionStore({
      pool: sessionPool,
      createTableIfMissing: true
    }),
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: process.env.NODE_ENV === "production",
      httpOnly: true,
      maxAge: 24 * 60 * 60 * 1e3,
      // 24 hours
      sameSite: "lax"
    }
  }));
  app2.post("/api/verify-password", async (req, res) => {
    try {
      const { password } = passwordSchema.parse(req.body);
      const correctPassword = process.env.ACCESS_PASSWORD;
      if (password === correctPassword) {
        req.session.authenticated = true;
        await new Promise((resolve, reject) => {
          req.session.save((err) => err ? reject(err) : resolve());
        });
        res.json({ success: true, message: "Authentication successful" });
      } else {
        res.status(401).json({ success: false, message: "Incorrect password" });
      }
    } catch (error) {
      console.error("Password verification error:", error);
      res.status(400).json({
        success: false,
        message: "Invalid request"
      });
    }
  });
  app2.get("/api/check-auth", async (req, res) => {
    res.json({ authenticated: req.session.authenticated === true });
  });
  app2.post("/api/logout", async (req, res) => {
    req.session.destroy((err) => {
      if (err) {
        console.error("Logout error:", err);
        res.status(500).json({ success: false });
      } else {
        res.json({ success: true });
      }
    });
  });
  app2.post("/api/customer-list", async (req, res) => {
    try {
      const expectedToken = process.env.WEBHOOK_TOKEN;
      const receivedToken = req.body.webhookToken || req.headers["x-webhook-token"];
      if (receivedToken !== expectedToken) {
        console.warn("Webhook authentication failed - invalid token");
        res.status(401).json({
          message: "Unauthorized. Invalid webhook token.",
          hint: "Include webhookToken in request body or X-Webhook-Token in headers"
        });
        return;
      }
      const payload = webhookPayloadSchema.parse(req.body);
      const parsedData = parseEmailBody(payload.emailBody);
      const customerListData = {
        emailBody: payload.emailBody,
        eventName: parsedData.eventName,
        eventDate: parsedData.eventDate,
        venue: parsedData.venue,
        generatedDate: parsedData.generatedDate,
        totalCustomers: parsedData.totalCustomers,
        totalSeats: parsedData.totalSeats,
        customers: JSON.stringify(parsedData.customers),
        receivedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      const validatedData = insertCustomerListSchema.parse(customerListData);
      const savedCustomerList = await storage.saveCustomerList(validatedData);
      res.json({
        message: "Customer list received and processed successfully",
        id: savedCustomerList.id,
        totalCustomers: parsedData.totalCustomers,
        totalSeats: parsedData.totalSeats
      });
    } catch (error) {
      console.error("Error processing customer list:", error);
      res.status(400).json({
        message: "Failed to process customer list",
        error: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });
  app2.get("/api/customer-list", async (req, res) => {
    if (!req.session.authenticated) {
      res.status(401).json({ message: "Unauthorized. Please log in." });
      return;
    }
    try {
      const customerList = await storage.getLatestCustomerList();
      if (!customerList) {
        res.json({ data: null });
        return;
      }
      const customers = JSON.parse(customerList.customers);
      const response = {
        data: {
          id: customerList.id,
          eventName: customerList.eventName,
          eventDate: customerList.eventDate,
          venue: customerList.venue,
          generatedDate: customerList.generatedDate,
          totalCustomers: customerList.totalCustomers,
          totalSeats: customerList.totalSeats,
          customers,
          receivedAt: customerList.receivedAt
        }
      };
      res.json(response);
    } catch (error) {
      console.error("Error fetching customer list:", error);
      res.status(500).json({
        message: "Failed to fetch customer list",
        error: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });
  const httpServer = createServer(app2);
  return httpServer;
}

// server/vite.ts
import express from "express";
import fs from "fs";
import path2 from "path";
import { createServer as createViteServer, createLogger } from "vite";

// vite.config.ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import runtimeErrorOverlay from "@replit/vite-plugin-runtime-error-modal";
var vite_config_default = defineConfig({
  plugins: [
    react(),
    runtimeErrorOverlay(),
    ...process.env.NODE_ENV !== "production" && process.env.REPL_ID !== void 0 ? [
      await import("@replit/vite-plugin-cartographer").then(
        (m) => m.cartographer()
      ),
      await import("@replit/vite-plugin-dev-banner").then(
        (m) => m.devBanner()
      )
    ] : []
  ],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "client", "src"),
      "@shared": path.resolve(import.meta.dirname, "shared"),
      "@assets": path.resolve(import.meta.dirname, "attached_assets")
    }
  },
  root: path.resolve(import.meta.dirname, "client"),
  build: {
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true
  },
  server: {
    fs: {
      strict: true,
      deny: ["**/.*"]
    }
  }
});

// server/vite.ts
import { nanoid } from "nanoid";
var viteLogger = createLogger();
function log(message, source = "express") {
  const formattedTime = (/* @__PURE__ */ new Date()).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true
  });
  console.log(`${formattedTime} [${source}] ${message}`);
}
async function setupVite(app2, server) {
  const serverOptions = {
    middlewareMode: true,
    hmr: { server },
    allowedHosts: true
  };
  const vite = await createViteServer({
    ...vite_config_default,
    configFile: false,
    customLogger: {
      ...viteLogger,
      error: (msg, options) => {
        viteLogger.error(msg, options);
        process.exit(1);
      }
    },
    server: serverOptions,
    appType: "custom"
  });
  app2.use(vite.middlewares);
  app2.use("*", async (req, res, next) => {
    const url = req.originalUrl;
    try {
      const clientTemplate = path2.resolve(
        import.meta.dirname,
        "..",
        "client",
        "index.html"
      );
      let template = await fs.promises.readFile(clientTemplate, "utf-8");
      template = template.replace(
        `src="/src/main.tsx"`,
        `src="/src/main.tsx?v=${nanoid()}"`
      );
      const page = await vite.transformIndexHtml(url, template);
      res.status(200).set({ "Content-Type": "text/html" }).end(page);
    } catch (e) {
      vite.ssrFixStacktrace(e);
      next(e);
    }
  });
}
function serveStatic(app2) {
  const distPath = path2.resolve(import.meta.dirname, "public");
  if (!fs.existsSync(distPath)) {
    throw new Error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`
    );
  }
  app2.use(express.static(distPath));
  app2.use("*", (_req, res) => {
    res.sendFile(path2.resolve(distPath, "index.html"));
  });
}

// server/index.ts
var app = express2();
app.use(express2.json({
  verify: (req, _res, buf) => {
    req.rawBody = buf;
  }
}));
app.use(express2.urlencoded({ extended: false }));
app.use((req, res, next) => {
  const start = Date.now();
  const path3 = req.path;
  let capturedJsonResponse = void 0;
  const originalResJson = res.json;
  res.json = function(bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };
  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path3.startsWith("/api")) {
      let logLine = `${req.method} ${path3} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }
      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "\u2026";
      }
      log(logLine);
    }
  });
  next();
});
(async () => {
  try {
    const nodeEnv = process.env.NODE_ENV || "development";
    log(`Starting server in ${nodeEnv} mode`);
    const requiredSecrets = ["DATABASE_URL", "SESSION_SECRET"];
    const missingSecrets = requiredSecrets.filter((secret) => !process.env[secret]);
    if (missingSecrets.length > 0) {
      console.error(`FATAL: Missing required environment variables: ${missingSecrets.join(", ")}`);
      process.exit(1);
    }
    log("Registering routes...");
    const server = await registerRoutes(app);
    log("Routes registered successfully");
    app.use((err, _req, res, _next) => {
      const status = err.status || err.statusCode || 500;
      const message = err.message || "Internal Server Error";
      console.error("Error handling request:", err);
      res.status(status).json({ message });
    });
    if (nodeEnv === "development") {
      log("Setting up Vite development server...");
      await setupVite(app, server);
      log("Vite setup complete");
    } else {
      log("Setting up static file serving for production...");
      serveStatic(app);
      log("Static file serving configured");
    }
    const port = parseInt(process.env.PORT || "5000", 10);
    log(`Attempting to start server on port ${port}...`);
    server.listen({
      port,
      host: "0.0.0.0",
      reusePort: true
    }, () => {
      log(`\u2713 Server successfully started on port ${port}`);
      log(`\u2713 Environment: ${nodeEnv}`);
      log(`\u2713 Ready to accept connections`);
    });
    server.on("error", (err) => {
      console.error("FATAL: Server error:", err);
      process.exit(1);
    });
  } catch (error) {
    console.error("FATAL: Failed to start server:", error);
    console.error("Stack trace:", error instanceof Error ? error.stack : "No stack trace available");
    process.exit(1);
  }
})();
