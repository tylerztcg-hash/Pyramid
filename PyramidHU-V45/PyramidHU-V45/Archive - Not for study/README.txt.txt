Pyramids V42 beta | Offline checks passed. Not yet run with Pio on Windows.
Native preset solve, save/reopen through the river and export speed remain unverified.

V42: Live saves remain under Documents\Perplexity\Pyramid\Live28. New queue plans persist on this PC. Approval is never saved. Closing the tab stops dispatch, not the current solve. Exact hand and navigation history are local to the browser session. Stack amounts are chips remaining at each decision.
Pyramids | Solver beta
Start Pio.cmd opens Live28.html through the local Windows bridge. Requires licensed Pio Edge 3.9.1. Offline pages do not start solves. Pio solves the exact flop from the selected two-player inputs, not a nearby saved board. Do not run while Pio is busy. Verify ranges and rake before solving. All five HU starts use the provisional HU27 10-flop preflop solve (0.202 vs 0.150 chips). Legacy solves retain their own inputs. Six-max chart inputs are estimates, not exact exports. The previous restricted pilot stays separate.

Historical notes:
PyramidHU-V27 | Heads-up 100bb

Extract the entire folder. Open Open.html for offline use. With Start Pio.cmd
on Windows, the Pilot library can restore the last saved decision across
ports when available. Offline history uses local browser storage when allowed.

Preflop: low-reach mixes may be sensitive to rounding. Unknown means no
exported action weight, not a fold. Select an exact hand and scroll below
the flop matrices for EV in chips. EV unavailable does not mean zero.

Restricted pilot only: provisional Pio ranges, not imported preflop. BTN opens to
2.5bb, BB calls and checks. BTN checks or bets half pot; BB calls or folds.
No flop raises, no BB 3-bet solution. Stops before the turn. No batch added.

Historical notes (earlier releases)
-----------------------------------
PyramidHU-V26 | Open.html: Pyramids preflop, three archived Pio pilot flops, separate chart library lookup. Start Pio.cmd: Windows live pilot only with installed licensed Pio. Do not run alongside another solve. No change to solver settings. Last decision saved locally per browser origin when permitted. No guaranteed cross-session restore on a different port. Prior version notes follow.
PyramidHU-V25 | 100bb
Open.html: Pyramids preflop and separate chart library flop lookup.
Library.html: the original V24 Pyramids flop library, with its separate Pio test.
16 decisions from 45 action exports. Conditional mixes divide each action weight by the sum for that class. Rounding matters for rare hands. Nine missing class/decision pairs remain unknown. SB opening weights were cross-checked against response exports, not independently solved.
No imported postflop solutions or changes to Pio inputs. The previous notes below refer to Library.html.

PyramidHU-V24 | Heads-up 100bb
Full ranges is the default before action. Selected actions filters the comparison.
Limped uses separate provisional Pio data (4,748 iterations, 0.202 chips vs
0.150 target, 5% rake capped at 2.4 BB). No limp flops included.
The live pilot and previous verification file remain V23; no new live solve.
Extract this entire folder. Open Library.html for the existing Pyramids flop library.
Pio results & import opens a separate viewer. Two real archived Pio results
are included. They use provisional preflop ranges, not chart library strategy.
Start Pio.cmd uses your installed Pio Edge 3.9.1 on Windows. Do not run during
another solve. Existing pilot only: BTN 2.5bb, BB call, forced check, BTN
check or half pot, BB call or fold. Not a BB 3-bet solver. No later streets.
Import one or more matching .json.gz results from PioResults23, not .cfr
or .done.json. Imported results stay in this browser profile. Keep originals.
Record checks validate format, model, range consistency and reported error,
not independent solver provenance. Only import your own trusted results.
No existing chart library data or Pio results are overwritten. Saved browser notes
may be scoped to the old file location. Keep the original build and backups.

Original viewer instructions (rake is not confirmed for your game):
Pyramids Heads-Up 100bb

1. Unzip the whole folder.
2. Double-click Library.html. No internet needed.
3. Click an action to move to the next player, or type in Quick lookup:
   srp sb QJs bb K9s Js8s3d x b33 c 2c

srp single-raised, 3bp 3-bet pot, 4bp 4-bet pot.
x check, c call, b33 bet 33% pot, r50 raise 50%, ai all-in.
Click a seat to lock a hand. It stays while you click through.
Range percentages are the solver's own. Hand percentages are read from
chart colours, nearest 5%, with suits grouped.
Saved spots stay in your browser. Use Download backup to keep them.
Source: Pyramids heads-up cash, 100bb · imported charts, labelled 5% rake with a 1bb cap.
The postflop charts look rake-free: both players' EVs add up to the full pot.
Chart preflop ranges exclude limps. Type limp for the separate Pio model.

The 130 single-raised and 4-bet flops added since V19 cover the flop only. Of 460 actions used at least 10% that need a flop response, 108 lack one. See unsaved_responses.csv. On 6s5s4d single-raised, BB bets 25%, BTN raises 50%: about 23 combos remain. Cell estimates can differ from the range header by 10 percentage points.
Pio pilot: 5% with a 2.4bb cap, not confirmed for your game.
225 of 225 flop boards.
Single-raised: 75 of 75 flops, 11 with turns and rivers.
3-bet: 75 of 75 flops, 24 with turns and rivers.
4-bet: 75 of 75 flops, 9 with turns and rivers.

Seat order: SB (button) left, BB right. Only the active seat changes.

V41: Validate the maximum playable investment separately from chips behind when Pio reports a shorter tree. All modeled paths must match on build and reopen.

V41: Nonzero ranges below 0.01 weighted combos now show <0.01 and a low-reach notice. See Study guide.md.
