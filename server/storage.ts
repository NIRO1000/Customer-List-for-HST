import { type CustomerList, type InsertCustomerList, customerLists, type ManualEntry, type InsertManualEntry, manualEntries } from "@shared/schema";
import { randomUUID } from "crypto";
import { drizzle } from "drizzle-orm/neon-serverless";
import { Pool, neonConfig } from "@neondatabase/serverless";
import { desc, eq } from "drizzle-orm";
import ws from "ws";

// Configure WebSocket for Neon serverless
neonConfig.webSocketConstructor = ws;

export interface IStorage {
  saveCustomerList(customerList: InsertCustomerList): Promise<CustomerList>;
  getLatestCustomerList(): Promise<CustomerList | undefined>;
  createManualEntry(entry: InsertManualEntry): Promise<ManualEntry>;
  getManualEntriesByCustomerListId(customerListId: string): Promise<ManualEntry[]>;
  deleteManualEntry(id: string): Promise<void>;
}

export class MemStorage implements IStorage {
  private customerList: CustomerList | undefined;
  private manualEntries: Map<string, ManualEntry[]> = new Map();

  constructor() {
    this.customerList = undefined;
  }

  async saveCustomerList(insertCustomerList: InsertCustomerList): Promise<CustomerList> {
    const id = randomUUID();
    const customerList: CustomerList = { 
      ...insertCustomerList, 
      id,
    };
    this.customerList = customerList;
    return customerList;
  }

  async getLatestCustomerList(): Promise<CustomerList | undefined> {
    return this.customerList;
  }

  async createManualEntry(entry: InsertManualEntry): Promise<ManualEntry> {
    const id = randomUUID();
    const manualEntry: ManualEntry = { 
      ...entry, 
      id,
      section: entry.section ?? "COMP",
      row: entry.row ?? "-",
      seats: entry.seats ?? "-",
      notes: entry.notes ?? null,
    };
    
    const entries = this.manualEntries.get(entry.customerListId) || [];
    entries.push(manualEntry);
    this.manualEntries.set(entry.customerListId, entries);
    
    return manualEntry;
  }

  async getManualEntriesByCustomerListId(customerListId: string): Promise<ManualEntry[]> {
    return this.manualEntries.get(customerListId) || [];
  }

  async deleteManualEntry(id: string): Promise<void> {
    const entriesArray = Array.from(this.manualEntries.entries());
    for (const [customerListId, entries] of entriesArray) {
      const index = entries.findIndex((e: ManualEntry) => e.id === id);
      if (index !== -1) {
        entries.splice(index, 1);
        this.manualEntries.set(customerListId, entries);
        break;
      }
    }
  }
}

export class DatabaseStorage implements IStorage {
  private db;

  constructor() {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    this.db = drizzle(pool);
  }

  async saveCustomerList(insertCustomerList: InsertCustomerList): Promise<CustomerList> {
    const result = await this.db.insert(customerLists).values(insertCustomerList).returning();
    return result[0];
  }

  async getLatestCustomerList(): Promise<CustomerList | undefined> {
    const result = await this.db
      .select()
      .from(customerLists)
      .orderBy(desc(customerLists.receivedAt))
      .limit(1);
    
    return result[0];
  }

  async createManualEntry(entry: InsertManualEntry): Promise<ManualEntry> {
    const result = await this.db.insert(manualEntries).values(entry).returning();
    return result[0];
  }

  async getManualEntriesByCustomerListId(customerListId: string): Promise<ManualEntry[]> {
    const result = await this.db
      .select()
      .from(manualEntries)
      .where(eq(manualEntries.customerListId, customerListId));
    
    return result;
  }

  async deleteManualEntry(id: string): Promise<void> {
    await this.db.delete(manualEntries).where(eq(manualEntries.id, id));
  }
}

export const storage = new DatabaseStorage();
