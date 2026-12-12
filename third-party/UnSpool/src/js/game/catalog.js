// Static content tables: shop items, achievements, daily quests, collectible charms.
// Pure data (plus tiny pure functions) so the tests and the UI can both read it.

export const SLOTS = ['theme', 'line', 'head', 'trail', 'bg'];
export const SLOT_LABEL = { theme: 'Colour themes', line: 'Line styles', head: 'Arrowheads', trail: 'Trails', bg: 'Backgrounds' };

/** cost 0 = owned from the start. */
export const SHOP = {
  theme: [
    { id: 'cream', name: 'Cream & Coral', cost: 0, blurb: 'The classic paper look.' },
    { id: 'clarity', name: 'Clarity', cost: 0, blurb: 'Colour-blind safe palette with high contrast.' },
    { id: 'mint', name: 'Mint Tea', cost: 150, blurb: 'Soft greens on pale linen.' },
    { id: 'sky', name: 'Morning Sky', cost: 150, blurb: 'Cool blues and warm sun.' },
    { id: 'rose', name: 'Rose Quartz', cost: 200, blurb: 'Dusty pinks and plum ink.' },
    { id: 'ember', name: 'Ember Night', cost: 300, blurb: 'Glowing lines on charcoal.' },
    { id: 'mono', name: 'Monochrome', cost: 250, blurb: 'Ink on paper, nothing else.' },
  ],
  line: [
    { id: 'thin', name: 'Fine Line', cost: 0, blurb: 'Thin and precise.' },
    { id: 'chalk', name: 'Chalk', cost: 120, blurb: 'Soft, slightly grainy strokes.' },
    { id: 'brush', name: 'Brush', cost: 180, blurb: 'Bolder lines with tapered ends.' },
    { id: 'neon', name: 'Neon', cost: 240, blurb: 'Glowing tubes.' },
  ],
  head: [
    { id: 'triangle', name: 'Triangle', cost: 0, blurb: 'Classic arrowhead.' },
    { id: 'chevron', name: 'Chevron', cost: 80, blurb: 'Open V.' },
    { id: 'dot', name: 'Dot', cost: 80, blurb: 'A simple bead.' },
    { id: 'diamond', name: 'Diamond', cost: 100, blurb: 'Sharp and shiny.' },
    { id: 'leaf', name: 'Leaf', cost: 140, blurb: 'Curved and organic.' },
  ],
  trail: [
    { id: 'none', name: 'No trail', cost: 0, blurb: 'Clean exits.' },
    { id: 'spark', name: 'Sparks', cost: 100, blurb: 'A few sparks as arrows leave.' },
    { id: 'ribbon', name: 'Ribbon', cost: 160, blurb: 'A fading ribbon behind each slide.' },
    { id: 'stars', name: 'Stardust', cost: 220, blurb: 'Tiny stars in the wake.' },
  ],
  bg: [
    { id: 'paper', name: 'Plain Paper', cost: 0, blurb: 'Quiet and clean.' },
    { id: 'grid', name: 'Graph Paper', cost: 80, blurb: 'Faint grid lines.' },
    { id: 'dots', name: 'Dot Grid', cost: 80, blurb: 'Bullet-journal dots.' },
    { id: 'waves', name: 'Soft Waves', cost: 140, blurb: 'Slow drifting contours.' },
    { id: 'stars', name: 'Night Sky', cost: 200, blurb: 'A scatter of faint stars.' },
  ],
};

export const DEFAULT_INV = { theme: ['cream', 'clarity'], line: ['thin'], head: ['triangle'], trail: ['none'], bg: ['paper'] };
export const DEFAULT_EQUIP = { theme: 'cream', line: 'thin', head: 'triangle', trail: 'none', bg: 'paper' };

export function findItem(slot, id) {
  return (SHOP[slot] || []).find((x) => x.id === id) || null;
}

/* ------------------------------------------------------------------ charms (boss collectibles) */

