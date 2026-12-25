/* HU flop-start Pio line bodies, no solver or I/O. See:
 * https://piosolver.com/docs/upi/commands/
 * https://piosolver.com/docs/viewer/postflop_tree_building/
 * Inputs are numbers. One betPct (50 means 50%) and one raiseX (3 means
 * raise TO 3x the street bet), repeated on all streets. One chip is the
 * smallest representable opening wager; there is no blind input. Integer
 * rounding is nearest, halves up. Stack caps may yield a short all-in.
 */
(function () {
  'use strict';

  // Use the input's decimal representation; avoid binary half-chip errors.
  function ratio(value, divisor) {
    const [mantissa, exp = '0'] = String(value).split('e');
    const [whole, frac = ''] = mantissa.split('.');
    const scale = frac.length - Number(exp);
    const n = BigInt(whole + frac) * 10n ** BigInt(Math.max(0, -scale));
    const d = BigInt(divisor) * 10n ** BigInt(Math.max(0, scale));
    return (amount, remaining) => {
      const rounded = (2n * BigInt(amount) * n + d) / (2n * d);
      return rounded >= BigInt(remaining) ? remaining : Math.max(1, Number(rounded));
    };
  }

  function makeTree28({pot, stack, betPct, raiseX}) {
    for (const [name, amount] of [['pot', pot], ['stack', stack]]) {
      if (!Number.isInteger(amount) || amount < 1 || amount > 700000000)
        throw new RangeError(name + ' must be integer chips from 1 to 700000000');
    }
    if (!Number.isFinite(betPct) || betPct <= 0)
      throw new RangeError('betPct must be a positive finite number');
    if (!Number.isFinite(raiseX) || raiseX < 2)
      throw new RangeError('raiseX must be a finite raise-to multiple of at least 2');
    const betSize = ratio(betPct, 100);
    const raiseSize = ratio(raiseX, 1);
    const lines = [];
    function street(i, base, prefix) {
      const remaining = stack - base;
      const bet = betSize(pot + 2 * base, remaining);
      const b = base + bet;
      const r = base + raiseSize(bet, remaining);
      if (i < 2) street(i + 1, base, [...prefix, base, base]); // check-check
      for (const start of [[...prefix, base], prefix]) { // IP after check, then OOP
        const wager = [...start, b];
        if (b === stack) {
          lines.push(wager.join(' '));
          continue;
        }
        if (i < 2) street(i + 1, b, [...wager, b]); // call bet
        const raised = [...wager, r];
        if (i === 2 || r === stack) lines.push(raised.join(' '));
        else street(i + 1, r, [...raised, r]); // call raise
      }
    }
    // As in a compact schematic, each line includes its aggressive prefixes;
    // folds and closing calls/checks require no extra command.
    street(0, 0, []);
    return lines;
  }

  if (typeof window !== 'undefined') window.makeTree28 = makeTree28;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = makeTree28;
    module.exports.makeTree28 = makeTree28;
  }
})();
