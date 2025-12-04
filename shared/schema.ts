import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const customerLists = pgTable("customer_lists", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  emailBody: text("email_body").notNull(),
  eventName: text("event_name").notNull(),
  eventDate: text("event_date").notNull(),
  venue: text("venue").notNull(),
  generatedDate: text("generated_date").notNull(),
  totalCustomers: integer("total_customers").notNull(),
  totalSeats: integer("total_seats").notNull(),
  customers: text("customers").notNull(), // JSON string of customer array
  receivedAt: text("received_at").notNull(),
});

export const insertCustomerListSchema = createInsertSchema(customerLists).pick({
  emailBody: true,
  eventName: true,
  eventDate: true,
  venue: true,
  generatedDate: true,
  totalCustomers: true,
  totalSeats: true,
  customers: true,
  receivedAt: true,
});

export type InsertCustomerList = z.infer<typeof insertCustomerListSchema>;
export type CustomerList = typeof customerLists.$inferSelect;

export const manualEntries = pgTable("manual_entries", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  customerListId: varchar("customer_list_id").notNull().references(() => customerLists.id, { onDelete: 'cascade' }),
  name: text("name").notNull(),
  ticketCount: integer("ticket_count").notNull(),
  ticketType: text("ticket_type").notNull(),
  section: text("section").default("COMP"),
  row: text("row").default("-"),
  seats: text("seats").default("-"),
  notes: text("notes"),
  createdAt: text("created_at").notNull(),
});

export const insertManualEntrySchema = createInsertSchema(manualEntries).omit({
  id: true,
});

export type InsertManualEntry = z.infer<typeof insertManualEntrySchema>;
export type ManualEntry = typeof manualEntries.$inferSelect;

export interface Customer {
  customerId: string;
  orderId: string;
  name: string;
  seatCount: number;
  section: string;
  row: string;
  seats: string;
  printStatus: string;
  initials: string;
}

export interface ParsedCustomerList {
  eventName: string;
  eventDate: string;
  venue: string;
  generatedDate: string;
  customers: Customer[];
  totalCustomers: number;
  totalSeats: number;
  printedTickets: number;
  gaSeats: number;
}
