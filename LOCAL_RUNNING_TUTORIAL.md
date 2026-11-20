# Finance App Local Running Tutorial

## Project Overview
This is a finance tracking application that monitors investments (crypto and stocks) with real-time price updates and automated financial tips. The project consists of:
- Frontend: React-based web application using Vite
- Backend: Node.js/Express server
- Database integration via Supabase (setup instructions provided)

## Prerequisites
- Node.js (v18+ recommended)
- pnpm package manager
- Git

## Setup Instructions

### 1. Install Dependencies
Navigate to the project directory and install all dependencies:
```bash
cd /Users/marcelohenriquescortez/Local-Sites/finance-app/finance-app-web
pnpm install
```

### 2. Understanding the Project Structure
```
finance-app-web/
├── client/          # Frontend code
│   ├── src/         # React application source
│   └── public/      # Static assets
├── server/          # Backend server (Express)
│   └── index.ts     # Main server file
├── package.json     # Project dependencies and scripts
└── vite.config.ts   # Vite configuration
```

### 3. Running the Application

#### Development Mode
To run in development mode with hot reload:
```bash
cd /Users/marcelohenriquescortez/Local-Sites/finance-app/finance-app-web
pnpm dev
```
This will start the development server on http://localhost:5173

#### Production Build
To build for production:
```bash
cd /Users/marcelohenriquescortez/Local-Sites/finance-app/finance-app-web
pnpm build
```

#### Production Start
To run in production mode:
```bash
cd /Users/marcelohenriquescortez/Local-Sites/finance-app/finance-app-web
pnpm start
```

## Testing Requirements

### 1. Basic Functionality Test
After starting the development server, open your browser to `http://localhost:5173` and verify:
- The main application loads
- No errors in the browser console
- All UI components render properly

### 2. Backend Tests
The backend provides a simple static file server that serves the frontend. You can test it by:
```bash
curl http://localhost:3000/
```

## Database Integration Setup (Optional but Recommended)

The application is designed to work with Supabase for investment tracking and automated tips.

### Supabase Setup Instructions (`SUPABASE_SETUP.md` Summary):

1. Create a Supabase project 
2. Set up two edge functions:
   - `crypto-prices` (updates crypto prices from CoinGecko API)
   - `stock-prices` (updates stock prices using external APIs)
3. Configure cron jobs to run these functions every minute
4. Set required environment variables in Supabase:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - Optional: `COINGECKO_API_KEY`

## Custom Testing

### Local Development Features:
- Hot reloading during development
- TypeScript type checking
- Modern React components with Tailwind CSS styling
- Integrated UI libraries (Radix UI, Lucide React icons)
- Responsive design for all screen sizes
- Financial visualization with Recharts

### Extension Points:
1. Add new investment types by extending data models
2. Implement additional financial strategies 
3. Connect to different API providers for real-time prices
4. Extend the tip engine with new recommendation algorithms

## Troubleshooting

### Common Issues:
1. **Missing dependencies**: Run `pnpm install` to ensure all packages are installed
2. **Port conflicts**: Change port in .env file or use `pnpm dev --port 3001`
3. **Build errors**: Clean and rebuild with `pnpm build && pnpm start`

### Quick Verification Commands:
```bash
# Check if all dependencies are installed
cd /Users/marcelohenriquescortez/Local-Sites/finance-app/finance-app-web && pnpm list

# Verify development server works
cd /Users/marcelohenriquescortez/Local-Sites/finance-app/finance-app-web && pnpm dev

# Build and test production version
cd /Users/marcelohenriquescortez/Local-Sites/finance-app/finance-app-web && pnpm build && pnpm start
```

This local setup allows you to fully test and develop the finance application without requiring external services. Once properly configured, it will enable real-time investment tracking with automated financial tips based on both crypto (HODL strategy) and stock (trading strategy) investments.