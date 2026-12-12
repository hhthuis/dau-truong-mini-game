// Shared constants for the arrow rules.

/** Directions: 0=up 1=right 2=down 3=left */
export const DX = [0, 1, 0, -1];
export const DY = [-1, 0, 1, 0];
export const OPP = [2, 3, 0, 1];
export const DIR_NAMES = ['up', 'right', 'down', 'left'];

/** Static cell kinds (things that are not arrows). */
export const SPECIAL = { NONE: 0, STONE: 1, PORTAL: 2 };

/** Result codes of casting a ray. Non-negative values are the id of the arrow that is in the way. */
export const HIT = { FREE: -9, STONE: -1, LOOP: -2, SELF: -3 };

/** Number of distinct colour bands used by colour-order levels. */
export const MAX_BANDS = 5;
