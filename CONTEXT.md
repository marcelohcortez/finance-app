# Context

## Domain Terms

### Investment
An asset held by the user with value that can fluctuate over time. Investments are tracked in the `investments` table and can be either crypto assets (bitcoin, ethereum) or stock assets (service_now).

### Asset Type
The category of investment:
- **crypto**: Digital currencies like bitcoin, ethereum that typically fluctuate significantly in value and may generate no regular income
- **stock**: Shares in companies that provide price fluctuations and potentially dividends

### ServiceNow
A specific stock investment (symbol: SNOW) held by the user. The investment is defined as 3.45160845 shares purchased at $144.87/share on August 28, 2026.

### Portfolio Value
The total value of all investments including crypto and stocks combined with all other assets (savings, accounts) in the user's financial portfolio.

### Real-time Price
Market price updates for investments that occur during active application sessions:
- For crypto assets: updates every minute when app is open
- For stock assets: updates every minute during market hours when app is open

## Investment Strategies

### HODL Strategy 
A long-term buy-and-hold investment approach focused on cryptocurrencies, where users hold onto assets for extended periods regardless of short-term price fluctuations.

### Stock Trading Strategy  
A more active approach for stocks that involves:
- Monitoring price movements
- Considering selling opportunities when significant gains are achieved (e.g., 20-30%)
- Potential for additional purchases on dips

## Financial Tip Engine Logic

The financial tips engine provides recommendations based on investment performance and is separated by asset type:
1. Crypto-specific recommendations (HODL-based)
2. Stock-specific recommendations (price movement-based)
