import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { z } from "zod";
import { insertCustomerListSchema, insertManualEntrySchema, type Customer, type ParsedCustomerList } from "@shared/schema";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import { Pool } from "@neondatabase/serverless";

declare module 'express-session' {
  interface SessionData {
    authenticated?: boolean;
  }
}

const webhookPayloadSchema = z.object({
  emailBody: z.string(),
  webhookToken: z.string().optional(),
});

const passwordSchema = z.object({
  password: z.string(),
});

function parseEmailBody(emailBody: string): ParsedCustomerList {
  const lines = emailBody.split(/\r?\n/).filter(line => line.trim());
  
  // Extract generated date - search for "Generated On:" in first 30 lines
  let generatedDate = '';
  for (let i = 0; i < Math.min(lines.length, 30); i++) {
    if (lines[i].includes('Generated On:')) {
      generatedDate = lines[i].replace(/.*Generated On:\s*/, '').trim();
      break;
    }
  }
  
  // Find venue and event info
  // Format: Line with venue (e.g., "Hope Street NEW GA 2022")
  // Followed by event name and date (e.g., "Britannia Waves the Rules on 04-10-2025 07:30 pm")
  let eventName = '';
  let eventDate = '';
  let venue = '';
  
  for (let i = 0; i < Math.min(lines.length, 30); i++) {
    const line = lines[i].split('\t')[0].trim();
    
    // Look for the "on DD-MM-YYYY" pattern for event line
    if (line.includes(' on ') && line.match(/\d{2}-\d{2}-\d{4}/)) {
      const eventMatch = line.match(/^(.+?)\s+on\s+(.+)$/);
      if (eventMatch) {
        eventName = eventMatch[1].trim();
        eventDate = eventMatch[2].trim();
      }
      
      // Try to find venue in previous lines
      if (i > 0) {
        const prevLine = lines[i - 1].split('\t')[0].trim();
        if (prevLine && !prevLine.includes(':') && !prevLine.includes('for Event')) {
          venue = prevLine;
        }
      }
      break;
    }
  }
  
  // Find customer data section - handle both tab-delimited and newline-separated formats
  let customerStartIndex = lines.findIndex(line => 
    line.includes('Customer #') && line.includes('Order #')
  );
  
  // If not found, try newline-separated format (look for "Print Status" as last header field)
  if (customerStartIndex === -1) {
    customerStartIndex = lines.findIndex(line => 
      line.trim() === 'Print Status'
    );
  }
  
  const customers: Customer[] = [];
  
  if (customerStartIndex !== -1) {
    // Detect format: check if next line after header is newline-separated or tab-separated
    const firstDataLine = lines[customerStartIndex + 1] || '';
    const isNewlineSeparated = firstDataLine.trim().match(/^\d+$/) !== null;
    
    if (isNewlineSeparated) {
      // Newline-separated format (Zapier): each field on its own line
      // Format: 7 lines per customer (Customer #, Order #, Name, Seat Count, Section, Seats, Print Status)
      // Note: Row field is in header but not in data
      for (let i = customerStartIndex + 1; i < lines.length; i += 7) {
        if (i + 6 >= lines.length) break;
        
        const customerId = lines[i]?.trim() || '';
        const orderId = lines[i + 1]?.trim() || '';
        const name = lines[i + 2]?.trim() || '';
        const seatCountStr = lines[i + 3]?.trim() || '0';
        const section = lines[i + 4]?.trim() || '';
        const seats = lines[i + 5]?.trim() || '';
        const printStatus = lines[i + 6]?.trim() || '';
        const row = '';
        
        // Skip if essential fields are missing
        if (!orderId || !name) continue;
        
        const seatCount = parseInt(seatCountStr) || 0;
        
        // Generate initials
        const nameParts = name.split(/[,\s]+/).filter(p => p.length > 0);
        const initials = nameParts.slice(0, 2).map(p => p[0]?.toUpperCase()).join('');
        
        customers.push({
          customerId,
          orderId,
          name,
          seatCount,
          section,
          row,
          seats,
          printStatus,
          initials,
        });
      }
    } else {
      // Tab-delimited or other formats
      for (let i = customerStartIndex + 1; i < lines.length; i++) {
        const line = lines[i];
        if (!line || !line.trim()) continue;
        
        let customerId = '';
        let orderId = '';
        let name = '';
        let seatCount = 0;
        let section = '';
        let row = '';
        let seats = '';
        let printStatus = '';
        
        // Try tab-delimited format first (real email format)
        if (line.includes('\t')) {
          const parts = line.split('\t').map(p => p.trim());
          if (parts.length >= 8) {
            customerId = parts[0];
            orderId = parts[1];
            name = parts[2];
            seatCount = parseInt(parts[3]) || 0;
            section = parts[4];
            row = parts[5] || '';
            seats = parts[6];
            printStatus = parts[7];
          }
        } else if (line.includes('|')) {
          // Try pipe-delimited format (for testing)
          const parts = line.split('|').map(p => p.trim());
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
          // Try compact format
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
            row = seats.match(/^(\d+)/) ? seats.match(/^(\d+)/)?.[1] || '' : '';
          }
        }
        
        // Skip if we couldn't parse
        if (!orderId || !name) continue;
        
        // Generate initials
        const nameParts = name.split(/[,\s]+/).filter(p => p.length > 0);
        const initials = nameParts.slice(0, 2).map(p => p[0]?.toUpperCase()).join('');
        
        customers.push({
          customerId,
          orderId,
          name,
          seatCount,
          section,
          row,
          seats,
          printStatus,
          initials,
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
  const gaSeats = customers.filter(c => c.section.toLowerCase().includes('general')).reduce((sum, c) => sum + c.seatCount, 0);
  
  return {
    eventName,
    eventDate,
    venue,
    generatedDate,
    customers,
    totalCustomers,
    totalSeats,
    printedTickets,
    gaSeats,
  };
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Verify required environment variables
  if (!process.env.SESSION_SECRET) {
    throw new Error("SESSION_SECRET environment variable is required for secure session management");
  }
  if (!process.env.ACCESS_PASSWORD) {
    throw new Error("ACCESS_PASSWORD environment variable is required for authentication");
  }
  if (!process.env.WEBHOOK_TOKEN) {
    throw new Error("WEBHOOK_TOKEN environment variable is required for webhook security");
  }
  
  // Trust proxy for secure cookies behind Replit's proxy
  app.set('trust proxy', 1);
  
  // Set up PostgreSQL session store
  const PostgresSessionStore = connectPgSimple(session);
  const sessionPool = new Pool({ connectionString: process.env.DATABASE_URL });
  
  // Set up session middleware with PostgreSQL store
  app.use(session({
    store: new PostgresSessionStore({
      pool: sessionPool,
      createTableIfMissing: true,
    }),
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: process.env.NODE_ENV === 'production',
      httpOnly: true,
      maxAge: 24 * 60 * 60 * 1000, // 24 hours
      sameSite: 'lax',
    }
  }));

  // Password verification endpoint
  app.post("/api/verify-password", async (req, res) => {
    try {
      const { password } = passwordSchema.parse(req.body);
      const correctPassword = process.env.ACCESS_PASSWORD;
      
      if (password === correctPassword) {
        req.session.authenticated = true;
        await new Promise<void>((resolve, reject) => {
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

  // Check authentication status endpoint
  app.get("/api/check-auth", async (req, res) => {
    res.json({ authenticated: req.session.authenticated === true });
  });

  // Logout endpoint
  app.post("/api/logout", async (req, res) => {
    req.session.destroy((err) => {
      if (err) {
        console.error("Logout error:", err);
        res.status(500).json({ success: false });
      } else {
        res.json({ success: true });
      }
    });
  });

  // Webhook endpoint for Zapier
  app.post("/api/customer-list", async (req, res) => {
    try {
      // Verify webhook token
      const expectedToken = process.env.WEBHOOK_TOKEN;
      const receivedToken = req.body.webhookToken || req.headers['x-webhook-token'];
      
      if (receivedToken !== expectedToken) {
        console.warn("Webhook authentication failed - invalid token");
        res.status(401).json({ 
          message: "Unauthorized. Invalid webhook token.",
          hint: "Include webhookToken in request body or X-Webhook-Token in headers"
        });
        return;
      }
      
      const payload = webhookPayloadSchema.parse(req.body);
      
      // Parse the email body
      const parsedData = parseEmailBody(payload.emailBody);
      
      // Create customer list data
      const customerListData = {
        emailBody: payload.emailBody,
        eventName: parsedData.eventName,
        eventDate: parsedData.eventDate,
        venue: parsedData.venue,
        generatedDate: parsedData.generatedDate,
        totalCustomers: parsedData.totalCustomers,
        totalSeats: parsedData.totalSeats,
        customers: JSON.stringify(parsedData.customers),
        receivedAt: new Date().toISOString(),
      };
      
      // Validate with schema
      const validatedData = insertCustomerListSchema.parse(customerListData);
      
      // Save to storage
      const savedCustomerList = await storage.saveCustomerList(validatedData);
      
      res.json({ 
        message: "Customer list received and processed successfully",
        id: savedCustomerList.id,
        totalCustomers: parsedData.totalCustomers,
        totalSeats: parsedData.totalSeats,
      });
    } catch (error) {
      console.error("Error processing customer list:", error);
      res.status(400).json({ 
        message: "Failed to process customer list",
        error: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });

  // API endpoint to get latest customer list (protected)
  app.get("/api/customer-list", async (req, res) => {
    // Check authentication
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
      
      // Parse customers JSON
      const customers: Customer[] = JSON.parse(customerList.customers);
      
      // Get manual entries for this customer list
      const manualEntries = await storage.getManualEntriesByCustomerListId(customerList.id);
      
      // Convert manual entries to Customer format for display
      const manualCustomers: Customer[] = manualEntries.map(entry => ({
        customerId: `MANUAL-${entry.id.substring(0, 8)}`,
        orderId: `${entry.ticketType}-${entry.id.substring(0, 8)}`,
        name: entry.name,
        seatCount: entry.ticketCount,
        section: entry.section || "COMP",
        row: entry.row || "-",
        seats: entry.seats || "-",
        printStatus: `${entry.ticketCount} of ${entry.ticketCount} Tickets Printed`,
        initials: entry.name.split(/[,\s]+/).filter(p => p.length > 0).slice(0, 2).map(p => p[0]?.toUpperCase()).join(''),
      }));
      
      // Merge customers with manual entries
      const allCustomers = [...customers, ...manualCustomers];
      
      // Recalculate totals including manual entries
      const totalCustomers = allCustomers.length;
      const totalSeats = allCustomers.reduce((sum, customer) => sum + customer.seatCount, 0);
      const printedTickets = allCustomers.reduce((sum, customer) => {
        const match = customer.printStatus.match(/(\d+)\s+of\s+\d+/);
        return sum + (match ? parseInt(match[1]) : 0);
      }, 0);
      const gaSeats = allCustomers.filter(c => c.section.toLowerCase().includes('general')).reduce((sum, c) => sum + c.seatCount, 0);
      
      // Calculate available for walk-up (theatre capacity minus total seats)
      const THEATRE_CAPACITY = 85;
      const availableForWalkUp = Math.max(0, THEATRE_CAPACITY - totalSeats);
      
      const response = {
        data: {
          id: customerList.id,
          eventName: customerList.eventName,
          eventDate: customerList.eventDate,
          venue: customerList.venue,
          generatedDate: customerList.generatedDate,
          totalCustomers,
          totalSeats,
          printedTickets,
          gaSeats,
          availableForWalkUp,
          customers: allCustomers,
          manualEntries,
          receivedAt: customerList.receivedAt,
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

  // API endpoint to add manual entry (protected)
  app.post("/api/customer-list/:id/manual-entries", async (req, res) => {
    // Check authentication
    if (!req.session.authenticated) {
      res.status(401).json({ message: "Unauthorized. Please log in." });
      return;
    }
    
    try {
      const customerListId = req.params.id;
      
      // Validate request body with defaults
      const entryData = insertManualEntrySchema.parse({
        ...req.body,
        customerListId,
        createdAt: new Date().toISOString(),
      });
      
      const manualEntry = await storage.createManualEntry(entryData);
      
      res.json({ 
        message: "Manual entry added successfully",
        data: manualEntry
      });
    } catch (error) {
      console.error("Error adding manual entry:", error);
      res.status(400).json({ 
        message: "Failed to add manual entry",
        error: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });
  
  // API endpoint to delete manual entry (protected)
  app.delete("/api/customer-list/:customerListId/manual-entries/:entryId", async (req, res) => {
    // Check authentication
    if (!req.session.authenticated) {
      res.status(401).json({ message: "Unauthorized. Please log in." });
      return;
    }
    
    try {
      const entryId = req.params.entryId;
      
      await storage.deleteManualEntry(entryId);
      
      res.json({ 
        message: "Manual entry deleted successfully"
      });
    } catch (error) {
      console.error("Error deleting manual entry:", error);
      res.status(500).json({ 
        message: "Failed to delete manual entry",
        error: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
