import type { CropId } from '../data/crops'

export class Inventory {
  seeds: Map<CropId, number> = new Map()
  /** Harvested crops waiting to be sold */
  harvest: Map<CropId, number> = new Map()
  capacity = 16

  get usedSlots(): number {
    let n = 0
    for (const v of this.harvest.values()) n += v
    return n
  }

  get freeSlots(): number {
    return Math.max(0, this.capacity - this.usedSlots)
  }

  addSeeds(cropId: CropId, amount: number): void {
    this.seeds.set(cropId, (this.seeds.get(cropId) ?? 0) + amount)
  }

  tryConsumeSeed(cropId: CropId): boolean {
    const n = this.seeds.get(cropId) ?? 0
    if (n <= 0) return false
    this.seeds.set(cropId, n - 1)
    return true
  }

  /** Returns how many units actually stored (may be partial if backpack full). */
  addHarvest(cropId: CropId, amount: number): number {
    const free = this.freeSlots
    const take = Math.min(free, amount)
    if (take <= 0) return 0
    this.harvest.set(cropId, (this.harvest.get(cropId) ?? 0) + take)
    return take
  }

  sellAll(coinsFor: (id: CropId, qty: number) => number): number {
    let earned = 0
    for (const [id, qty] of this.harvest.entries()) {
      if (qty <= 0) continue
      earned += coinsFor(id, qty)
    }
    this.harvest.clear()
    return earned
  }

  sellCrop(cropId: CropId, qty: number, unitPrice: number): number {
    const have = this.harvest.get(cropId) ?? 0
    const take = Math.min(have, qty)
    if (take <= 0) return 0
    this.harvest.set(cropId, have - take)
    if (this.harvest.get(cropId) === 0) this.harvest.delete(cropId)
    return take * unitPrice
  }

  toJSON(): { seeds: Record<string, number>; harvest: Record<string, number>; capacity: number } {
    return {
      seeds: Object.fromEntries(this.seeds),
      harvest: Object.fromEntries(this.harvest),
      capacity: this.capacity,
    }
  }

  static fromJSON(data: {
    seeds?: Record<string, number>
    harvest?: Record<string, number>
    capacity?: number
  }): Inventory {
    const inv = new Inventory()
    inv.capacity = data.capacity ?? 16
    if (data.seeds) {
      for (const [k, v] of Object.entries(data.seeds)) {
        inv.seeds.set(k as CropId, v)
      }
    }
    if (data.harvest) {
      for (const [k, v] of Object.entries(data.harvest)) {
        inv.harvest.set(k as CropId, v)
      }
    }
    return inv
  }
}
