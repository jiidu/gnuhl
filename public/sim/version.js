// Copyright (C) 2026 JP Hakoluoto. GnuHL is free software: GNU GPL version 3 or later,
// with additional terms under section 7 (see LICENSE, ADDITIONAL-TERMS.md and NOTICE).
// Works based on GnuHL must keep the attribution "Based on GnuHL by JP Hakoluoto".
// The version numbers that the browser and the server compare.

// Network protocol: browser and server must match. Raise it when the messages or the snapshot
// format change.
export const PROTOCOL = 2; // 2: a spectator is moved into a freed player slot ('slot' message)

// Game version (semantic versioning). Kept in step with package.json by scripts/bump-version.js.
export const VERSION = '0.4.16';
