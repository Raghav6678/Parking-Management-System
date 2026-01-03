import type { Express } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import { api, errorSchemas } from "@shared/routes";
import { z } from "zod";
import { paymentMethods, parkingRates, parkingSlots, employees } from "@shared/schema";
import { db } from "./db";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  // --- Auth ---
  app.post(api.auth.login.path, async (req, res) => {
    const { username, password } = req.body;
    // Simple authentication as requested
    const employee = await storage.getEmployeeByUsername(username);
    
    if (employee && employee.password === password) {
      // In a real app we would use sessions/tokens, but for this "simple" backend requirement
      // we'll just return the user and let the frontend handle the redirect.
      // The user asked for "dummy" password validation.
      res.json(employee);
    } else {
      res.status(401).json({ message: "Invalid credentials" });
    }
  });

  // --- Dashboard ---
  app.get(api.dashboard.stats.path, async (req, res) => {
    const stats = await storage.getDashboardStats();
    res.json(stats);
  });

  // --- Employees ---
  app.get(api.employees.list.path, async (req, res) => {
    const list = await storage.getEmployees();
    res.json(list);
  });

  app.post(api.employees.create.path, async (req, res) => {
    try {
      const input = api.employees.create.input.parse(req.body);
      // Ensure password exists (default to admin if not provided)
      const employee = await storage.createEmployee({ 
        ...input, 
        password: input.password || 'admin' 
      });
      res.status(201).json(employee);
    } catch (err) {
       if (err instanceof z.ZodError) {
        res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
    }
  });

  // --- Slots ---
  app.get(api.slots.list.path, async (req, res) => {
    const list = await storage.getSlots();
    res.json(list);
  });

  app.post(api.slots.create.path, async (req, res) => {
    try {
      const input = api.slots.create.input.parse(req.body);
      const slot = await storage.createSlot(input);
      res.status(201).json(slot);
    } catch (err) {
      if (err instanceof z.ZodError) {
        res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
    }
  });

  app.put(api.slots.update.path, async (req, res) => {
    const id = parseInt(req.params.id);
    const updated = await storage.updateSlot(id, req.body);
    if (!updated) {
      return res.status(404).json({ message: "Slot not found" });
    }
    res.json(updated);
  });

  // --- Check-in ---
  app.post(api.vehicles.checkIn.path, async (req, res) => {
    try {
      const input = api.vehicles.checkIn.input.parse(req.body);
      
      // Check if slot is free
      const slot = await storage.getSlot(input.slotId);
      if (!slot) return res.status(404).json({ message: "Slot not found" });
      if (slot.status === 'Occupied') return res.status(409).json({ message: "Slot is already occupied" });

      const result = await storage.checkInVehicle(input);
      res.status(201).json(result);
    } catch (err) {
      if (err instanceof z.ZodError) {
        res.status(400).json({
          message: err.errors[0].message,
        });
      }
    }
  });

  // --- Check-out / Tickets ---
  app.get(api.tickets.search.path, async (req, res) => {
    const query = req.query.query as string;
    if (!query) return res.json([]);
    
    const tickets = await storage.getTicketByVehicle(query);
    // Calculate current duration/amount for preview
    const ticketsWithFee = await Promise.all(tickets.map(async (t) => {
        const rate = await storage.getRateForType(t.vehicle.vehicleType) || { ratePerHour: 50 }; // Default 50
        const durationMs = new Date().getTime() - new Date(t.checkInTime).getTime();
        const durationHours = Math.ceil(durationMs / (1000 * 60 * 60));
        const amount = durationHours * Number(rate.ratePerHour);
        return { ...t, duration: durationHours, amount };
    }));
    
    res.json(ticketsWithFee);
  });

  app.post(api.tickets.checkOut.path, async (req, res) => {
    try {
      const { ticketId, methodId } = req.body;
      const ticketInfo = await storage.getTicket(ticketId);
      
      if (!ticketInfo) return res.status(404).json({ message: "Ticket not found" });
      if (ticketInfo.status === 'Closed') return res.status(400).json({ message: "Ticket already closed" });

      // Calculate final fee
      const rate = await storage.getRateForType(ticketInfo.vehicle.vehicleType) || { ratePerHour: 50 };
      const durationMs = new Date().getTime() - new Date(ticketInfo.checkInTime).getTime();
      const durationHours = Math.ceil(durationMs / (1000 * 60 * 60));
      const amount = durationHours * Number(rate.ratePerHour);

      const result = await storage.checkOutVehicle({ ticketId, methodId }, amount);
      res.json(result);
    } catch (err) {
      res.status(500).json({ message: "Error processing checkout" });
    }
  });

  // --- Payments ---
  app.get(api.payments.list.path, async (req, res) => {
    const list = await storage.getPayments();
    res.json(list);
  });

  // --- Reports ---
  app.get(api.reports.get.path, async (req, res) => {
    const revenue = await storage.getRevenueReport();
    const vehicles = await storage.getVehicleReport();
    const slotUsage = await storage.getSlotUsageReport();
    const paymentMethods = await storage.getPaymentMethodReport();
    
    res.json({
      revenue,
      vehicles,
      slotUsage,
      paymentMethods
    });
  });

  // --- Seed Data ---
  await seedDatabase();

  return httpServer;
}

async function seedDatabase() {
  const existingEmployees = await storage.getEmployees();
  if (existingEmployees.length === 0) {
    console.log("Seeding database...");
    
    // Employees
    await db.insert(employees).values([
      { name: "admin", role: "Manager", shiftTime: "9AM - 5PM", password: "admin" },
      { name: "john", role: "Attendant", shiftTime: "9AM - 5PM", password: "john123" }, // From user example
      { name: "jane", role: "Attendant", shiftTime: "5PM - 1AM", password: "password" },
    ]);

    // Payment Methods
    await db.insert(paymentMethods).values([
      { methodName: "Cash" },
      { methodName: "Card" },
      { methodName: "UPI" },
    ]);

    // Rates
    await db.insert(parkingRates).values([
      { vehicleType: "Car", ratePerHour: "50.00" },
      { vehicleType: "Bike", ratePerHour: "20.00" },
      { vehicleType: "Truck", ratePerHour: "100.00" },
      { vehicleType: "SUV", ratePerHour: "60.00" },
    ]);

    // Slots (Create 50 slots as per dashboard example)
    const slotData = [];
    for(let i=1; i<=20; i++) slotData.push({ slotNumber: `C${i}`, slotType: 'Car', status: 'Free' as const, level: 'G' });
    for(let i=1; i<=10; i++) slotData.push({ slotNumber: `B${i}`, slotType: 'Bike', status: 'Free' as const, level: 'G' });
    for(let i=1; i<=5; i++) slotData.push({ slotNumber: `T${i}`, slotType: 'Truck', status: 'Free' as const, level: '1' });
    for(let i=1; i<=5; i++) slotData.push({ slotNumber: `S${i}`, slotType: 'SUV', status: 'Free' as const, level: '1' });
    
    // Insert in chunks
    await db.insert(parkingSlots).values(slotData);

    console.log("Seeding complete.");
  }
}
