import { Card } from "@/components/ui/card";
import type { Customer } from "@shared/schema";
import { Check } from "lucide-react";

interface CustomerTableProps {
  customers: Customer[];
  searchTerm: string;
}

export default function CustomerTable({ customers, searchTerm }: CustomerTableProps) {
  if (customers.length === 0 && searchTerm) {
    return (
      <Card className="p-12 text-center shadow-sm">
        <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
          <div className="text-2xl text-muted-foreground">🔍</div>
        </div>
        <p className="text-lg font-medium text-foreground mb-2" data-testid="no-results-title">No customers found</p>
        <p className="text-sm text-muted-foreground" data-testid="no-results-description">Try adjusting your search criteria</p>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden shadow-sm print-optimize">
      <div className="overflow-x-auto custom-scrollbar">
        <table className="w-full" data-testid="customer-table">
          <thead className="bg-secondary border-b border-border">
            <tr>
              <th className="px-6 py-4 text-left text-xs font-semibold text-foreground uppercase tracking-wider">Order #</th>
              <th className="px-6 py-4 text-left text-xs font-semibold text-foreground uppercase tracking-wider">Customer Name</th>
              <th className="px-6 py-4 text-left text-xs font-semibold text-foreground uppercase tracking-wider">Seats</th>
              <th className="px-6 py-4 text-left text-xs font-semibold text-foreground uppercase tracking-wider">Section</th>
              <th className="px-6 py-4 text-left text-xs font-semibold text-foreground uppercase tracking-wider">Row</th>
              <th className="px-6 py-4 text-left text-xs font-semibold text-foreground uppercase tracking-wider">Seat Numbers</th>
              <th className="px-6 py-4 text-left text-xs font-semibold text-foreground uppercase tracking-wider no-print">Print Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {customers.map((customer, index) => (
              <tr key={customer.orderId} className="hover:bg-secondary/50 transition-colors fade-in" data-testid={`customer-row-${index}`}>
                <td className="px-6 py-4 whitespace-nowrap">
                  <span className="font-mono text-sm text-foreground" data-testid={`order-id-${index}`}>{customer.orderId}</span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="flex items-center">
                    <div className="w-8 h-8 bg-primary/10 rounded-full flex items-center justify-center mr-3">
                      <span className="text-xs font-semibold text-primary" data-testid={`initials-${index}`}>{customer.initials}</span>
                    </div>
                    <span className="font-medium text-foreground" data-testid={`name-${index}`}>{customer.name}</span>
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <span className="inline-flex items-center justify-center w-8 h-8 bg-accent/10 text-accent rounded-full text-sm font-semibold" data-testid={`seat-count-${index}`}>
                    {customer.seatCount}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <span className="text-sm text-foreground" data-testid={`section-${index}`}>{customer.section}</span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <span className="text-sm text-foreground" data-testid={`row-${index}`}>{customer.row}</span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <span className="text-sm text-foreground" data-testid={`seats-${index}`}>{customer.seats}</span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap no-print">
                  <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-accent/10 text-accent">
                    <Check className="h-3 w-3 mr-1" />
                    <span data-testid={`print-status-${index}`}>{customer.printStatus}</span>
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
