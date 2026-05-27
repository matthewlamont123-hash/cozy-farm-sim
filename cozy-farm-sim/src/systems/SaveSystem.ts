import type { CropId } from '../data/crops'
import type { GameSaveV1, SerialTile, ToolMode } from '../game/types'
import type { Farm } from './Farm'
import type { Inventory } from './Inventory'

const KEY = 'cozy-farm-sim-save-v1'

export function saveGame(state: {
  coins: number
  farm: Farm
  inventory: Inventory
  upgrades: Set<string>
  decors: Set<string>
  selectedCrop: CropId
  tool: ToolMode
}): void {
  const payload: GameSaveV1 = {
    v: 1,
    coins: state.coins,
    gridW: state.farm.w,
    gridH: state.farm.h,
    tiles: state.farm.serializeTiles(),
    seeds: Object.fromEntries(state.inventory.seeds) as Partial<Record<CropId, number>>,
    harvest: Object.fromEntries(
      state.inventory.harvest,
    ) as Partial<Record<CropId, number>>,
    upgrades: [...state.upgrades],
    decors: [...state.decors],
    selectedCrop: state.selectedCrop,
    tool: state.tool,
  }
  try {
    localStorage.setItem(KEY, JSON.stringify(payload))
  } catch {
    /* quota / private mode */
  }
}

export function loadGame(): GameSaveV1 | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const data = JSON.parse(raw) as GameSaveV1
    if (data.v !== 1) return null
    return data
  } catch {
    return null
  }
}

export function clearSave(): void {
  localStorage.removeItem(KEY)
}

export function applyLoadedFarm(farm: Farm, save: GameSaveV1): void {
  farm.resize(save.gridW, save.gridH)
  farm.loadTiles(save.tiles as SerialTile[][])
}

export function createDefaultTiles(w: number, h: number): SerialTile[][] {
  const tiles: SerialTile[][] = []
  for (let y = 0; y < h; y++) {
    const row: SerialTile[] = []
    for (let x = 0; x < w; x++) row.push({ k: 'g' })
    tiles.push(row)
  }
  return tiles
}
