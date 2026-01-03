import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl } from "@shared/routes";
import { type InsertSlot } from "@shared/schema"; // Import inferred type

export function useSlots() {
  return useQuery({
    queryKey: [api.slots.list.path],
    queryFn: async () => {
      const res = await fetch(api.slots.list.path, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch slots");
      return api.slots.list.responses[200].parse(await res.json());
    },
  });
}

export function useCreateSlot() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: InsertSlot) => {
      const validated = api.slots.create.input.parse(data);
      const res = await fetch(api.slots.create.path, {
        method: api.slots.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validated),
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to create slot");
      return api.slots.create.responses[201].parse(await res.json());
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [api.slots.list.path] }),
  });
}

export function useUpdateSlot() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...updates }: { id: number } & Partial<InsertSlot>) => {
      const url = buildUrl(api.slots.update.path, { id });
      const res = await fetch(url, {
        method: api.slots.update.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to update slot");
      return api.slots.update.responses[200].parse(await res.json());
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [api.slots.list.path] }),
  });
}
