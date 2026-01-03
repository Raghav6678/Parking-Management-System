import { 
  users, 
  employees,
  parkingSlots,
  vehicles,
  tickets,
  payments,
  parkingRates,
  slotHistory,
  paymentMethods,
  type Employee, 
  type ParkingSlot,
  type Vehicle,
  type Ticket,
  type Payment,
  type ParkingRate,
  type CheckInRequest,
  type CheckOutRequest
} from "@shared/schema";
import { db } from "./db";
import { eq, and, desc, sql } from "drizzle-orm";

export interface IStorage {
  // Employees
  getEmployees(): Promise<Employee[]>;
  getEmployeeByUsername(username: string): Promise<Employee | undefined>;
  createEmployee(employee: Partial<Employee>): Promise<Employee>;

  // Slots
  getSlots(): Promise<ParkingSlot[]>;
  getSlot(id: number): Promise<ParkingSlot | undefined>;
  createSlot(slot: Partial<ParkingSlot>): Promise<ParkingSlot>;
  updateSlot(id: number, slot: Partial<ParkingSlot>): Promise<ParkingSlot | undefined>;
  getFreeSlots(): Promise<ParkingSlot[]>;

  // Vehicles
  getVehicleByNumber(number: string): Promise<Vehicle | undefined>;
  createVehicle(vehicle: Partial<Vehicle>): Promise<Vehicle>;

  // Tickets & Operations
  checkInVehicle(data: CheckInRequest): Promise<{ ticket: Ticket; vehicle: Vehicle }>;
  getTicket(id: number): Promise<(Ticket & { vehicle: Vehicle; slot: ParkingSlot }) | undefined>;
  getTicketByVehicle(vehicleNumber: string): Promise<(Ticket & { vehicle: Vehicle; slot: ParkingSlot })[]>; // Returns active tickets mainly
  checkOutVehicle(data: CheckOutRequest, amount: number): Promise<{ payment: Payment; ticket: Ticket }>;
  getActiveTickets(): Promise<Ticket[]>;
  
  // Rates & Payments
  getRateForType(type: string): Promise<ParkingRate | undefined>;
  getPayments(): Promise<(Payment & { method: { methodName: string } })[]>;
  getPaymentMethods(): Promise<{ id: number; methodName: string }[]>;

  // Stats
  getDashboardStats(): Promise<{
    totalSlots: number;
    freeSlots: number;
    occupiedSlots: number;
    activeTickets: number;
    todayRevenue: number;
  }>;

  // Reports
  getRevenueReport(): Promise<{ date: string; amount: number }[]>;
  getVehicleReport(): Promise<{ date: string; count: number }[]>;
  getSlotUsageReport(): Promise<{ slotNumber: string; count: number }[]>;
  getPaymentMethodReport(): Promise<{ method: string; count: number }[]>;
}

export class DatabaseStorage implements IStorage {
  async getEmployees(): Promise<Employee[]> {
    return await db.select().from(employees);
  }

  async getEmployeeByUsername(username: string): Promise<Employee | undefined> {
    const [employee] = await db.select().from(employees).where(eq(employees.name, username));
    return employee;
  }

  async createEmployee(employee: Partial<Employee>): Promise<Employee> {
    const [newEmployee] = await db.insert(employees).values(employee as any).returning();
    return newEmployee;
  }

  async getSlots(): Promise<ParkingSlot[]> {
    return await db.select().from(parkingSlots).orderBy(parkingSlots.slotNumber);
  }

  async getSlot(id: number): Promise<ParkingSlot | undefined> {
    const [slot] = await db.select().from(parkingSlots).where(eq(parkingSlots.id, id));
    return slot;
  }

  async createSlot(slot: Partial<ParkingSlot>): Promise<ParkingSlot> {
    const [newSlot] = await db.insert(parkingSlots).values(slot as any).returning();
    return newSlot;
  }