export const CHARMS = [
  'Acorn', 'Bell', 'Compass', 'Dewdrop', 'Ember', 'Feather', 'Glimmer', 'Horizon', 'Ivy', 'Jewel', 'Kite', 'Lantern',
  'Moth', 'Nest', 'Opal', 'Pebble', 'Quill', 'Ribbon', 'Seashell', 'Thimble', 'Umbrella', 'Violet', 'Whistle', 'Zephyr',
].map((name, i) => ({ id: i, name, hue: (i * 15) % 360 }));

/** The charm that drops from the boss of a given level (every 10th level), cycling through the set. */
export function charmForBoss(level) {
  return CHARMS[(Math.floor(level / 10) - 1) % CHARMS.length].id;
}

/* ------------------------------------------------------------------ achievements */

// progress(save) => current number; goal => needed; reward => coins
const stat = (k) => (s) => s.stats[k] || 0;
export const ACHIEVEMENTS = [
  { id: 'first_win', name: 'First Slide', desc: 'Clear your first level.', goal: 1, progress: stat('wins'), reward: 20, icon: 'play' },
  { id: 'wins_25', name: 'Getting Warm', desc: 'Clear 25 levels.', goal: 25, progress: stat('wins'), reward: 40, icon: 'check' },
  { id: 'wins_100', name: 'Century', desc: 'Clear 100 levels.', goal: 100, progress: stat('wins'), reward: 120, icon: 'check' },
  { id: 'wins_500', name: 'Unstoppable', desc: 'Clear 500 levels.', goal: 500, progress: stat('wins'), reward: 400, icon: 'trophy' },
  { id: 'level_50', name: 'Halfway to Anywhere', desc: 'Reach level 50.', goal: 50, progress: (s) => s.adventure.highest, reward: 60, icon: 'levels' },
  { id: 'level_243', name: 'Deep Tangle', desc: 'Reach level 243.', goal: 243, progress: (s) => s.adventure.highest, reward: 200, icon: 'levels' },
  { id: 'stars_30', name: 'Star Collector', desc: 'Earn 30 stars.', goal: 30, progress: stat('stars'), reward: 40, icon: 'star' },
  { id: 'stars_300', name: 'Constellation', desc: 'Earn 300 stars.', goal: 300, progress: stat('stars'), reward: 200, icon: 'star' },
  { id: 'flawless_5', name: 'Steady Hands', desc: 'Win 5 levels with no mistakes and no hints.', goal: 5, progress: stat('flawless'), reward: 50, icon: 'drop' },
  { id: 'flawless_50', name: 'Surgeon', desc: 'Win 50 levels with no mistakes and no hints.', goal: 50, progress: stat('flawless'), reward: 250, icon: 'drop' },
  { id: 'boss_1', name: 'Boss Slayer', desc: 'Beat a boss level.', goal: 1, progress: stat('bossWins'), reward: 40, icon: 'trophy' },
  { id: 'boss_10', name: 'Boss Rush', desc: 'Beat 10 boss levels.', goal: 10, progress: stat('bossWins'), reward: 200, icon: 'trophy' },
  { id: 'combo_8', name: 'In the Flow', desc: 'Reach a x8 combo.', goal: 8, progress: stat('bestCombo'), reward: 50, icon: 'sparkle' },
  { id: 'arrows_1000', name: 'Thousand Slides', desc: 'Slide out 1,000 arrows.', goal: 1000, progress: stat('arrows'), reward: 80, icon: 'skip' },
  { id: 'arrows_20000', name: 'Arrow Rain', desc: 'Slide out 20,000 arrows.', goal: 20000, progress: stat('arrows'), reward: 300, icon: 'skip' },
  { id: 'gems_50', name: 'Magpie', desc: 'Collect 50 gems.', goal: 50, progress: stat('gems'), reward: 60, icon: 'sparkle' },
  { id: 'daily_1', name: 'Daily Habit', desc: 'Clear a Daily Puzzle.', goal: 1, progress: stat('dailyWins'), reward: 30, icon: 'cal' },
  { id: 'daily_streak_7', name: 'Week of Puzzles', desc: 'Reach a 7-day Daily Puzzle streak.', goal: 7, progress: (s) => s.daily.best, reward: 120, icon: 'cal' },
  { id: 'endless_1500', name: 'Endless Runner', desc: 'Score 1,500 in Endless.', goal: 1500, progress: (s) => s.endless.best, reward: 80, icon: 'chart' },
  { id: 'endless_8000', name: 'No End In Sight', desc: 'Score 8,000 in Endless.', goal: 8000, progress: (s) => s.endless.best, reward: 250, icon: 'chart' },
  { id: 'dash_800', name: 'Quick Fingers', desc: 'Score 800 in Time Attack.', goal: 800, progress: (s) => s.timeattack.best, reward: 80, icon: 'chart' },
  { id: 'zen_10', name: 'Inner Peace', desc: 'Finish 10 Zen boards.', goal: 10, progress: stat('zenBoards'), reward: 40, icon: 'sparkle' },
  { id: 'rule_perfect', name: 'Not A Single Drop', desc: 'Win a zero-mistake level.', goal: 1, progress: stat('perfectWins'), reward: 80, icon: 'drop' },
  { id: 'rule_timed', name: 'Beat the Clock', desc: 'Win a timed level.', goal: 1, progress: stat('timedWins'), reward: 60, icon: 'play' },
  { id: 'custom_1', name: 'Board Designer', desc: 'Clear a custom board.', goal: 1, progress: stat('customWins'), reward: 30, icon: 'palette' },
  { id: 'shopper_5', name: 'Fresh Look', desc: 'Own 5 cosmetic items beyond the starters.', goal: 5, progress: (s) => countOwned(s) - 7, reward: 50, icon: 'bag' },
  { id: 'charms_6', name: 'Charm Bracelet', desc: 'Collect 6 charms from bosses.', goal: 6, progress: (s) => s.charms.length, reward: 100, icon: 'sparkle' },
];

