import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Calendar, Clock, MapPin, Users, Printer, RefreshCw, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { useLocation } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import CustomerTable from "@/components/customer-table";
import SummaryStats from "@/components/summary-stats";
import EventHeader from "@/components/event-header";
import SearchBar from "@/components/search-bar";
import WaitingState from "@/components/waiting-state";
import CountdownTimer from "@/components/countdown-timer";
import ManualEntriesPanel from "@/components/manual-entries-panel";
import type { Customer, ManualEntry } from "@shared/schema";

interface CustomerListData {
  id: string;
  eventName: string;
  eventDate: string;
  venue: string;
  generatedDate: string;
  totalCustomers: number;
  totalSeats: number;
  printedTickets: number;
  gaSeats: number;
  availableForWalkUp: number;
  customers: Customer[];
  manualEntries: ManualEntry[];
  receivedAt: string;
}

export default function CustomerListPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [filteredCustomers, setFilteredCustomers] = useState<Customer[]>([]);
  const [lastUpdated, setLastUpdated] = useState<string>("Never");
  const [, setLocation] = useLocation();
  const { logout, isLoggingOut } = useAuth();

  const { data, isLoading, refetch } = useQuery<{ data: CustomerListData | null }>({
    queryKey: ["/api/customer-list"],
  });
  
  const handleLogout = () => {
    logout();
    setLocation("/login");
  };

  const customerListData = data?.data;

  // Update last updated time
  useEffect(() => {
    if (customerListData) {
      const now = new Date();
      setLastUpdated(now.toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
      }));
    }
  }, [customerListData]);

  // Filter customers based on search term
  useEffect(() => {
    if (customerListData?.customers) {
      if (searchTerm.trim() === "") {
        setFilteredCustomers(customerListData.customers);
      } else {
        const filtered = customerListData.customers.filter(
          (customer) =>
            customer.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            customer.orderId.toLowerCase().includes(searchTerm.toLowerCase())
        );
        setFilteredCustomers(filtered);
      }
    } else {
      setFilteredCustomers([]);
    }
  }, [customerListData?.customers, searchTerm]);

  const handleSearch = (term: string) => {
    setSearchTerm(term);
  };

  const handleClearFilter = () => {
    setSearchTerm("");
  };

  const handlePrint = () => {
    window.print();
  };

  if (!customerListData) {
    return <WaitingState lastUpdated={lastUpdated} onRefresh={() => refetch()} isLoading={isLoading} />;
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="bg-card border-b border-border sticky top-0 z-50 shadow-sm no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-primary rounded-lg flex items-center justify-center">
                <Users className="h-5 w-5 text-primary-foreground" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-foreground" data-testid="app-title">The Hope Street Theatre Customer List Viewer</h1>
              </div>
            </div>
            
            <div className="flex items-center space-x-4">
              <div className="text-right hidden sm:block">
                <p className="text-xs text-muted-foreground">Last updated</p>
                <p className="text-sm font-medium text-foreground" data-testid="last-updated">{lastUpdated}</p>
              </div>
              
              <Button
                variant="outline"
                size="sm"
                onClick={() => refetch()}
                disabled={isLoading}
                data-testid="button-refresh"
              >
                <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
                {isLoading ? 'Refreshing...' : 'Refresh'}
              </Button>
              
              <Button
                variant="outline"
                size="sm"
                onClick={handleLogout}
                disabled={isLoggingOut}
                data-testid="button-logout"
              >
                <LogOut className="h-4 w-4 mr-2" />
                {isLoggingOut ? 'Logging out...' : 'Logout'}
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {/* Event Header */}
        <EventHeader 
          eventName={customerListData.eventName}
          eventDate={customerListData.eventDate}
          venue={customerListData.venue}
          generatedDate={customerListData.generatedDate}
          onPrint={handlePrint}
        />

        {/* Countdown Timer */}
        {customerListData.eventDate && (
          <CountdownTimer 
            eventDate={customerListData.eventDate}
            eventName={customerListData.eventName}
          />
        )}

        {/* Summary Stats */}
        <SummaryStats 
          totalCustomers={customerListData.totalCustomers}
          totalSeats={customerListData.totalSeats}
          printedTickets={customerListData.printedTickets}
          gaSeats={customerListData.gaSeats}
          availableForWalkUp={customerListData.availableForWalkUp}
        />

        {/* Manual Entries Panel */}
        <ManualEntriesPanel 
          customerListId={customerListData.id}
          manualEntries={customerListData.manualEntries || []}
        />

        {/* Search Bar */}
        <SearchBar 
          searchTerm={searchTerm}
          onSearch={handleSearch}
          onClear={handleClearFilter}
        />

        {/* Customer Table */}
        <CustomerTable 
          customers={filteredCustomers}
          searchTerm={searchTerm}
        />

        {/* Footer Info */}
        <div className="mt-8 text-center text-sm text-muted-foreground no-print">
          <p data-testid="footer-info">
            Click Refresh to check for new customer data • Last refresh: {lastUpdated}
          </p>
        </div>
      </main>
    </div>
  );
}
