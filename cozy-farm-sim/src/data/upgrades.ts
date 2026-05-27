export type UpgradeCategory = 'water' | 'tractor' | 'backpack' | 'land' | 'crops' | 'decor'

export interface UpgradeNode {
  id: string
  name: string
  description: string
  category: UpgradeCategory
  cost: number
  /** Prerequisite upgrade ids */
  requires: string[]
  /** Effect payload interpreted by game systems */
  effect: UpgradeEffect
}

export type UpgradeEffect =
  | { type: 'water_tier'; tier: number; growthMult: number }
  | { type: 'tractor_radius'; radius: number }
  | { type: 'backpack_slots'; slots: number }
  | { type: 'grid_expand'; addRowsCols: number }
  | { type: 'unlock_crop_tier'; tier: number }
  | { type: 'decor'; decorId: string }

/** Ordered for display in the tree — parents before children via requires[] */
export const UPGRADE_NODES: UpgradeNode[] = [
  {
    id: 'water_1',
    name: 'Copper Can',
    description: 'Crops grow 12% faster.',
    category: 'water',
    cost: 0,
    requires: [],
    effect: { type: 'water_tier', tier: 1, growthMult: 1.12 },
  },
  {
    id: 'water_2',
    name: 'Steel Can',
    description: 'Crops grow 28% faster.',
    category: 'water',
    cost: 45,
    requires: ['water_1'],
    effect: { type: 'water_tier', tier: 2, growthMult: 1.28 },
  },
  {
    id: 'water_3',
    name: 'Rainbow Can',
    description: 'Crops grow 45% faster — cozy shimmer included.',
    category: 'water',
    cost: 180,
    requires: ['water_2'],
    effect: { type: 'water_tier', tier: 3, growthMult: 1.45 },
  },
  {
    id: 'water_4',
    name: 'Thunder Can',
    description: 'Crops grow 65% faster. Yes, thunder can be cozy.',
    category: 'water',
    cost: 520,
    requires: ['water_3'],
    effect: { type: 'water_tier', tier: 4, growthMult: 1.65 },
  },

  {
    id: 'tractor_1',
    name: 'Lil Tractor',
    description: 'Harvest hits the clicked tile plus neighbors (3×3).',
    category: 'tractor',
    cost: 185,
    requires: [],
    effect: { type: 'tractor_radius', radius: 1 },
  },
  {
    id: 'tractor_2',
    name: 'Chunky Tractor',
    description: 'Bigger tractor, bigger grin — 5×5 harvest splash.',
    category: 'tractor',
    cost: 140,
    requires: ['tractor_1'],
    effect: { type: 'tractor_radius', radius: 2 },
  },
  {
    id: 'tractor_3',
    name: 'Mega Tractor',
    description: '7×7 harvest party. Respect the zucchini.',
    category: 'tractor',
    cost: 480,
    requires: ['tractor_2'],
    effect: { type: 'tractor_radius', radius: 3 },
  },

  {
    id: 'pack_1',
    name: 'Paper Satchel',
    description: '+8 harvest slots (stacked high).',
    category: 'backpack',
    cost: 0,
    requires: [],
    effect: { type: 'backpack_slots', slots: 16 },
  },
  {
    id: 'pack_2',
    name: 'Canvas Pack',
    description: 'Holds way more sparkly produce.',
    category: 'backpack',
    cost: 60,
    requires: ['pack_1'],
    effect: { type: 'backpack_slots', slots: 32 },
  },
  {
    id: 'pack_3',
    name: 'Mythic Tote',
    description: 'Absurd harvest capacity upgrade.',
    category: 'backpack',
    cost: 220,
    requires: ['pack_2'],
    effect: { type: 'backpack_slots', slots: 56 },
  },
  {
    id: 'pack_4',
    name: 'Pocket Dimension',
    description: 'You bought a wormhole at a farmers market.',
    category: 'backpack',
    cost: 700,
    requires: ['pack_3'],
    effect: { type: 'backpack_slots', slots: 96 },
  },

  {
    id: 'land_1',
    name: 'Extra Plot',
    description: 'Expand the farm grid by +1 in each direction.',
    category: 'land',
    cost: 35,
    requires: [],
    effect: { type: 'grid_expand', addRowsCols: 1 },
  },
  {
    id: 'land_2',
    name: 'Meadow Bump',
    description: 'Another cozy expansion wave.',
    category: 'land',
    cost: 120,
    requires: ['land_1'],
    effect: { type: 'grid_expand', addRowsCols: 1 },
  },
  {
    id: 'land_3',
    name: 'Horizon Patch',
    description: 'Your farm is basically a theme park now.',
    category: 'land',
    cost: 360,
    requires: ['land_2'],
    effect: { type: 'grid_expand', addRowsCols: 1 },
  },

  {
    id: 'crop_tier_1',
    name: 'Berry Studies',
    description: 'Unlock strawberry seeds in the shop.',
    category: 'crops',
    cost: 18,
    requires: [],
    effect: { type: 'unlock_crop_tier', tier: 1 },
  },
  {
    id: 'crop_tier_2',
    name: 'Salsa Branch',
    description: 'Tomatoes join the seed catalog.',
    category: 'crops',
    cost: 55,
    requires: ['crop_tier_1'],
    effect: { type: 'unlock_crop_tier', tier: 2 },
  },
  {
    id: 'crop_tier_3',
    name: 'Autumn Vibes',
    description: 'Pumpkins are legal tender (almost).',
    category: 'crops',
    cost: 130,
    requires: ['crop_tier_2'],
    effect: { type: 'unlock_crop_tier', tier: 3 },
  },
  {
    id: 'crop_tier_4',
    name: 'Blue Period',
    description: 'Blueberries and main-character energy.',
    category: 'crops',
    cost: 300,
    requires: ['crop_tier_3'],
    effect: { type: 'unlock_crop_tier', tier: 4 },
  },
  {
    id: 'crop_tier_5',
    name: 'Golden Orchard',
    description: 'Golden apple seeds — rare, shiny, smug.',
    category: 'crops',
    cost: 650,
    requires: ['crop_tier_4'],
    effect: { type: 'unlock_crop_tier', tier: 5 },
  },

  {
    id: 'decor_pinwheel',
    name: 'Toy Pinwheel',
    description: 'Spinny friend for the fence line.',
    category: 'decor',
    cost: 15,
    requires: [],
    effect: { type: 'decor', decorId: 'pinwheel' },
  },
  {
    id: 'decor_scarecrow',
    name: 'Soft Scarecrow',
    description: 'Scares… absolutely nothing. Very cute though.',
    category: 'decor',
    cost: 40,
    requires: ['decor_pinwheel'],
    effect: { type: 'decor', decorId: 'scarecrow' },
  },
  {
    id: 'decor_cloud',
    name: 'Happy Cloud',
    description: 'A little cloud that follows your farm mood.',
    category: 'decor',
    cost: 90,
    requires: ['decor_scarecrow'],
    effect: { type: 'decor', decorId: 'cloud' },
  },
]

export function getNode(id: string): UpgradeNode | undefined {
  return UPGRADE_NODES.find((n) => n.id === id)
}
