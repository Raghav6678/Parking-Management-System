import { Layout } from "@/components/Layout";
import { useState } from "react";
import { useSearchTickets, useCheckOut } from "@/hooks/use-operations";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, CreditCard, Clock, Receipt, AlertCircle } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { format } from "date-fns";

export default function CheckOut() {
  const [search, setSearch] = useState("");
  const { data: tickets, isLoading } = useSearchTickets(search);
  const checkOut = useCheckOut();
  const [selectedTicket, setSelectedTicket] = useState<any>(null);

  // Mock method ID for demo (Cash = 1)
  const handleCheckOut = () => {
    if (!selectedTicket) return;
    checkOut.mutate({
      ticketId: selectedTicket.id,
      methodId: 1, // Defaulting to Cash/Standard for demo
    }, {
      onSuccess: () => {
        setSearch("");
        setSelectedTicket(null);
      }
    });
  };

  return (
    <Layout>
      <div className="space-y-8 max-w-4xl mx-auto">
        <div>
          <h2 className="text-3xl font-bold text-white mb-2">Check-Out & Payment</h2>
          <p className="text-white/50">Process payments and release vehicles.</p>
        </div>

        <div className="glass-card p-6 rounded-2xl">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/40" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by Vehicle Number or Ticket ID..."
              className="glass-input pl-12 h-14 text-lg"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Results List */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-white/80 px-1">Active Tickets</h3>
            {isLoading ? (
              <div className="text-white/40 text-sm">Searching...</div>
            ) : tickets?.length === 0 ? (
              <div className="glass-card p-8 rounded-2xl text-center text-white/30 border-dashed">
                No active tickets found
              </div>
            ) : (
              tickets?.map((ticket) => (
                <motion.div
                  key={ticket.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  onClick={() => setSelectedTicket(ticket)}
                  className={`p-4 rounded-xl border cursor-pointer transition-all ${
                    selectedTicket?.id === ticket.id 
                      ? "bg-primary/20 border-primary/50 shadow-lg shadow-primary/10" 
                      : "bg-white/5 border-white/10 hover:bg-white/10"
                  }`}
                >
                  <div className="flex justify-between items-center mb-2">
                    <span className="font-bold text-white">{ticket.vehicle.vehicleNumber}</span>
                    <span className="text-xs bg-white/10 px-2 py-1 rounded text-white/60">#{ticket.id}</span>
                  </div>
                  <div className="flex justify-between text-sm text-white/50">
                    <span>{ticket.vehicle.vehicleType}</span>
                    <span>Slot: {ticket.slot.slotNumber}</span>
                  </div>
                </motion.div>
              ))
            )}
          </div>

          {/* Payment Panel */}
          <AnimatePresence mode="wait">
            {selectedTicket ? (
              <motion.div
                key="details"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="glass-card p-8 rounded-2xl border-white/10 h-fit sticky top-24"
              >
                <div className="flex items-center gap-4 mb-6 pb-6 border-b border-white/10">
                  <div className="w-12 h-12 rounded-full bg-primary/20 flex items-center justify-center">
                    <Receipt className="w-6 h-6 text-primary" />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-white">Payment Details</h3>
                    <p className="text-white/50 text-sm">Review before processing</p>
                  </div>
                </div>

                <div className="space-y-4 mb-8">
                  <div className="flex justify-between items-center">
                    <span className="text-white/60 flex items-center gap-2"><Clock className="w-4 h-4"/> Check-in Time</span>
                    <span className="text-white font-mono">{format(new Date(selectedTicket.checkInTime), "HH:mm dd/MM")}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-white/60 flex items-center gap-2"><CreditCard className="w-4 h-4"/> Rate</span>
                    <span className="text-white font-mono">$10.00/hr</span>
                  </div>
                  <div className="p-4 bg-white/5 rounded-xl flex justify-between items-center mt-4">
                    <span className="text-lg font-medium text-white">Total Amount</span>
                    <span className="text-2xl font-bold text-primary">$15.00</span>
                  </div>
                  <p className="text-xs text-center text-white/30">*Estimated based on current time</p>
                </div>

                <Button 
                  onClick={handleCheckOut} 
                  disabled={checkOut.isPending}
                  className="w-full h-14 text-lg bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl shadow-lg shadow-emerald-900/20"
                >
                  {checkOut.isPending ? "Processing..." : "Confirm Payment & Exit"}
                </Button>
              </motion.div>
            ) : (
              <motion.div 
                key="empty"
                initial={{ opacity: 0 }} 
                animate={{ opacity: 1 }}
                className="flex flex-col items-center justify-center text-white/30 h-64 border-2 border-dashed border-white/10 rounded-2xl"
              >
                <AlertCircle className="w-12 h-12 mb-4 opacity-50" />
                <p>Select a ticket to proceed</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </Layout>
  );
}
