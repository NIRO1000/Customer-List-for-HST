import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Filter } from "lucide-react";

interface SearchBarProps {
  searchTerm: string;
  onSearch: (term: string) => void;
  onClear: () => void;
}

export default function SearchBar({ searchTerm, onSearch, onClear }: SearchBarProps) {
  return (
    <Card className="mb-6 no-print shadow-sm">
      <CardContent className="p-4">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
            <Input
              type="text"
              placeholder="Search by name or order number..."
              value={searchTerm}
              onChange={(e) => onSearch(e.target.value)}
              className="pl-10"
              data-testid="input-search"
            />
          </div>
          <Button 
            variant="secondary"
            onClick={onClear}
            className="flex items-center space-x-2"
            data-testid="button-clear-filter"
          >
            <Filter className="h-4 w-4" />
            <span>Clear Filter</span>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
