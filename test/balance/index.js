// GnuHL – gameplay balance measurements (not pass/fail). Run with: npm run balance
// Each script plays thousands of short headless situations and prints percentages.
for (const name of [
  'shots',
  'deke',
  'bots',
  'rush',
  'teampass',
  'tactics',
  'tip',
  'onetimer',
  'feed',
  'story',
]) {
  console.log(`\n== ${name} ==`);
  await import(`./${name}.js`);
}
