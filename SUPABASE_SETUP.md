  # Supabase Setup for Finance App

This document outlines the Supabase components that need to be created to complete the investment strategy automation features.

## Required Supabase Edge Functions

### 1. Crypto Price Update Function

Create a new edge function at `supabase/functions/crypto-prices/index.ts`:

```typescript
import { serve } from "https://deno.land/x/servest@v1.3.4/mod.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.0";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
);

async function fetchCryptoPrices() {
  // Fetch prices from CoinGecko API
  const response = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum&vs_currencies=eur');
  const data = await response.json();
  
  // Update investments with new prices
  const updates = Object.entries(data).map(([id, priceObj]) => ({
    symbol: id === 'bitcoin' ? 'BTC' : 'ETH',
    current_price: (priceObj as any).eur,
    last_updated: new Date().toISOString()
  }));
  
  // Update the database
  for (const update of updates) {
    await supabase
      .from('investments')
      .update({ 
        current_price: update.current_price,
        last_updated: update.last_updated 
      })
      .eq('symbol', update.symbol);
  }
}

Deno.serve(async () => {
  try {
    await fetchCryptoPrices();
    return new Response('Crypto prices updated successfully', { status: 200 });
  } catch (error) {
    console.error('Error updating crypto prices:', error);
    return new Response('Error updating prices', { status: 500 });
  }
});
```

### 2. Stock Price Update Function

Create a new edge function at `supabase/functions/stock-prices/index.ts`:

```typescript
import { serve } from "https://deno.land/x/servest@v1.3.4/mod.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.0";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
);

async function fetchStockPrices() {
  // For demonstration - this would integrate with a stock price API like Alpha Vantage, Yahoo Finance, etc.
  const stockSymbols = ['SNOW'];
  
  for (const symbol of stockSymbols) {
    // Mock price update - in actual implementation this would hit an external API
    const mockPriceChange = (Math.random() * 2) - 1; // Random change between -1% and +1%
    
    await supabase
      .from('investments')
      .update({ 
        current_price: supabase.rpc('calculate_new_price', { symbol, change_percentage: mockPriceChange }).data,
        last_updated: new Date().toISOString() 
      })
      .eq('symbol', symbol);
  }
}

Deno.serve(async () => {
  try {
    await fetchStockPrices();
    return new Response('Stock prices updated successfully', { status: 200 });
  } catch (error) {
    console.error('Error updating stock prices:', error);
    return new Response('Error updating prices', { status: 500 });
  }
});
```

## Required Supabase Cron Jobs

### 1. Crypto Price Update Cron Job
- Schedule: Every minute
- Function: crypto-prices

### 2. Stock Price Update Cron Job  
- Schedule: Every minute during market hours (9:30 AM to 4:00 PM)
- Function: stock-prices

## Required Supabase Functions

### 1. Financial Tip Generation Function
This function would be called whenever prices update to generate relevant tips based on current investment strategies.

### 2. Investment Strategy Assessment Function
This would evaluate each investment against its strategy rules (HODL for crypto, trading approach for stocks) and provide actionable insights.

## Required Environment Variables

Add the following to your Supabase environment:
- `SUPABASE_URL` - Your Supabase project URL
- `SUPABASE_SERVICE_ROLE_KEY` - Your Supabase service role key
- `COINGECKO_API_KEY` (optional) - If you want to upgrade to API with higher rate limits

## Implementation Instructions

1. Create a new Supabase project or use your existing one
2. In the Supabase dashboard, go to "Functions" and create two new functions:
   - `crypto-prices`
   - `stock-prices`
3. Add cron jobs for each function with appropriate scheduling
4. Set environment variables in Supabase under Settings > Variables
5. Deploy the functions

## Third-Party API Integrations

### Crypto Data
- CoinGecko API endpoint: `https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum&vs_currencies=eur`

### Stock Data  
- Yahoo Finance API (can use free version or premium service)
- Alpha Vantage API (requires key for higher rate limits)

## Security Considerations

1. Use Supabase Service Role keys only in edge functions for database operations
2. Implement rate limiting for API calls to prevent exceeding free tier limits
3. Ensure all price updates are timestamped and stored in the database
4. Implement proper error handling and logging

## Testing Requirements

1. Test that edge functions run without errors
2. Verify cron jobs trigger properly 
3. Check that database updates work correctly
4. Confirm tips are generated properly based on investment performance
5. Validate that different investment strategies produce appropriate recommendations

This setup will complete the automation layer needed for real-time price updates and strategy recommendations as defined in the project requirements.