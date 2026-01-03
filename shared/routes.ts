import { z } from 'zod';
import { 
  insertEmployeeSchema, 
  insertSlotSchema, 
  insertRateSchema,
  employees,
  parkingSlots,
  tickets,
  payments,
  vehicles,
  parkingRates
} from './schema';

export const errorSchemas = {
  validation: z.object({
    message: z.string(),
    field: z.string().optional(),
  }),
  notFound: z.object({
    message: z.string(),
  }),
  internal: z.object({
    message: z.string(),
  }),
  conflict: z.object({
    message: z.string(),
  }),
};

// Custom schemas for complex operations
const checkInSchema = z.object({
  vehicleNumber: z.string().min(1, "Vehicle number is required"),
  ownerName: z.string().min(1, "Owner name is required"),
  vehicleType: z.enum(['Car', 'Bike', 'Truck', 'SUV', 'Handicap', 'EV Charging', 'Bicycle', 'Scooter']),
  slotId: z.number().int().positive(),
  employeeId: z.number().int().optional(),
});

const checkOutSchema = z.object({
  ticketId: z.number().int().positive(),
  methodId: z.number().int().positive(),
});

const loginSchema = z.object({
  username: z.string().min(1),
  password: z.string().optional(),
});

export const api = {
  auth: {
    login: {
      method: 'POST' as const,
      path: '/api/login',
      input: loginSchema,
      responses: {
        200: z.custom<typeof employees.$inferSelect>(),
        401: z.object({ message: z.string() }),
      },
    },
  },
  dashboard: {
    stats: {
      method: 'GET' as const,
      path: '/api/dashboard/stats',
      responses: {
        200: z.object({
          totalSlots: z.number(),
          freeSlots: z.number(),
          occupiedSlots: z.number(),
          activeTickets: z.number(),
          todayRevenue: z.number(),
        }),
      },
    },
  },
  employees: {
    list: {
      method: 'GET' as const,
      path: '/api/employees',
      responses: {
        200: z.array(z.custom<typeof employees.$inferSelect>()),
      },
    },
    create: {
      method: 'POST' as const,
      path: '/api/employees',
      input: insertEmployeeSchema,
      responses: {
        201: z.custom<typeof employees.$inferSelect>(),
        400: errorSchemas.validation,
      },
    },
  },
  slots: {
    list: {
      method: 'GET' as const,
      path: '/api/slots',
      responses: {
        200: z.array(z.custom<typeof parkingSlots.$inferSelect>()),
      },
    },
    create: {
      method: 'POST' as const,
      path: '/api/slots',
      input: insertSlotSchema,
      responses: {
        201: z.custom<typeof parkingSlots.$inferSelect>(),
        400: errorSchemas.validation,
      },
    },
    update: {
      method: 'PUT' as const,
      path: '/api/slots/:id',
      input: insertSlotSchema.partial(),
      responses: {
        200: z.custom<typeof parkingSlots.$inferSelect>(),
        404: errorSchemas.notFound,
      },
    },
  },
  vehicles: {
    checkIn: {
      method: 'POST' as const,
      path: '/api/vehicles/checkin',
      input: checkInSchema,
      responses: {
        201: z.object({
          ticket: z.custom<typeof tickets.$inferSelect>(),
          vehicle: z.custom<typeof vehicles.$inferSelect>(),
        }),
        400: errorSchemas.validation,
        409: errorSchemas.conflict,
      },
    },
  },
  tickets: {
    get: {
      method: 'GET' as const,
      path: '/api/tickets/:id',
      responses: {
        200: z.custom<typeof tickets.$inferSelect & { 
          vehicle: typeof vehicles.$inferSelect,
          slot: typeof parkingSlots.$inferSelect,
          duration?: number,
          amount?: number 
        }>(),
        404: errorSchemas.notFound,
      },
    },
    search: {
      method: 'GET' as const,
      path: '/api/tickets/search',
      input: z.object({ query: z.string() }), // ticket ID or vehicle number
      responses: {
        200: z.array(z.custom<typeof tickets.$inferSelect & { 
          vehicle: typeof vehicles.$inferSelect,
          slot: typeof parkingSlots.$inferSelect 
        }>()),
      },
    },
    checkOut: {
      method: 'POST' as const,
      path: '/api/tickets/checkout',
      input: checkOutSchema,
      responses: {
        200: z.object({
          payment: z.custom<typeof payments.$inferSelect>(),
          ticket: z.custom<typeof tickets.$inferSelect>(),
        }),
        404: errorSchemas.notFound,
        400: errorSchemas.validation,
      },
    },
  },
  payments: {
    list: {
      method: 'GET' as const,
      path: '/api/payments',
      responses: {
        200: z.array(z.custom<typeof payments.$inferSelect & {
          method: { methodName: string }
        }>()),
      },
    },
  },
  reports: {
    get: {
      method: 'GET' as const,
      path: '/api/reports',
      responses: {
        200: z.object({
          revenue: z.array(z.object({ date: z.string(), amount: z.number() })),
          vehicles: z.array(z.object({ date: z.string(), count: z.number() })),
          slotUsage: z.array(z.object({ slotNumber: z.string(), count: z.number() })),
          paymentMethods: z.array(z.object({ method: z.string(), count: z.number() })),
        }),
      },
    },
  },
};

export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (url.includes(`:${key}`)) {
        url = url.replace(`:${key}`, String(value));
      }
    });
  }
  return url;
}
