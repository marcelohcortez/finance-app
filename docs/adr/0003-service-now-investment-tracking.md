# ADR 0003: ServiceNow Investment Tracking

## Status

Accepted

## Context

The finance tracking application needs to support ServiceNow (SNOW) stock investments in addition to existing cryptocurrency tracking. The user has purchased 3.45160845 shares of ServiceNow at $144.87/share on August 28, 2026.

## Decision

We will implement ServiceNow investment tracking by:
1. Extending the investments table to support 'stock' asset_type with 'SNOW' as asset_symbol
2. Implementing separate tip engines for crypto vs stock assets to provide appropriate recommendations
3. Creating a price update mechanism that fetches prices when the app is open:
   - Crypto assets (BTC): Every minute while app is open  
   - Stock assets (SNOW): Every minute during market hours while app is open
4. Maintaining unified dashboard views while providing separate detailed sections for different asset types

## Rationale

- The investments table schema already supports 'stock' as an asset type, so extending it to include SNOW is consistent with existing design
- Separate tip engines ensure appropriate strategies for different asset classes (HODL vs active trading)
- Live updates during app sessions provide relevant information without excessive resource usage
- Unifying the dashboard while allowing detailed views meets user needs for both overview and depth

## Consequences

### Positive
- Users can track both crypto and stock investments in one unified system
- Appropriate investment strategies for each asset type
- Real-time price updates during active sessions

### Negative
- Increased complexity in tip engine logic to handle different investment types
- Need to maintain separate update schedules for different asset types

## Implementation Details

The ServiceNow investment will be stored with fields:
- `asset_type`: 'stock'
- `asset_symbol`: 'SNOW'
- `quantity`: 3.45160845
- `purchase_price`: 144.87
- `purchase_date`: August 28, 2026 timestamp
- `current_price`: Updated from Yahoo Finance API
- `current_value`: quantity * current_price  
- `unrealized_gain_loss`: current_value - (quantity * purchase_price)