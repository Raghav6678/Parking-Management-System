import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl, type CheckInRequest, type CheckOutRequest } from "@shared/routes";
import { useToast } from "@/hooks/use-toast";

export function useCheckIn() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (data: CheckInRequest) => {
      const res = await fetch(api.vehicles.checkIn.path, {
        method: api.vehicles.checkIn.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });
      
      if (!res.ok) {
        if (res.status === 409) throw new Error("Slot occupied or vehicle already checked in");
        throw new Error("Check-in failed");
      }
      return api.vehicles.checkIn.responses[201].parse(await res.json());
    },
    onSuccess: (data) => {
      toast({
        title: "Check-in Successful",
        description: `Ticket #${data.ticket.id} created for ${data.vehicle.vehicleNumber}`,
      });
      queryClient.invalidateQueries({ queryKey: [api.slots.list.path] });
      queryClient.invalidateQueries({ queryKey: [api.dashboard.stats.path] });
    },
    onError: (error) => {
      toast({
        title: "Check-in Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });
}

export function useSearchTickets(query: string) {
  return useQuery({
    queryKey: [api.tickets.search.path, query],
    queryFn: async () => {
      if (!query) return [];
      const url = `${api.tickets.search.path}?query=${encodeURIComponent(query)}`;
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) throw new Error("Search failed");
      return api.tickets.search.responses[200].parse(await res.json());
    },
    enabled: query.length > 0,
  });
}

export function useTicketDetails(id: number | null) {
  return useQuery({
    queryKey: [api.tickets.get.path, id],
    queryFn: async () => {
      if (!id) return null;
      const url = buildUrl(api.tickets.get.path, { id });
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) throw new Error("Ticket not found");
      return api.tickets.get.responses[200].parse(await res.json());
    },
    enabled: !!id,
  });
}

export function useCheckOut() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (data: CheckOutRequest) => {
      const res = await fetch(api.tickets.checkOut.path, {
        method: api.tickets.checkOut.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });

      if (!res.ok) throw new Error("Check-out failed");
      return api.tickets.checkOut.responses[200].parse(await res.json());
    },
    onSuccess: (data) => {
      toast({
        title: "Check-out Successful",
        description: `Payment of $${data.payment.amount} processed`,
      });
      queryClient.invalidateQueries({ queryKey: [api.slots.list.path] });
      queryClient.invalidateQueries({ queryKey: [api.dashboard.stats.path] });
      queryClient.invalidateQueries({ queryKey: [api.payments.list.path] });
    },
    onError: (error) => {
      toast({
        title: "Check-out Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });
}

export function usePayments() {
  return useQuery({
    queryKey: [api.payments.list.path],
    queryFn: async () => {
      const res = await fetch(api.payments.list.path, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch payments");
      return api.payments.list.responses[200].parse(await res.json());
    },
  });
}
