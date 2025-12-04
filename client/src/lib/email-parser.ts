import type { Customer, ParsedCustomerList } from "@shared/schema";

export function parseEmailBody(emailBody: string): ParsedCustomerList {
  const lines = emailBody.split('\n').filter(line => line.trim());
  
  // Extract generated date (first line)
  const generatedDate = lines[0]?.replace('Generated On:', '').trim() || '';
  
  // Extract event info (second line)
  const eventLine = lines[1] || '';
  const eventMatch = eventLine.match(/^(.+?)\s+on\s+(.+)$/);
  let eventName = '';
  let eventDate = '';
  let venue = '';
  
  if (eventMatch) {
    const fullEventName = eventMatch[1].trim();
    eventDate = eventMatch[2].trim();
    
    // Try to separate venue from event name
    const venueMatch = fullEventName.match(/^(.+?)\s+(NEW GA \d+|GA \d+|\w+ \w+ \d+)(.*)$/);
    if (venueMatch) {
      venue = venueMatch[2].trim();
      eventName = (venueMatch[1] + (venueMatch[3] || '')).trim();
    } else {
      eventName = fullEventName;
    }
  }
  
  // Find customer data section
  const customerStartIndex = lines.findIndex(line => 
    line.includes('Customer #') && line.includes('Order #')
  );
  
  const customers: Customer[] = [];
  
  if (customerStartIndex !== -1) {
    // Process customer rows
    for (let i = customerStartIndex + 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      
      // Parse customer line - format: CustomerID OrderID Name SeatCount Section Row Seats PrintStatus
      const parts = line.split(/\s+/);
      if (parts.length < 6) continue;
      
      const customerId = parts[0];
      const orderId = parts[1];
      
      // Find where the name ends and seat count begins
      let nameEndIndex = 2;
      let seatCount = 0;
      
      // Look for the seat count (should be a number)
      for (let j = 2; j < parts.length; j++) {
        const maybeNumber = parseInt(parts[j]);
        if (!isNaN(maybeNumber) && maybeNumber > 0) {
          seatCount = maybeNumber;
          nameEndIndex = j;
          break;
        }
      }
      
      const name = parts.slice(2, nameEndIndex).join(' ');
      
      // Extract remaining parts after seat count
      const remainingParts = parts.slice(nameEndIndex + 1);
      
      // Section is typically "General" "Admission" or similar
      let section = '';
      let sectionEndIndex = 0;
      
      if (remainingParts[0] === 'General' && remainingParts[1] === 'Admission') {
        section = 'General Admission';
        sectionEndIndex = 2;
      } else {
        section = remainingParts[0] || '';
        sectionEndIndex = 1;
      }
      
      const row = remainingParts[sectionEndIndex] || '';
      
      // Find print status (ends with "Printed")
      let printStatusStartIndex = remainingParts.length;
      for (let k = sectionEndIndex + 1; k < remainingParts.length; k++) {
        if (remainingParts[k].includes('Printed') || remainingParts[k].includes('of')) {
          printStatusStartIndex = k;
          break;
        }
      }
      
      const seats = remainingParts.slice(sectionEndIndex + 1, printStatusStartIndex).join(' ');
      const printStatus = remainingParts.slice(printStatusStartIndex).join(' ');
      
      // Generate initials
      const nameParts = name.split(/[,\s]+/).filter(p => p.length > 0);
      const initials = nameParts.slice(0, 2).map(p => p[0]?.toUpperCase()).join('');
      
      customers.push({
        customerId,
        orderId,
        name,
        seatCount,
        section,
        row,
        seats,
        printStatus,
        initials,
      });
    }
  }
  
  const totalCustomers = customers.length;
  const totalSeats = customers.reduce((sum, customer) => sum + customer.seatCount, 0);
  const printedTickets = customers.reduce((sum, customer) => {
    const match = customer.printStatus.match(/(\d+)\s+of\s+\d+\s+Printed/);
    return sum + (match ? parseInt(match[1]) : 0);
  }, 0);
  const gaSeats = customers.filter(c => c.section.includes('General')).reduce((sum, c) => sum + c.seatCount, 0);
  
  return {
    eventName,
    eventDate,
    venue,
    generatedDate,
    customers,
    totalCustomers,
    totalSeats,
    printedTickets,
    gaSeats,
  };
}