  async updateSlot(id: number, slot: Partial<ParkingSlot>): Promise<ParkingSlot | undefined> {
    const [updatedSlot] = await db.update(parkingSlots)
      .set(slot)
      .where(eq(parkingSlots.id, id))
      .returning();
    return updatedSlot;
  }

  async getFreeSlots(): Promise<ParkingSlot[]> {
    return await db.select().from(parkingSlots).where(eq(parkingSlots.status, 'Free'));
  }

  async getVehicleByNumber(number: string): Promise<Vehicle | undefined> {
    const [vehicle] = await db.select().from(vehicles).where(eq(vehicles.vehicleNumber, number));
    return vehicle;
  }

  async createVehicle(vehicle: Partial<Vehicle>): Promise<Vehicle> {
    const [newVehicle] = await db.insert(vehicles).values(vehicle as any).returning();
    return newVehicle;
  }

  async checkInVehicle(data: CheckInRequest): Promise<{ ticket: Ticket; vehicle: Vehicle }> {
    // 1. Get or Create Vehicle
    let vehicle = await this.getVehicleByNumber(data.vehicleNumber);
    if (!vehicle) {
      vehicle = await this.createVehicle({
        vehicleNumber: data.vehicleNumber,
        ownerName: data.ownerName,
        vehicleType: data.vehicleType as any,
      });
    }

    // 2. Create Ticket
    const [ticket] = await db.insert(tickets).values({
      vehicleId: vehicle.id,
      slotId: data.slotId,
      employeeId: data.employeeId || null,
      status: 'Active',
    }).returning();

    // 3. Update Slot Status
    await this.updateSlot(data.slotId, { status: 'Occupied' });

    return { ticket, vehicle };
  }

  async getTicket(id: number): Promise<(Ticket & { vehicle: Vehicle; slot: ParkingSlot }) | undefined> {
    const result = await db.select({
      ticket: tickets,
      vehicle: vehicles,
      slot: parkingSlots
    })
    .from(tickets)
    .innerJoin(vehicles, eq(tickets.vehicleId, vehicles.id))
    .innerJoin(parkingSlots, eq(tickets.slotId, parkingSlots.id))
    .where(eq(tickets.id, id));

    if (result.length === 0) return undefined;
    return { ...result[0].ticket, vehicle: result[0].vehicle, slot: result[0].slot };
  }

  async getTicketByVehicle(query: string): Promise<(Ticket & { vehicle: Vehicle; slot: ParkingSlot })[]> {
    // Try to find by ticket ID first if query is a number
    const id = parseInt(query);
    if (!isNaN(id)) {
      const ticket = await this.getTicket(id);
      if (ticket && ticket.status === 'Active') return [ticket];
    }

    // Find by vehicle number
    const result = await db.select({
      ticket: tickets,
      vehicle: vehicles,
      slot: parkingSlots
    })
    .from(tickets)
    .innerJoin(vehicles, eq(tickets.vehicleId, vehicles.id))
    .innerJoin(parkingSlots, eq(tickets.slotId, parkingSlots.id))
    .where(and(
      eq(tickets.status, 'Active'),
      eq(vehicles.vehicleNumber, query)
    ));

    return result.map(r => ({ ...r.ticket, vehicle: r.vehicle, slot: r.slot }));
  }

  async checkOutVehicle(data: CheckOutRequest, amount: number): Promise<{ payment: Payment; ticket: Ticket }> {
    // 1. Update Ticket
    const [ticket] = await db.update(tickets)
      .set({ 
        checkOutTime: new Date(), 
        status: 'Closed' 
      })
      .where(eq(tickets.id, data.ticketId))
      .returning();

    // 2. Create Payment
    const [payment] = await db.insert(payments).values({
      ticketId: data.ticketId,
      amount: amount.toString(),
      methodId: data.methodId,
    }).returning();

    // 3. Free Slot
    await this.updateSlot(ticket.slotId, { status: 'Free' });

    // 4. Record History
    await db.insert(slotHistory).values({
      slotId: ticket.slotId,
      vehicleId: ticket.vehicleId,
      checkInTime: ticket.checkInTime,
      checkOutTime: ticket.checkOutTime!,
    });

    return { payment, ticket };
  }

