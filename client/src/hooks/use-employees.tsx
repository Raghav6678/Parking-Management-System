import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, type InsertEmployee } from "@shared/routes";
import { useToast } from "@/hooks/use-toast";

export function useEmployees() {
  return useQuery({
    queryKey: [api.employees.list.path],
    queryFn: async () => {
      const res = await fetch(api.employees.list.path, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch employees");
      return api.employees.list.responses[200].parse(await res.json());
    },
  });
}

export function useCreateEmployee() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (data: InsertEmployee) => {
      const res = await fetch(api.employees.create.path, {
        method: api.employees.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to create employee");
      return api.employees.create.responses[201].parse(await res.json());
    },
    onSuccess: () => {
      toast({ title: "Employee added successfully" });
      queryClient.invalidateQueries({ queryKey: [api.employees.list.path] });
    },
    onError: (error) => {
      toast({ title: "Failed to add employee", description: error.message, variant: "destructive" });
    },
  });
}
