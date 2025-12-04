import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Inbox, RefreshCw } from "lucide-react";

interface WaitingStateProps {
  lastUpdated: string;
  onRefresh: () => void;
  isLoading: boolean;
}

export default function WaitingState({ lastUpdated, onRefresh, isLoading }: WaitingStateProps) {
  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="bg-card border-b border-border sticky top-0 z-50 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-primary rounded-lg flex items-center justify-center">
                <Inbox className="h-5 w-5 text-primary-foreground" />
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
                onClick={onRefresh}
                disabled={isLoading}
                data-testid="button-refresh"
              >
                <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
                {isLoading ? 'Refreshing...' : 'Refresh'}
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {/* Waiting State */}
        <Card className="shadow-sm">
          <CardContent className="p-12 text-center">
            <div className="max-w-md mx-auto">
              <div className="w-20 h-20 bg-secondary rounded-full flex items-center justify-center mx-auto mb-6 animate-pulse">
                <Inbox className="h-10 w-10 text-muted-foreground" />
              </div>
              <h3 className="text-xl font-semibold text-foreground mb-3" data-testid="waiting-title">
                Waiting for Customer Data
              </h3>
              <p className="text-muted-foreground mb-6" data-testid="waiting-description">
                No customer list has been received yet. Click the Refresh button to check for new data.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Footer Info */}
        <div className="mt-8 text-center text-sm text-muted-foreground">
          <p data-testid="footer-info">
            Click Refresh to check for new customer data • Last refresh: {lastUpdated}
          </p>
        </div>
      </main>
    </div>
  );
}
