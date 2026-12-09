# Dinger chart

An optional subchart for the indicator workspace. Select **Dinger chart** in the existing chart-type menu. The original KLineCharts instance and all its indicator panes remain above it. The initial split is 50/50; drag the separator, use its arrow keys, or double-click it to reset.

## Boundaries

- `DingerChartLayout.vue`: split layout and lazy panel loading.
- `DingerPane.vue`: UI, localization, current instrument context and chart lifecycle.
- `chartBridge.mjs`: read-only subscriptions to the existing chart. Panning and zooming delegate to that chart so its history loader remains authoritative.
- `field.mjs`: pure OHLCV-to-field adapter. Uses native bar indices, including blank space and session gaps; caps visible geometry at 240 time samples × 64 price bins.
- `surface.mjs`: bounded display interpolation and candle-direction color classification. It does not alter raw sample quantities.
- `palette.mjs`: derives chart colors from the application's primary color and light/dark mode. The pane passes the same palette to WebGL and its DOM labels; theme changes preserve the current data window and view.
- `DingerRenderer.js`: disposable Three.js renderer with terrain, price cells and overhead heatmap. This module has no API, account or indicator-runtime access.

The same native data list supplies history and live prices. No extra quote requests, fixed BTC feed or simulated candles are used. The panel does not mutate candles, run indicators, generate trading signals or place orders. Subscriptions, timers and WebGL resources are released on exit; rendering pauses on deactivation or when the browser tab is hidden.

## Data meaning

This version uses **OHLCV estimates** for all markets. Each candle's reported volume is uniformly distributed across its low–high range. Flat candles go into one price bin. Grouped samples preserve total volume. Height represents estimated volume in each time/price cell, in the source's original volume unit; this can differ across markets and contract types. Terrain and price-cell colors represent the volume-weighted candle body/range ratio: upward above 0.08, downward below -0.08, neutral otherwise. The directional legend follows the theme: cool accents color upward candles with coral for downward candles; warm accents color downward candles with teal for upward candles. Neutral cells stay blue-gray. This is candle direction, never aggressor buy/sell volume; the original buy/sell fields stay null and delta stays zero. Heatmap colors instead show estimated volume using a sequential theme gradient, with contour levels at 10%, 25%, 40%, 60% and 80% of the displayed volume axis maximum.

Terrain and heatmap use smoothstep interpolation between the field samples, preserving the sample values and extrema without overshoot. Desktop subdivision is 3, compact subdivision is 2. This is a visual interpolation, not additional trade data; mouse samples and price-cell heights always use the raw estimates. Price cells have separate edges and colors for legibility. The panel starts in free 3D rotation. The toolbar icon toggles time panning and 3D rotation; the overhead heatmap uses time panning and restores the previous interaction mode when returning to a 3D view. In pan mode, PageUp/PageDown move history and +/- zoom the native chart, as do drag/scroll gestures.

This cannot reveal actual traded volume at each price, repeated price visits, resting order-book depth, aggressor buy/sell direction or the intrabar price path. The permanent source label and tooltip explain this. The theme-colored trace connects candle closes, not individual trades. The adapter boundary allows a separately verified trade-data adapter later; this version does not enable a trade tape feed.

## Optional price/volume context

The toolbar switch toggles time/price-anchored event pins and price guides without reducing the chart canvas height. Each historical pin uses only the 23 candles closed at its own timestamp; the forming candle is excluded and future candles cannot change an earlier event. Only state changes are emitted, separated by at least five bars. At most six desktop or three compact pins are selected across the window, prioritizing the selected pin, high-volume retracements, and low-progress activity. Projected labels avoid one another and remain attached by leader lines when rotated. Pins are keyboard-accessible buttons: click or Enter opens their evidence; Escape closes it. Selection survives live updates and changing the visual mode, but clears when its bar leaves the visible window, on an instrument change, or when context is disabled.

