import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, Trash2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { ManualEntry } from "@shared/schema";

const manualEntryFormSchema = z.object({
  name: z.string().min(1, "Name is required"),
  ticketCount: z.coerce.number().min(1, "Must be at least 1").max(100, "Must be 100 or less"),
  ticketType: z.string().min(1, "Type is required"),
});

type ManualEntryFormData = z.infer<typeof manualEntryFormSchema>;

interface ManualEntriesPanelProps {
  customerListId: string;
  manualEntries: ManualEntry[];
}

export default function ManualEntriesPanel({ customerListId, manualEntries }: ManualEntriesPanelProps) {
  const [isFormVisible, setIsFormVisible] = useState(false);
  const { toast } = useToast();

  const form = useForm<ManualEntryFormData>({
    resolver: zodResolver(manualEntryFormSchema),
    defaultValues: {
      name: "",
      ticketCount: 1,
      ticketType: "COMP",
    },
  });

  const addMutation = useMutation({
    mutationFn: async (data: ManualEntryFormData) => {
      return apiRequest("POST", `/api/customer-list/${customerListId}/manual-entries`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/customer-list"] });
      toast({
        title: "Entry Added",
        description: "Manual entry has been added successfully.",
      });
      form.reset();
      setIsFormVisible(false);
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to add manual entry.",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (entryId: string) => {
      return apiRequest("DELETE", `/api/customer-list/${customerListId}/manual-entries/${entryId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/customer-list"] });
      toast({
        title: "Entry Deleted",
        description: "Manual entry has been removed.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete manual entry.",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: ManualEntryFormData) => {
    addMutation.mutate(data);
  };

  const handleDelete = (entryId: string) => {
    if (confirm("Are you sure you want to remove this entry?")) {
      deleteMutation.mutate(entryId);
    }
  };

  return (
    <Card className="no-print">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <UserPlus className="h-5 w-5" />
              Manual Entries
            </CardTitle>
            <CardDescription>
              Add comp or press tickets to the customer list
            </CardDescription>
          </div>
          <Button
            onClick={() => setIsFormVisible(!isFormVisible)}
            size="sm"
            data-testid="button-toggle-manual-entry-form"
          >
            <Plus className="h-4 w-4 mr-2" />
            {isFormVisible ? "Cancel" : "Add Entry"}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {isFormVisible && (
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 border rounded-lg p-4 bg-muted/50">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Enter person's name"
                        {...field}
                        data-testid="input-manual-entry-name"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="ticketCount"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Ticket Count</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          min="1"
                          max="100"
                          {...field}
                          data-testid="input-manual-entry-ticket-count"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="ticketType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Type</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-manual-entry-type">
                            <SelectValue placeholder="Select type" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="COMP">COMP</SelectItem>
                          <SelectItem value="PRESS">PRESS</SelectItem>
                          <SelectItem value="GUEST">GUEST</SelectItem>
                          <SelectItem value="OTHER">OTHER</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <Button
                type="submit"
                disabled={addMutation.isPending}
                className="w-full"
                data-testid="button-submit-manual-entry"
              >
                {addMutation.isPending ? "Adding..." : "Add Entry"}
              </Button>
            </form>
          </Form>
        )}

        {manualEntries.length > 0 ? (
          <div className="space-y-2">
            <h4 className="text-sm font-medium text-muted-foreground">Current Manual Entries</h4>
            {manualEntries.map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between p-3 border rounded-lg bg-card"
                data-testid={`manual-entry-${entry.id}`}
              >
                <div className="flex-1">
                  <p className="font-medium">{entry.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {entry.ticketType} • {entry.ticketCount} {entry.ticketCount === 1 ? "ticket" : "tickets"}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleDelete(entry.id)}
                  disabled={deleteMutation.isPending}
                  data-testid={`button-delete-manual-entry-${entry.id}`}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground text-center py-4">
            No manual entries yet. Click "Add Entry" to add comp or press tickets.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
