import { CROPS, type CropId } from '../data/crops'
import type { SerialTile, TileState } from '../game/types'

function emptyTile(): TileState {
  return { kind: 'grass', growth: 0, watered: false, bounce: 0, pop: 0 }
}

export class Farm {
  w: number
  h: number
  tiles: TileState[][]

  constructor(w: number, h: number) {
    this.w = w
    this.h = h
    this.tiles = []
    for (let y = 0; y < h; y++) {
      const row: TileState[] = []
      for (let x = 0; x < w; x++) row.push(emptyTile())
      this.tiles.push(row)
    }
  }

  resize(newW: number, newH: number): void {
    const next: TileState[][] = []
    for (let y = 0; y < newH; y++) {
      const row: TileState[] = []
      for (let x = 0; x < newW; x++) {
        row.push(y < this.h && x < this.w ? this.tiles[y][x] : emptyTile())
      }
      next.push(row)
    }
    this.w = newW
    this.h = newH
    this.tiles = next
  }

  inBounds(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.w && y < this.h
  }

  get(x: number, y: number): TileState | undefined {
    return this.tiles[y]?.[x]
  }

  hoe(x: number, y: number): boolean {
    const t = this.get(x, y)
    if (!t || t.kind !== 'grass') return false
    t.kind = 'soil'
    t.cropId = undefined
    t.growth = 0
    t.watered = false
    return true
  }

  plant(x: number, y: number, cropId: CropId): boolean {
    const t = this.get(x, y)
    if (!t || t.kind !== 'soil') return false
    t.kind = 'crop'
    t.cropId = cropId
    t.growth = 0
    t.watered = false
    return true
  }

  water(x: number, y: number): boolean {
    const t = this.get(x, y)
    if (!t || t.kind !== 'crop') return false
    t.watered = true
    return true
  }

  isMature(t: TileState): boolean {
    return t.kind === 'crop' && t.cropId !== undefined && t.growth >= 1
  }

  /** Mature crops within harvest radius (does not mutate tiles). */
  collectMatureInRadius(
    x: number,
    y: number,
    radius: number,
  ): { gx: number; gy: number; cropId: CropId }[] {
    const found: { gx: number; gy: number; cropId: CropId }[] = []
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const gx = x + dx
        const gy = y + dy
        if (!this.inBounds(gx, gy)) continue
        const t = this.tiles[gy][gx]
        if (!this.isMature(t) || !t.cropId) continue
        found.push({ gx, gy, cropId: t.cropId })
      }
    }
    return found
  }

  /** Remove a mature crop from one tile; returns its id or null. */
  pickCrop(gx: number, gy: number): CropId | null {
    if (!this.inBounds(gx, gy)) return null
    const t = this.tiles[gy][gx]
    if (!this.isMature(t) || !t.cropId) return null
    const id = t.cropId
    t.kind = 'soil'
    t.cropId = undefined
    t.growth = 0
    t.watered = false
    t.bounce = 1
    t.pop = 1
    return id
  }

  /**
   * @param growthSpeedMult from watering-can upgrades (>1 = faster)
   * @param dtSeconds delta time
   */
  tickGrowth(dtSeconds: number, growthSpeedMult: number): void {
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const t = this.tiles[y][x]
        if (t.kind !== 'crop' || !t.cropId || t.growth >= 1) {
          if (t.bounce > 0) t.bounce = Math.max(0, t.bounce - dtSeconds * 2.2)
          if (t.pop > 0) t.pop = Math.max(0, t.pop - dtSeconds * 2.8)
          continue
        }
        const def = CROPS[t.cropId]
        const waterBoost = t.watered ? 1.35 : 1
        const inc =
          (dtSeconds * growthSpeedMult * waterBoost) /
          Math.max(0.5, def.baseGrowSeconds)
        t.growth = Math.min(1, t.growth + inc)
        if (t.bounce > 0) t.bounce = Math.max(0, t.bounce - dtSeconds * 2.2)
        if (t.pop > 0) t.pop = Math.max(0, t.pop - dtSeconds * 2.8)
      }
    }
  }

  serializeTiles(): SerialTile[][] {
    return this.tiles.map((row) =>
      row.map((t) => {
        if (t.kind === 'grass') return { k: 'g' }
        if (t.kind === 'soil') return { k: 's' }
        return {
          k: 'c',
          c: t.cropId,
          g: Math.round(t.growth * 1000) / 1000,
          w: t.watered || undefined,
        }
      }),
    )
  }

  loadTiles(data: SerialTile[][]): void {
    for (let y = 0; y < this.h && y < data.length; y++) {
      const row = data[y]
      for (let x = 0; x < this.w && x < row.length; x++) {
        const s = row[x]
        const t = emptyTile()
        if (s.k === 'g') t.kind = 'grass'
        else if (s.k === 's') t.kind = 'soil'
        else {
          t.kind = 'crop'
          t.cropId = s.c as CropId
          t.growth = s.g ?? 0
          t.watered = !!s.w
        }
        this.tiles[y][x] = t
      }
    }
  }
}
