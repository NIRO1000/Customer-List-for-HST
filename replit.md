# Customer List Viewer

## Overview

This is a secure web application for Hope Street Theatre that receives customer event data via webhook and displays it in a password-protected interface. The application parses email bodies containing customer lists for events (concerts, shows, etc.) and presents the data in a searchable, printable table format. Built with a React frontend and Express backend, it uses PostgreSQL database for persistent, secure storage of customer data.

## Security Features

**Authentication**: Password-protected access using session-based authentication. Staff must log in with ACCESS_PASSWORD to view customer data.

**Session Management**: PostgreSQL-backed sessions (via connect-pg-simple) with secure cookies (httpOnly, sameSite: lax). Sessions persist for 24 hours and survive server restarts.

**Webhook Security**: Zapier webhook endpoint requires WEBHOOK_TOKEN authentication to prevent unauthorized data submissions.

**Environment Variables** (all required):
- `SESSION_SECRET`: Auto-configured by Replit for session encryption
- `ACCESS_PASSWORD`: User-defined password for staff login
- `WEBHOOK_TOKEN`: User-defined token for Zapier webhook authentication
- `DATABASE_URL`: Auto-configured PostgreSQL connection string

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Framework**: React with TypeScript, built using Vite as the build tool.

**UI Component Library**: Radix UI primitives with shadcn/ui components styled using Tailwind CSS. The "new-york" style variant is used with a neutral base color and CSS variables for theming.

**Routing**: Wouter for lightweight client-side routing:
- `/login`: Password authentication page
- `/`: Protected customer list viewer (requires authentication)
- 404 fallback for unmatched routes

**State Management**: 
- TanStack Query (React Query) for server state management with manual refresh
- Local React state for search filtering and UI interactions
- useAuth hook for authentication state

**Key Design Patterns**:
- Component composition with separate presentational components (EventHeader, CustomerTable, SummaryStats, SearchBar, WaitingState, ManualEntriesPanel)
- Custom hooks for mobile detection and toast notifications
- Real-time data polling to keep customer lists up-to-date

**Manual Entries Feature**:
- Staff can add comp, press, guest, or other tickets directly to customer lists
- Manual entries are stored in the database and automatically merged with webhook customer data
- All statistics (total customers, seats, printed tickets, available for walk-up) automatically update to include manual entries
- Manual entries appear in the customer table and are included in print output
- Available ticket types: COMP, PRESS, GUEST, OTHER

### Backend Architecture

**Framework**: Express.js with TypeScript running on Node.js.

**API Structure**: RESTful endpoints:
- `POST /api/verify-password`: Authenticate with ACCESS_PASSWORD
- `GET /api/check-auth`: Check authentication status
- `POST /api/logout`: Destroy session and log out
- `POST /api/customer-list`: Webhook endpoint (requires WEBHOOK_TOKEN)
- `GET /api/customer-list`: Retrieve latest customer data with merged manual entries (requires authentication)
- `POST /api/customer-list/:id/manual-entries`: Add manual comp/press ticket entry (requires authentication)
- `DELETE /api/customer-list/:customerListId/manual-entries/:entryId`: Remove manual entry (requires authentication)

**Data Storage**: PostgreSQL database using Drizzle ORM with Neon serverless driver. The `DatabaseStorage` class implements persistent storage for customer lists and sessions.

**Email Parsing Logic**: Server-side parsing of email body text to extract:
- Event metadata (name, date, venue, generated date)
- Customer records (ID, order number, name, seat information, print status)
- Aggregate statistics (total customers, total seats)

**Middleware Stack**:
- JSON body parsing with raw body preservation
- express-session with PostgreSQL store for authentication
- Request logging for API endpoints with timing and response capture
- Vite development middleware for serving the frontend in development mode

### Data Model

