/**
 * RSI Mean Revert strategy
 * Expects an array of candles (most recent last) and params object.
 * Returns { signal: 'BUY'|'SELL'|'HOLD', reason: string }
 */

const TA = require('ta-js'); // ta-js provides technical analysis functions

/**
 *
 * @param {Array<{ts:number, open:number, high:number, low:number, close:number, volume:number}>} candles
 * @param {{rsiPeriod:number, oversold:number, overbought:number, positionSizePct:number}} params
 * @returns {{signal: string, reason: string}}
 */
module.exports = function run(candles, params) {
  const { rsiPeriod = 14, oversold = 30, overbought = 70 } = params;

  if (!candles || candles.length < rsiPeriod + 1) {
    return { signal: 'HOLD', reason: 'Not enough candles for RSI calculation' };
  }

  // Extract close prices
  const closePrices = candles.map((c) => c.close);

  // Compute RSI using ta-js
  // ta-js rsi returns array of same length, with first values null
  const rsi = TA.rsi(closePrices, { period: rsiPeriod });

  // Get the most recent RSI value (last element)
  const currentRsi = rsi[rsi.length - 1];

  // If RSI is invalid (null), hold
  if (currentRsi === null || currentRsi === undefined) {
    return { signal: 'HOLD', reason: 'RSI calculation returned null' };
  }

  // Determine signal based on latest RSI
  let signal = 'HOLD';
  let reason = '';

  if (currentRsi < oversold) {
    signal = 'BUY';
    reason = `RSI ${currentRsi.toFixed(2)} is below oversold threshold ${oversold}`;
  } else if (currentRsi > overbought) {
    signal = 'SELL';
    reason = `RSI ${currentRsi.toFixed(2)} is above overbought threshold ${overbought}`;
  } else {
    reason = `RSI ${currentRsi.toFixed(2)} is within range`;
  }

  return { signal, reason };
};
