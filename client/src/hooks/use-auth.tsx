import { useMutation } from "@tanstack/react-query";
import { api, type LoginRequest } from "@shared/routes";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";

// Simulating auth state management for this demo since we don't have a /me endpoint in schema
// In a real app, we'd use a context provider or a global store
export function useLogin() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  return useMutation({
    mutationFn: async (credentials: LoginRequest) => {
      const res = await fetch(api.auth.login.path, {
        method: api.auth.login.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(credentials),
        credentials: "include",
      });

      if (!res.ok) {
        if (res.status === 401) throw new Error("Invalid username or password");
        throw new Error("Login failed");
      }

      return res.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Welcome back",
        description: `Logged in as ${data.name}`,
      });
      // Simple client-side auth tracking for demo
      localStorage.setItem("parking_user", JSON.stringify(data));
      setLocation("/dashboard");
    },
    onError: (error) => {
      toast({
        title: "Login failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });
}

export function useLogout() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  return () => {
    localStorage.removeItem("parking_user");
    toast({ title: "Logged out", description: "See you next time" });
    setLocation("/");
  };
}

export function useUser() {
  const userStr = localStorage.getItem("parking_user");
  try {
    return userStr ? JSON.parse(userStr) : null;
  } catch {
    return null;
  }
}