**Database Schema** (defined with Drizzle ORM):
- `customer_lists` table: Stores parsed customer event data
  - Fields: id (UUID), emailBody, eventName, eventDate, venue, generatedDate, totalCustomers, totalSeats, customers (JSON string), receivedAt
- `manual_entries` table: Stores manually added comp/press tickets
  - Fields: id (UUID), customerListId (FK to customer_lists), name, ticketCount, ticketType, section, row, seats, notes, createdAt
- `session` table: Stores encrypted session data (auto-created by connect-pg-simple)
- Schema location: `shared/schema.ts` for code sharing between frontend and backend

**Validation**: Zod schemas for runtime type validation, with insert schemas derived from Drizzle table definitions.

**Type Safety**: Full TypeScript coverage with shared types between client and server via the `shared` directory.

### External Dependencies

**Database**: 
- Drizzle ORM configured for PostgreSQL via `@neondatabase/serverless`
- WebSocket configuration for Neon serverless (using `ws` library)
- Connection via `DATABASE_URL` environment variable
- Schema migrations via `npm run db:push`

**Session Management**:
- express-session with connect-pg-simple for PostgreSQL-backed sessions
- Secure cookie configuration (httpOnly, sameSite, secure in production)

**UI Libraries**:
- Radix UI: Complete set of accessible UI primitives (dialogs, dropdowns, tooltips, etc.)
- Tailwind CSS: Utility-first styling with custom theme configuration
- Lucide React: Icon library for UI elements

**Data Fetching**:
- TanStack Query: Async state management with caching and auto-refetching

**Build Tools**:
- Vite: Frontend bundler and dev server with React plugin
- esbuild: Backend bundling for production builds
- tsx: TypeScript execution for development server

**Replit Integration** (development only):
- `@replit/vite-plugin-runtime-error-modal`: Error overlay in development
- `@replit/vite-plugin-cartographer`: Code navigation features
- `@replit/vite-plugin-dev-banner`: Development environment banner

**Utilities**:
- date-fns: Date formatting and manipulation
- clsx + tailwind-merge: Conditional CSS class composition
- nanoid: Unique ID generation
- wouter: Minimal client-side routing

**Notable Architectural Decisions**:

1. **Security-First Design**: All customer data access requires password authentication. Sessions are stored in PostgreSQL for persistence and security. Webhook endpoint requires token authentication to prevent unauthorized data submissions.

2. **Shared Schema Pattern**: Database schema and types are defined once in `shared/schema.ts` and imported by both client and server, ensuring type consistency across the stack.

3. **PostgreSQL Storage**: Uses Neon serverless PostgreSQL for persistent storage of customer data and sessions. The `DatabaseStorage` class implements the `IStorage` interface for database operations.

4. **Email Parsing Strategy**: Email body parsing happens server-side before storage, transforming unstructured text (tab-delimited or newline-separated) into structured JSON. Supports both Zapier email formats.

5. **Manual Refresh Pattern**: Frontend uses manual refresh button instead of auto-polling to minimize costs while allowing staff to check for updates on demand.

6. **Print Optimization**: CSS classes (`no-print`, `print-optimize`) enable browser printing with selective element visibility, allowing users to generate physical customer lists.

7. **Protected Routes**: Frontend uses ProtectedRoute component to guard authenticated pages. Unauthenticated users are redirected to /login.

8. **Monorepo Structure**: Client, server, and shared code coexist in a single repository with path aliases configured in both TypeScript and Vite for clean imports.

## Deployment Checklist

Before publishing to production:
1. ✅ Set ACCESS_PASSWORD secret (strong password for staff login)
2. ✅ Set WEBHOOK_TOKEN secret (random token for Zapier webhook)
3. ✅ DATABASE_URL and SESSION_SECRET are auto-configured by Replit
4. Configure Zapier to include webhookToken in request body when posting to `/api/customer-list`
5. Share ACCESS_PASSWORD with theatre staff who need access
6. Test authentication flow and webhook data submission