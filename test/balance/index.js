// GnuHL – gameplay balance measurements (not pass/fail). Run with: npm run balance
// Each script plays thousands of short headless situations and prints percentages.
'use strict';
for (const name of ['shots', 'deke', 'bots', 'rush', 'callpass', 'tip', 'onetimer', 'feed']) {
  console.log(`\n== ${name} ==`);
  require(`./${name}.js`);
}
