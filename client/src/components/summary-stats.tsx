import { Card, CardContent } from "@/components/ui/card";
import { Users, Armchair, Ticket, DoorOpen } from "lucide-react";

interface SummaryStatsProps {
  totalCustomers: number;
  totalSeats: number;
  printedTickets: number;
  gaSeats: number;
  availableForWalkUp: number;
}

export default function SummaryStats({ totalCustomers, totalSeats, printedTickets, gaSeats, availableForWalkUp }: SummaryStatsProps) {
  
  const stats = [
    {
      label: "Total Customers",
      value: totalCustomers,
      icon: Users,
      iconColor: "text-primary",
      bgColor: "bg-primary/10",
      testId: "stat-customers"
    },
    {
      label: "Total Seats",
      value: totalSeats,
      icon: Armchair,
      iconColor: "text-accent",
      bgColor: "bg-accent/10",
      testId: "stat-seats"
    },
    {
      label: "Printed Tickets",
      value: printedTickets,
      icon: Ticket,
      iconColor: "text-muted-foreground",
      bgColor: "bg-secondary",
      testId: "stat-printed"
    },
    {
      label: "Available for Walk-Up Sale",
      value: availableForWalkUp,
      icon: DoorOpen,
      iconColor: "text-green-600",
      bgColor: "bg-green-50",
      testId: "stat-walkup"
    }
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      {stats.map((stat, index) => (
        <Card key={index} className="shadow-sm print-optimize">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground mb-1">{stat.label}</p>
                <p className="text-3xl font-bold text-foreground" data-testid={stat.testId}>{stat.value}</p>
              </div>
              <div className={`w-12 h-12 ${stat.bgColor} rounded-lg flex items-center justify-center`}>
                <stat.icon className={`h-6 w-6 ${stat.iconColor}`} />
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
