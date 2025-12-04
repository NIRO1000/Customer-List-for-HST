import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Calendar, MapPin, Clock, Printer } from "lucide-react";

interface EventHeaderProps {
  eventName: string;
  eventDate: string;
  venue: string;
  generatedDate: string;
  onPrint: () => void;
}

export default function EventHeader({ eventName, eventDate, venue, generatedDate, onPrint }: EventHeaderProps) {
  return (
    <Card className="mb-6 shadow-sm print-optimize">
      <CardContent className="p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-foreground mb-2" data-testid="event-name">{eventName}</h2>
            <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
              <div className="flex items-center space-x-2">
                <Calendar className="h-4 w-4" />
                <span data-testid="event-date">{eventDate}</span>
              </div>
              <div className="flex items-center space-x-2">
                <MapPin className="h-4 w-4" />
                <span data-testid="venue">{venue}</span>
              </div>
              <div className="flex items-center space-x-2 no-print">
                <Clock className="h-4 w-4" />
                <span>Generated: <span data-testid="generated-date">{generatedDate}</span></span>
              </div>
            </div>
          </div>
          
          <Button 
            onClick={onPrint}
            className="no-print shadow-sm"
            data-testid="button-print"
          >
            <Printer className="h-4 w-4 mr-2" />
            Print List
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
