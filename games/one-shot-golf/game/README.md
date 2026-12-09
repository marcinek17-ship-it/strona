# One Shot Golf v1.3.1

Open `index.html` directly or on a static host. Choose Polish or English on first entry. The choice is saved locally.

## Two modes
- Campaign: 200 fixed levels (12 handcrafted, 188 procedural), unlimited retries, automatic next level, saved selected and unlocked levels, 20-level pages, replay unlocked levels. Shared gems awarded only on first campaign completion; campaign never changes record score. Completing 200 returns to the campaign selector.
- Record: separate randomized seeded layouts, three lives, +1 life every fifth completed hole (maximum 3), existing score and rewarded retry. First 100 holes select from three verified variants each, avoiding expensive runtime generation on those holes; beyond 100 the seeded generator creates fresh courses. A retry preserves the exact board. Existing record and cosmetics survive save migration.
- Both modes: full aim through hole 10, medium 11–20, short from 21, full aim on retry; campaign mechanic-introduction levels have full aim. Existing aim settings can disable enhanced help. No new power-ups.
- Generator requires six of eight combined angle/power error probes, plus timing checks for moving obstacles. Existing shortcut and geometry checks remain. Procedural layouts changed from v1.2.

## Testing
Append `?debug=1` for the sandbox debug panel. Console: `OneShotGolf.Game.setDebugMode(true); OneShotGolf.Game.debugLoadLevel(52,true);` for campaign; pass `'record'` as third argument for record. `OneShotGolf.SelfTest.run(150)` returns to menu without saving game progress. `OneShotGolf.SelfTest.quality(1,400)` audits campaign geometry and solutions. `OneShotGolf.SelfTest.balance(1,400,40)` tests imperfect shots in campaign; `OneShotGolf.SelfTest.balance(1,100,40,'record',123456)` for a seeded record run.

Final verification: 32/32 self-test checks, 9/9 mock DOM and persistence integration checks, 400 campaign holes (388 procedural; no detected exact/rounded duplicates, no unintended tested direct shots, no fallback), 300 record variants independently verified. 40,000 simulated trials across two modes and two skill profiles (52,403 shots). Campaign precise profile: 96.69% first, 99.04% within two; learning profile 57.36% first, 84.98% within two. Record sample: precise 95.98% first, 98.50% within two; learning 57.90% first, 85.30% within two. These are execution tolerance estimates around known winning trajectories, not human success predictions. Some bumper holes remain comparatively demanding. An additional stricter generator experiment exceeded the tool execution limit and was not included. Runtime generation beyond the precomputed ranges can take longer and retain a rare fallback path. Real browser/device visual and manual gameplay tests have not been performed.

## v1.3.1 cosmetic update
- Green themed native scrollbars in all scrollable modals (including Balls and Guide), vertical touch scrolling.
- 10 cosmetic balls: classic free, nine other skins 50 gems each. Removed rainbow; added Ocean, Copper and Obsidian. Existing owned skins retained, former Rainbow owners refunded 350 gems once at migration. Physics and generation unchanged.
- SelfTest 33/33; seven additional mock DOM/Canvas and storage checks passed. Scrollbar appearance and skin artwork not visually verified in a real browser.
