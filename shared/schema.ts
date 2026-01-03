import { pgTable, text, serial, integer, boolean, timestamp, decimal, pgEnum } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Enums
export const slotStatusEnum = pgEnum('slot_status', ['Free', 'Occupied']);
export const ticketStatusEnum = pgEnum('ticket_status', ['Active', 'Closed']);
export const vehicleTypeEnum = pgEnum('vehicle_type', ['Car', 'Bike', 'Truck', 'SUV', 'Handicap', 'EV Charging', 'Bicycle', 'Scooter']);

// Tables
export const employees = pgTable("employees", {
  id: serial("employee_id").primaryKey(),
  name: text("employee_name").notNull().unique(),
  role: text("role").notNull(),
  shiftTime: text("shift_time").notNull(),
  password: text("password").default("admin"), // Dummy password as requested
});

export const parkingSlots = pgTable("parking_slots", {
  id: serial("slot_id").primaryKey(),
  slotNumber: text("slot_number").notNull().unique(),
  slotType: vehicleTypeEnum("slot_type").notNull(),
  status: slotStatusEnum("status").default('Free').notNull(),
  level: text("level").default("G"),
});

export const vehicles = pgTable("vehicles", {
  id: serial("vehicle_id").primaryKey(),
  vehicleNumber: text("vehicle_number").notNull().unique(),
  ownerName: text("owner_name").notNull(),
  vehicleType: vehicleTypeEnum("vehicle_type").notNull(),
});

export const parkingRates = pgTable("parking_rates", {
  id: serial("rate_id").primaryKey(),
  vehicleType: vehicleTypeEnum("vehicle_type").notNull().unique(),
  ratePerHour: decimal("rate_per_hour", { precision: 6, scale: 2 }).notNull(),
});

export const tickets = pgTable("tickets", {
  id: serial("ticket_id").primaryKey(),
  vehicleId: integer("vehicle_id").references(() => vehicles.id).notNull(),
  slotId: integer("slot_id").references(() => parkingSlots.id).notNull(),
  employeeId: integer("employee_id").references(() => employees.id),
  checkInTime: timestamp("checkin_time").defaultNow().notNull(),
  checkOutTime: timestamp("checkout_time"),
  status: ticketStatusEnum("status").default('Active').notNull(),
});

export const paymentMethods = pgTable("payment_methods", {
  id: serial("method_id").primaryKey(),
  methodName: text("method_name").notNull(),
});

export const payments = pgTable("payments", {
  id: serial("payment_id").primaryKey(),
  ticketId: integer("ticket_id").references(() => tickets.id).notNull(),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  paymentTime: timestamp("payment_time").defaultNow().notNull(),
  methodId: integer("method_id").references(() => paymentMethods.id).notNull(),
});

export const slotHistory = pgTable("slot_history", {
  id: serial("history_id").primaryKey(),
  slotId: integer("slot_id").references(() => parkingSlots.id).notNull(),
  vehicleId: integer("vehicle_id").references(() => vehicles.id).notNull(),
  checkInTime: timestamp("checkin_time").notNull(),
  checkOutTime: timestamp("checkout_time"),
});

// Relations
export const ticketsRelations = relations(tickets, ({ one }) => ({
  vehicle: one(vehicles, {
    fields: [tickets.vehicleId],
    references: [vehicles.id],
  }),
  slot: one(parkingSlots, {
    fields: [tickets.slotId],
    references: [parkingSlots.id],
  }),
  employee: one(employees, {
    fields: [tickets.employeeId],
    references: [employees.id],
  }),
}));

export const paymentsRelations = relations(payments, ({ one }) => ({
  ticket: one(tickets, {
    fields: [payments.ticketId],
    references: [tickets.id],
  }),
  method: one(paymentMethods, {
    fields: [payments.methodId],
    references: [paymentMethods.id],
  }),
}));

// Schemas
export const insertEmployeeSchema = createInsertSchema(employees).omit({ id: true });
export const insertSlotSchema = createInsertSchema(parkingSlots).omit({ id: true });
export const insertVehicleSchema = createInsertSchema(vehicles).omit({ id: true });
export const insertTicketSchema = createInsertSchema(tickets).omit({ id: true, checkInTime: true, checkOutTime: true, status: true });
export const insertPaymentSchema = createInsertSchema(payments).omit({ id: true, paymentTime: true });
export const insertRateSchema = createInsertSchema(parkingRates).omit({ id: true });

// Types
export type Employee = typeof employees.$inferSelect;
export type ParkingSlot = typeof parkingSlots.$inferSelect;
export type Vehicle = typeof vehicles.$inferSelect;
export type Ticket = typeof tickets.$inferSelect;
export type Payment = typeof payments.$inferSelect;
export type ParkingRate = typeof parkingRates.$inferSelect;

// Request Types
export type CheckInRequest = {
  vehicleNumber: string;
  ownerName: string;
  vehicleType: string;
  slotId: number;
  employeeId?: number;
};

export type CheckOutRequest = {
  ticketId: number;
  methodId: number;
};

export type LoginRequest = {
  username: string;
  password?: string;
};