The collapsed overview shows the latest state. Its in-plot detail shows only three numbers (reported total volume, relative volume and net price change), the completed-bar timestamp, and one short explanation. Retracement observations also show the fraction given back or recovered. Historical selection replaces these values and price guides with the data available at that timestamp; it never substitutes today's levels for historical evidence. The original source's volume unit is retained: reported volume is neither monetary turnover nor net capital flow. Calculation formulas remain in this document instead of the product UI. The context layer starts enabled whenever the panel is created. Users can switch it off for the current panel; old persisted judgement preferences are no longer read. `judgement.mjs` is a pure calculation and `DingerJudgement.vue` owns presentation. Both are independent of the native indicator engine.

The last (possibly forming) bar is always excluded. The last 3 completed bars are compared with the preceding 20. Movement is the net close-to-open change divided by the baseline mean high–low range; activity is the recent mean volume divided by baseline mean volume. A directional advance requires absolute movement ≥ 0.6, activity ≥ 1, a matching volume-weighted body/range ratio ≥ 0.25, and at least 2 of 3 candle bodies in that direction. Smaller activity yields a thin-volume move. High activity (≥ 1.5) with small movement (< 0.6) yields a contest; activity < 0.6 without a directional move yields quiet trading. These are descriptive experimental rules, not validated trading signals or inferred aggressor volume.

Before classifying an advance, high-volume retracements are checked: activity ≥ 1.5, an excursion from the first open of at least 0.8 baseline ranges, that excursion > 1.5 times the opposite excursion, and ≥ 65% given back by the last close. The downside rule is symmetric. The retracement fraction is clamped to [0, 1]. This describes observed prices and cannot establish passive absorption, a reversal, or a causal capital requirement. A zero baseline range suppresses inference. Net percentage change is omitted for nonpositive starting prices. The evidence total sums all 3 reported candle volumes; it does not sum the estimated visible terrain or multiply volume by a closing price to fabricate turnover.

Levels use up to 60 completed candles, uniformly allocated over high–low ranges. The center is the highest estimated-volume bin. Upper/lower clusters are other local peaks above/below the reference close, at least two bins from the center and with at least 25% of its volume. Panning never changes the latest observation in the overview; historical navigation hides latest-only guides. Selecting an event shows levels built from up to 60 candles ending at that event. Loading older history can refine these levels until the 60-bar window is complete, but never changes the event's 23-bar evidence window.

Reference: [volume-profile terminology and distinction between candle direction and buy/sell volume](https://www.tradingview.com/support/solutions/43000502040-volume-profile-indicators-basic-concepts/). Our estimates use the existing chart timeframe, not lower-timeframe data or individual trades.

## Removal

1. Remove the `dinger` option from `src/views/indicator-ide/index.vue` (supported types, menu and icon style).
2. In `KlineChart.vue`, unwrap `dinger-chart-layout`, remove its import/registration and the `dinger` candle-type mapping. Keep the native chart, watermark and indicator tables.
3. Remove `src/locales/dinger-chart.js` and its two registration lines in `src/locales/index.js`.
4. Remove this directory, `tests/unit/dingerChart.test.mjs`, `tests/unit/dingerJudgement.test.mjs`, `tests/unit/dingerSurface.test.mjs`, the `three` dependency and its lockfile entries, and the `dinger-three` chunk rule in `vite.config.js`.

No backend schema, API or saved indicator code changes are required. Unsupported saved chart types already fall back to standard candles.

## Verification

`node --test tests/unit/dingerChart.test.mjs tests/unit/dingerJudgement.test.mjs tests/unit/dingerSurface.test.mjs` checks quantity conservation, session gaps, prepend alignment, bounded geometry, live updates, listener ownership, causal events, interpolation extrema and contour topology. Also run the normal frontend lint, i18n audit and production build. Check the actual indicator page for existing Python indicators, split resizing, theme changes, history navigation, mode switching and realtime updates.
