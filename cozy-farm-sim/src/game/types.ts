import type { CropId } from '../data/crops'

export type ToolMode = 'hoe' | 'water' | 'plant' | 'harvest'

export interface TileState {
  kind: 'grass' | 'soil' | 'crop'
  cropId?: CropId
  /** 0..1 growth progress */
  growth: number
  /** Boosts growth speed until harvest */
  watered: boolean
  /** Tile squash bounce after harvest 0..1 */
  bounce: number
  /** Brief upward pop on harvest 0..1 */
  pop: number
}

export interface SerialTile {
  k: 'g' | 's' | 'c'
  c?: CropId
  g?: number
  w?: boolean
}

export interface GameSaveV1 {
  v: 1
  coins: number
  gridW: number
  gridH: number
  tiles: SerialTile[][]
  seeds: Partial<Record<CropId, number>>
  harvest: Partial<Record<CropId, number>>
  upgrades: string[]
  decors: string[]
  selectedCrop: CropId
  tool: ToolMode
}
