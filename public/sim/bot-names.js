// Copyright (C) 2026 JP Hakoluoto. GnuHL is free software: GNU GPL version 3 or later,
// with additional terms under section 7 (see LICENSE, ADDITIONAL-TERMS.md and NOTICE).
// Works based on GnuHL must keep the attribution "Based on GnuHL by JP Hakoluoto".
// Names for the bots: an alliterative adjective and an animal, at most 14 characters.

const BOT_NAMES = [
  'Grumpy Gnu',
  'Gentle Gnu',
  'Tiny Tux',
  'Turbo Tux',
  'Proud Puffin',
  'Puffy Puffin',
  'Wild Walrus',
  'Wise Walrus',
  'Mighty Moose',
  'Merry Moose',
  'Bold Bison',
  'Big Bison',
  'Lucky Lynx',
  'Lazy Lynx',
  'Odd Otter',
  'Brave Bear',
  'Burly Bear',
  'Busy Beaver',
  'Fancy Fox',
  'Fast Fox',
  'Wily Wolf',
  'Silly Seal',
  'Swift Seal',
  'Happy Hare',
  'Hasty Hare',
  'Old Owl',
  'Royal Reindeer',
  'Noble Narwhal',
  'Polite Penguin',
  'Pesky Penguin',
  'Young Yak',
  'Bad Badger',
  'Eager Ermine',
  'Odd Orca',
  'Mean Musk Ox',
  'Wild Wolverine',
];

export function pickBotNames(count) {
  const pool = BOT_NAMES.slice();
  return Array.from({ length: count }, () => {
    const index = Math.floor(Math.random() * pool.length);
    return pool.splice(index, 1)[0];
  });
}
