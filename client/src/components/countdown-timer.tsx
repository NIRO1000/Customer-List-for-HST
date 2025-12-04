import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Clock } from "lucide-react";

interface CountdownTimerProps {
  eventDate: string;
  eventName: string;
}

interface TimeRemaining {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isExpired: boolean;
}

const parseEventDate = (dateStr: string): Date => {
  const match = dateStr.match(/(\d{2})-(\d{2})-(\d{4})\s+(\d{2}):(\d{2})\s+(am|pm)/i);
  if (match) {
    const [, day, month, year, hour, minute, period] = match;
    let hours = parseInt(hour);
    if (period.toLowerCase() === 'pm' && hours !== 12) hours += 12;
    if (period.toLowerCase() === 'am' && hours === 12) hours = 0;
    return new Date(parseInt(year), parseInt(month) - 1, parseInt(day), hours, parseInt(minute));
  }
  return new Date(dateStr);
};

export default function CountdownTimer({ eventDate, eventName }: CountdownTimerProps) {
  const [timeRemaining, setTimeRemaining] = useState<TimeRemaining | null>(null);

  useEffect(() => {
    const calculateTimeRemaining = (): TimeRemaining => {
      const eventDateTime = parseEventDate(eventDate);
      const now = new Date();
      const difference = eventDateTime.getTime() - now.getTime();

      // Hide timer if event finished more than 4 hours ago
      if (difference < -4 * 60 * 60 * 1000) {
        return { days: 0, hours: 0, minutes: 0, seconds: 0, isExpired: true };
      }

      if (difference <= 0) {
        return { days: 0, hours: 0, minutes: 0, seconds: 0, isExpired: true };
      }

      const days = Math.floor(difference / (1000 * 60 * 60 * 24));
      const hours = Math.floor((difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((difference % (1000 * 60)) / 1000);

      return { days, hours, minutes, seconds, isExpired: false };
    };

    setTimeRemaining(calculateTimeRemaining());
    const interval = setInterval(() => {
      setTimeRemaining(calculateTimeRemaining());
    }, 1000);

    return () => clearInterval(interval);
  }, [eventDate]);

  if (!timeRemaining) return null;

  if (timeRemaining.isExpired) {
    const eventDateTime = parseEventDate(eventDate);
    const now = new Date();
    const hoursSinceEvent = (now.getTime() - eventDateTime.getTime()) / (1000 * 60 * 60);

    // Hide timer completely if more than 4 hours after show opened
    if (hoursSinceEvent > 4) {
      return null;
    }

    // Show "open" message for first 4 hours after show opens
    return (
      <Card className="mb-6 bg-accent/10 border-accent shadow-sm">
        <CardContent className="p-4">
          <div className="flex items-center justify-center space-x-3">
            <Clock className="h-5 w-5 text-accent" />
            <div className="text-center">
              <p className="text-lg font-semibold text-accent" data-testid="countdown-expired">Show is now open!</p>
              <p className="text-sm text-muted-foreground">{eventName}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="mb-6 bg-primary/5 border-primary/20 shadow-sm">
      <CardContent className="p-6">
        <div className="text-center">
          <div className="flex items-center justify-center space-x-2 mb-3">
            <Clock className="h-5 w-5 text-primary" />
            <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">Time Until Show Opens</h3>
          </div>
          
          <div className="grid grid-cols-4 gap-4 max-w-lg mx-auto mb-2">
            <div className="bg-card border border-border rounded-lg p-3">
              <div className="text-3xl font-bold text-primary" data-testid="countdown-days">{timeRemaining.days}</div>
              <div className="text-xs text-muted-foreground uppercase mt-1">Days</div>
            </div>
            <div className="bg-card border border-border rounded-lg p-3">
              <div className="text-3xl font-bold text-primary" data-testid="countdown-hours">{timeRemaining.hours}</div>
              <div className="text-xs text-muted-foreground uppercase mt-1">Hours</div>
            </div>
            <div className="bg-card border border-border rounded-lg p-3">
              <div className="text-3xl font-bold text-primary" data-testid="countdown-minutes">{timeRemaining.minutes}</div>
              <div className="text-xs text-muted-foreground uppercase mt-1">Minutes</div>
            </div>
            <div className="bg-card border border-border rounded-lg p-3">
              <div className="text-3xl font-bold text-primary" data-testid="countdown-seconds">{timeRemaining.seconds}</div>
              <div className="text-xs text-muted-foreground uppercase mt-1">Seconds</div>
            </div>
          </div>
          
          <p className="text-sm text-muted-foreground">{eventName}</p>
        </div>
      </CardContent>
    </Card>
  );
}
