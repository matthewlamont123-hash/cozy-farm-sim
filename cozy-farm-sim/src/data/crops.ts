export type CropId =
  | 'carrot'
  | 'corn'
  | 'strawberry'
  | 'tomato'
  | 'pumpkin'
  | 'blueberry'
  | 'goldenApple'

export type CropRarity = 'common' | 'uncommon' | 'rare' | 'gold' | 'rainbow'

export interface CropDefinition {
  id: CropId
  name: string
  emoji: string
  rarity: CropRarity
  /** Base seconds until fully grown (before watering-can multiplier). */
  baseGrowSeconds: number
  seedBuyPrice: number
  sellPrice: number
  /** Upgrade node id required to buy seeds — undefined = unlocked from start. */
  unlockUpgradeId?: string
  stalk: string
  accent: string
  top: string
}

export const RARITY_LABEL: Record<CropRarity, string> = {
  common: 'Common',
  uncommon: 'Uncommon',
  rare: 'Rare',
  gold: 'Gold',
  rainbow: 'Rainbow',
}

export const CROPS: Record<CropId, CropDefinition> = {
  carrot: {
    id: 'carrot',
    name: 'Carrot',
    emoji: '🥕',
    rarity: 'common',
    baseGrowSeconds: 10,
    seedBuyPrice: 2,
    sellPrice: 8,
    stalk: '#79c069',
    accent: '#e8a04f',
    top: '#ff9f43',
  },
  corn: {
    id: 'corn',
    name: 'Corn',
    emoji: '🌽',
    rarity: 'common',
    baseGrowSeconds: 14,
    seedBuyPrice: 4,
    sellPrice: 16,
    stalk: '#6ba84f',
    accent: '#f4d35e',
    top: '#ffe066',
  },
  strawberry: {
    id: 'strawberry',
    name: 'Strawberry',
    emoji: '🍓',
    rarity: 'uncommon',
    baseGrowSeconds: 20,
    seedBuyPrice: 8,
    sellPrice: 28,
    unlockUpgradeId: 'crop_tier_1',
    stalk: '#5d9c4b',
    accent: '#e84b6a',
    top: '#ff6b81',
  },
  tomato: {
    id: 'tomato',
    name: 'Tomato',
    emoji: '🍅',
    rarity: 'uncommon',
    baseGrowSeconds: 28,
    seedBuyPrice: 14,
    sellPrice: 42,
    unlockUpgradeId: 'crop_tier_2',
    stalk: '#4f8f46',
    accent: '#d64545',
    top: '#ff6b5b',
  },
  pumpkin: {
    id: 'pumpkin',
    name: 'Pumpkin',
    emoji: '🎃',
    rarity: 'rare',
    baseGrowSeconds: 38,
    seedBuyPrice: 22,
    sellPrice: 68,
    unlockUpgradeId: 'crop_tier_3',
    stalk: '#6d8b3d',
    accent: '#e67e22',
    top: '#f39c12',
  },
  blueberry: {
    id: 'blueberry',
    name: 'Blueberry',
    emoji: '🫐',
    rarity: 'gold',
    baseGrowSeconds: 50,
    seedBuyPrice: 32,
    sellPrice: 95,
    unlockUpgradeId: 'crop_tier_4',
    stalk: '#4a7c59',
    accent: '#4b6cb7',
    top: '#6c8ae4',
  },
  goldenApple: {
    id: 'goldenApple',
    name: 'Golden Apple',
    emoji: '🍎',
    rarity: 'rainbow',
    baseGrowSeconds: 70,
    seedBuyPrice: 80,
    sellPrice: 260,
    unlockUpgradeId: 'crop_tier_5',
    stalk: '#8b7355',
    accent: '#f4c430',
    top: '#ffd54f',
  },
}

export const CROP_LIST = Object.values(CROPS)

export function cropUnlocked(def: CropDefinition, ownedUpgrades: Set<string>): boolean {
  if (!def.unlockUpgradeId) return true
  return ownedUpgrades.has(def.unlockUpgradeId)
}

/** 0..3 visible growth stage */
export function cropStage(growth: number): number {
  if (growth >= 0.85) return 3
  if (growth >= 0.5) return 2
  if (growth >= 0.22) return 1
  return 0
}

export function secondsRemaining(
  growth: number,
  baseGrowSeconds: number,
  growthSpeedMult: number,
  watered: boolean,
): number {
  const left = 1 - growth
  if (left <= 0) return 0
  const waterBoost = watered ? 1.35 : 1
  const rate = (growthSpeedMult * waterBoost) / Math.max(0.5, baseGrowSeconds)
  return Math.ceil(left / rate)
}