  async getActiveTickets(): Promise<Ticket[]> {
    return await db.select().from(tickets).where(eq(tickets.status, 'Active'));
  }

  async getRateForType(type: string): Promise<ParkingRate | undefined> {
    const [rate] = await db.select().from(parkingRates).where(eq(parkingRates.vehicleType, type as any));
    return rate;
  }

  async getPayments(): Promise<(Payment & { method: { methodName: string } })[]> {
    const result = await db.select({
      payment: payments,
      method: paymentMethods
    })
    .from(payments)
    .innerJoin(paymentMethods, eq(payments.methodId, paymentMethods.id))
    .orderBy(desc(payments.paymentTime));

    return result.map(r => ({ ...r.payment, method: r.method }));
  }

  async getPaymentMethods(): Promise<{ id: number; methodName: string }[]> {
    return await db.select().from(paymentMethods);
  }

  async getDashboardStats() {
    const [totalSlots] = await db.select({ count: sql<number>`count(*)` }).from(parkingSlots);
    const [freeSlots] = await db.select({ count: sql<number>`count(*)` }).from(parkingSlots).where(eq(parkingSlots.status, 'Free'));
    const [occupiedSlots] = await db.select({ count: sql<number>`count(*)` }).from(parkingSlots).where(eq(parkingSlots.status, 'Occupied'));
    const [activeTickets] = await db.select({ count: sql<number>`count(*)` }).from(tickets).where(eq(tickets.status, 'Active'));
    
    // Revenue for today
    const startOfDay = new Date();
    startOfDay.setHours(0,0,0,0);
    const [revenue] = await db.select({ total: sql<number>`sum(${payments.amount})` })
      .from(payments)
      .where(sql`${payments.paymentTime} >= ${startOfDay}`);

    return {
      totalSlots: Number(totalSlots.count),
      freeSlots: Number(freeSlots.count),
      occupiedSlots: Number(occupiedSlots.count),
      activeTickets: Number(activeTickets.count),
      todayRevenue: Number(revenue?.total || 0),
    };
  }

  // Reports
  async getRevenueReport() {
    // Group by date (simple implementation)
    const result = await db.execute(sql`
      SELECT DATE(payment_time) as date, SUM(amount) as amount 
      FROM payments 
      GROUP BY DATE(payment_time) 
      ORDER BY date DESC 
      LIMIT 7
    `);
    return result.rows.map((row: any) => ({
      date: new Date(row.date).toLocaleDateString(),
      amount: Number(row.amount)
    }));
  }

  async getVehicleReport() {
    const result = await db.execute(sql`
      SELECT DATE(checkin_time) as date, COUNT(*) as count 
      FROM tickets 
      GROUP BY DATE(checkin_time) 
      ORDER BY date DESC 
      LIMIT 7
    `);
    return result.rows.map((row: any) => ({
      date: new Date(row.date).toLocaleDateString(),
      count: Number(row.count)
    }));
  }

  async getSlotUsageReport() {
    // Most used slots
    const result = await db.execute(sql`
      SELECT s.slot_number, COUNT(*) as count
      FROM tickets t
      JOIN parking_slots s ON t.slot_id = s.slot_id
      GROUP BY s.slot_number
      ORDER BY count DESC
      LIMIT 10
    `);
    return result.rows.map((row: any) => ({
      slotNumber: row.slot_number,
      count: Number(row.count)
    }));
  }

  async getPaymentMethodReport() {
    const result = await db.execute(sql`
      SELECT pm.method_name, COUNT(*) as count
      FROM payments p
      JOIN payment_methods pm ON p.method_id = pm.method_id
      GROUP BY pm.method_name
    `);
    return result.rows.map((row: any) => ({
      method: row.method_name,
      count: Number(row.count)
    }));
  }
}

export const storage = new DatabaseStorage();