function countOwned(s) {
  return Object.values(s.inv).reduce((n, a) => n + a.length, 0);
}

/* ------------------------------------------------------------------ quests */

export const QUEST_TEMPLATES = [
  { id: 'arrows', stat: 'arrows', text: (n) => `Slide out ${n} arrows`, goals: [60, 100, 160], reward: 15 },
  { id: 'wins', stat: 'wins', text: (n) => `Clear ${n} levels`, goals: [2, 3, 4], reward: 15 },
  { id: 'flawless', stat: 'flawless', text: (n) => `Win ${n === 1 ? 'a level' : `${n} levels`} with no mistakes or hints`, goals: [1, 2], reward: 25 },
  { id: 'gems', stat: 'gems', text: (n) => `Collect ${n} gems`, goals: [4, 8], reward: 15 },
  { id: 'combo', stat: 'comboMax', text: (n) => `Reach a x${n} combo`, goals: [4, 6], reward: 20, max: true },
  { id: 'daily', stat: 'dailyWins', text: () => 'Clear today\'s Daily Puzzle', goals: [1], reward: 25 },
  { id: 'endless', stat: 'endlessRounds', text: (n) => `Clear ${n} Endless boards`, goals: [2, 4], reward: 20 },
  { id: 'stars', stat: 'starsEarned', text: (n) => `Earn ${n} stars`, goals: [5, 8], reward: 20 },
  { id: 'zen', stat: 'zenBoards', text: (n) => `Finish ${n === 1 ? 'a Zen board' : `${n} Zen boards`}`, goals: [1, 2], reward: 10 },
];

export function questText(q) {
  const t = QUEST_TEMPLATES.find((x) => x.id === q.id);
  return t ? t.text(q.goal) : q.id;
}
