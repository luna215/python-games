// ─── The things you might want to change ───────────────────────────────────

// Shown on the cover, in panel 4, and on the birthday card.
export const NAME = 'Evolett';

// Signs the message on the last card.
export const FROM = 'Paul';

// The note on the birthday card. One string per paragraph.
export const MESSAGE = [
  'Sixteen chapters in, and this arc is already the best one.',
  'Keep making things that are yours. Happy birthday!',
];

// The puzzle stays locked behind a countdown until this moment:
// 2:00 PM Pacific on Tuesday, December 1, 2026. PST is UTC−8, so that's 22:00 UTC.
export const UNLOCK_AT = Date.UTC(2026, 11, 1, 22, 0, 0);
