import { CROPS, type CropId } from '../data/crops'
import { getNode } from '../data/upgrades'
import { Sfx } from './Audio'
import { ParticleSystem } from './Particles'
import {
  type DecoDraw,
  type RenderFrame,
  drawSceneLayers,
  farmScreenOffset,
  pointHitsScenery,
  renderFarm,
  screenToGrid,
  tilePixelPos,
} from './Renderer'
import type { ToolMode } from './types'
import { Farm } from '../systems/Farm'
import { Inventory } from '../systems/Inventory'
import { Shop } from '../systems/Shop'
import { UpgradesSystem } from '../systems/UpgradesSystem'
import { applyLoadedFarm, loadGame, saveGame } from '../systems/SaveSystem'

const DEFAULT_UPGRADES = ['water_1', 'pack_1'] as const

export type PanelId = 'none' | 'shop' | 'upgrades' | 'inventory'

export interface GameUICallbacks {
  onToast: (msg: string) => void
  onCoins: (n: number) => void
  onBackpack: (used: number, cap: number) => void
  onPanelState: (panel: PanelId) => void
  onToolMode: (t: ToolMode) => void
  onSelectedCrop: (c: CropId) => void
  onShopRefresh: () => void
  onUpgradesRefresh: () => void
  onInventoryRefresh: () => void
}

function goldenWindfallChance(cropId: CropId): number {
  if (cropId === 'pumpkin' || cropId === 'blueberry') return 0.035
  if (cropId === 'tomato') return 0.018
  return 0
}

export class GameLoop {
  farm: Farm
  inventory: Inventory
  coins = { value: 120 }
  shop: Shop
  upgrades: UpgradesSystem
  particles = new ParticleSystem()
  tool: ToolMode = 'hoe'
  selectedCrop: CropId = 'carrot'
  panel: PanelId = 'none'
  time = 0
  tractorPulse = 0
  canvas: HTMLCanvasElement
  ctx: CanvasRenderingContext2D
  ui: GameUICallbacks

  private accumulator = 0
  private saveTimer = 0
  private dragging = false
  private dragVisited = new Set<string>()
  private dragHighlight: { gx: number; gy: number } | null = null
  hoverHighlight: { gx: number; gy: number } | null = null
  clickHighlight: { gx: number; gy: number; t: number } | null = null
  private activePointerId: number | null = null
  private shake = 0

  constructor(canvas: HTMLCanvasElement, ui: GameUICallbacks) {
    this.canvas = canvas
    const c = canvas.getContext('2d')
    if (!c) throw new Error('2d context')
    this.ctx = c
    this.ui = ui
    this.farm = new Farm(5, 5)
    this.inventory = new Inventory()
    this.upgrades = new UpgradesSystem(this.inventory, this.farm)
    this.shop = new Shop(this.coins, this.inventory, this.upgrades.owned)

    const loaded = loadGame()
    if (loaded) {
      this.coins.value = loaded.coins
      applyLoadedFarm(this.farm, loaded)
      this.inventory = Inventory.fromJSON({
        seeds: loaded.seeds as Record<CropId, number> | undefined,
        harvest: loaded.harvest as Record<CropId, number> | undefined,
        capacity: 16,
      })
      this.upgrades = new UpgradesSystem(this.inventory, this.farm)
      loaded.upgrades.forEach((id) => this.upgrades.owned.add(id))
      this.upgrades.hydrateFromOwned()
      this.shop = new Shop(this.coins, this.inventory, this.upgrades.owned)
      this.selectedCrop = loaded.selectedCrop
      this.tool = loaded.tool
    } else {
      DEFAULT_UPGRADES.forEach((id) => this.upgrades.owned.add(id))
      this.upgrades.hydrateFromOwned()
      this.inventory.addSeeds('carrot', 8)
      this.inventory.addSeeds('corn', 5)
    }

    this.refreshShopBinding()
    if (!loaded) saveGame(this.snapshot())
    this.pushHud()
    this.resize()
  }

  private refreshShopBinding(): void {
    this.shop = new Shop(this.coins, this.inventory, this.upgrades.owned)
  }

  snapshot() {
    return {
      coins: this.coins.value,
      farm: this.farm,
      inventory: this.inventory,
      upgrades: this.upgrades.owned,
      decors: this.upgrades.unlockedDecors,
      selectedCrop: this.selectedCrop,
      tool: this.tool,
    }
  }

  resize(): void {
    const rect = this.canvas.getBoundingClientRect()
    const dpr = Math.min(window.devicePixelRatio ?? 1, 2)
    this.canvas.width = Math.floor(rect.width * dpr)
    this.canvas.height = Math.floor(rect.height * dpr)
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }

  tileSizePx(): number {
    const rect = this.canvas.getBoundingClientRect()
    const w = rect.width
    const h = rect.height
    const m = Math.max(this.farm.w, this.farm.h)
    const byW = (w - 120) / m - 10
    const byH = (h - 180) / m - 10
    return Math.max(44, Math.min(68, Math.floor(Math.min(byW, byH))))
  }

  private canvasCoords(clientX: number, clientY: number): { sx: number; sy: number; vw: number; vh: number } {
    const rect = this.canvas.getBoundingClientRect()
    return {
      sx: clientX - rect.left,
      sy: clientY - rect.top,
      vw: rect.width,
      vh: rect.height,
    }
  }

  private cellCenter(gx: number, gy: number, vw: number, vh: number): { x: number; y: number } {
    const tileSize = this.tileSizePx()
    const { ox, oy } = farmScreenOffset(this.farm, tileSize, vw, vh)
    const { cx, cy } = tilePixelPos(ox, oy, gx, gy, tileSize)
    return { x: cx, y: cy - 8 }
  }

  private decoLayout(vw: number, vh: number, ox: number, oy: number): DecoDraw[] {
    const spots: DecoDraw[] = []
    const d = this.upgrades.unlockedDecors
    if (d.has('pinwheel')) {
      spots.push({ id: 'pinwheel', x: Math.max(24, ox - 54), y: oy + this.farm.h * 52, phase: 0.2 })
    }
    if (d.has('scarecrow')) {
      spots.push({ id: 'scarecrow', x: vw - 110, y: oy + 50, phase: 1 })
    }
    if (d.has('cloud')) {
      spots.push({ id: 'cloud', x: vw * 0.18, y: vh * 0.22, phase: 2.1 })
    }
    return spots
  }

  pointerDown(clientX: number, clientY: number, pointerId: number): void {
    const { sx, sy, vw, vh } = this.canvasCoords(clientX, clientY)
    if (pointHitsScenery(sx, sy, this.farm, this.tileSizePx(), vw, vh)) return

    const hit = screenToGrid(sx, sy, this.farm, this.tileSizePx(), vw, vh)
    if (!hit) return

    this.clickHighlight = { gx: hit.gx, gy: hit.gy, t: 1 }

    this.activePointerId = pointerId
    try {
      this.canvas.setPointerCapture(pointerId)
    } catch {
      /* ignore */
    }

    if (this.tool === 'harvest') {
      this.dragging = true
      this.dragVisited.clear()
    }
    this.applyAt(hit.gx, hit.gy, sx, sy, vw, vh, this.tool === 'harvest')
  }

  pointerMove(clientX: number, clientY: number): void {
    const { sx, sy, vw, vh } = this.canvasCoords(clientX, clientY)
    const hit = screenToGrid(sx, sy, this.farm, this.tileSizePx(), vw, vh)
    this.hoverHighlight = hit
    this.dragHighlight = hit

    if (!this.dragging || this.tool !== 'harvest') return
    if (!hit) return
    this.applyAt(hit.gx, hit.gy, sx, sy, vw, vh, true)
  }

  pointerUp(): void {
    this.dragging = false
    this.dragVisited.clear()
    this.dragHighlight = null
    if (this.activePointerId !== null) {
      try {
        this.canvas.releasePointerCapture(this.activePointerId)
      } catch {
        /* ignore */
      }
      this.activePointerId = null
    }
  }

  private applyAt(
    gx: number,
    gy: number,
    sx: number,
    sy: number,
    vw: number,
    vh: number,
    isDrag: boolean,
  ): void {
    if (isDrag) {
      const key = `${gx},${gy}`
      if (this.dragVisited.has(key)) return
      this.dragVisited.add(key)
    }

    if (this.tool === 'hoe') {
      if (this.farm.hoe(gx, gy)) this.tractorPulse = 0.15
      return
    }
    if (this.tool === 'water') {
      if (this.farm.water(gx, gy)) {
        this.particles.sparkles(sx, sy, 6)
        Sfx.water()
      }
      return
    }
    if (this.tool === 'plant') {
      if (!this.inventory.tryConsumeSeed(this.selectedCrop)) {
        this.ui.onToast('Need seeds')
        return
      }
      if (this.farm.plant(gx, gy, this.selectedCrop)) {
        this.particles.sparkles(sx, sy, 3)
        Sfx.plant()
        return
      }
      this.inventory.addSeeds(this.selectedCrop, 1)
      this.ui.onToast('Till soil first')
      return
    }
    if (this.tool === 'harvest') {
      this.harvestAt(gx, gy, vw, vh)
    }
  }

  private harvestAt(gx: number, gy: number, vw: number, vh: number): void {
    const radius = this.upgrades.tractorRadius
    const candidates = this.farm.collectMatureInRadius(gx, gy, radius)
    if (candidates.length === 0) return

    const free = this.inventory.freeSlots
    if (free <= 0) {
      this.ui.onToast('Satchel full')
      return
    }

    const toPick = candidates.slice(0, free)
    const overflow = candidates.length > free
    const harvested: CropId[] = []

    for (const { gx: cx, gy: cy } of toPick) {
      const id = this.farm.pickCrop(cx, cy)
      if (!id) continue
      harvested.push(id)
      const p = this.cellCenter(cx, cy, vw, vh)
      const def = CROPS[id]
      this.particles.harvestJuice(p.x, p.y, def.top, def.emoji)
    }

    if (harvested.length === 0) return

    Sfx.harvest()
    this.shake = Math.min(0.18, this.shake + 0.06)

    let bonusCoins = 0
    for (const id of harvested) {
      this.inventory.addHarvest(id, 1)
      const rollGolden =
        this.upgrades.owned.has('crop_tier_5') &&
        Math.random() < goldenWindfallChance(id)
      if (rollGolden) bonusCoins += Math.floor(CROPS[id].sellPrice * 0.45)
    }

    if (bonusCoins > 0) {
      this.coins.value += bonusCoins
      this.ui.onToast(`Lucky gust! +${bonusCoins} coins`)
      const p = this.cellCenter(gx, gy, vw, vh)
      this.particles.floatText(p.x, p.y - 40, `+${bonusCoins}`)
    }

    if (overflow) this.ui.onToast('Satchel full')
    this.tractorPulse = 0.9
    this.pushHud(true)
  }

  setTool(t: ToolMode): void {
    this.tool = t
    this.ui.onToolMode(t)
  }

  setCrop(c: CropId): void {
    this.selectedCrop = c
    this.ui.onSelectedCrop(c)
  }

  openPanel(p: PanelId): void {
    this.panel = p
    this.ui.onPanelState(p)
    if (p === 'shop') this.ui.onShopRefresh()
    if (p === 'upgrades') this.ui.onUpgradesRefresh()
    if (p === 'inventory') this.ui.onInventoryRefresh()
  }

  buySeed(id: CropId): void {
    this.refreshShopBinding()
    if (this.shop.buySeed(id)) {
      this.ui.onToast(`Snagged ${CROPS[id].name} seeds`)
      this.pushHud()
      this.ui.onShopRefresh()
      saveGame(this.snapshot())
      return
    }
    this.ui.onToast('Not enough coins or locked crop')
  }

  buySeedBundle(id: CropId): void {
    this.refreshShopBinding()
    const n = this.shop.buySeedBulk(id, 10)
    if (n > 0) {
      this.ui.onToast(`Bought ×${n} ${CROPS[id].name}`)
      this.pushHud()
      this.ui.onShopRefresh()
      saveGame(this.snapshot())
      return
    }
    this.ui.onToast('Cannot buy bundle right now')
  }

  tryBuyUpgrade(nodeId: string): void {
    const node = getNode(nodeId)
    if (!node) return
    this.refreshShopBinding()
    const ok = this.upgrades.tryPurchase(node, this.coins)
    if (ok) {
      this.upgrades.applyPendingLandExpansion()
      this.refreshShopBinding()
      this.ui.onToast(`${node.name} unlocked`)
      if (node.category === 'tractor') {
        this.tractorPulse = 1.2
        Sfx.unlock()
      }
      this.pushHud()
      this.ui.onUpgradesRefresh()
      saveGame(this.snapshot())
      return
    }
    this.ui.onToast('Requirements or coins blocking upgrade')
  }

  sellHarvest(): void {
    const sum = this.inventory.sellAll((id, qty) => CROPS[id].sellPrice * qty)
    if (sum <= 0) {
      this.ui.onToast('Satchel is empty')
      return
    }
    this.coins.value += sum
    const rect = this.canvas.getBoundingClientRect()
    this.particles.burstCoins(
      rect.width / 2,
      rect.height / 3,
      Math.min(20, 5 + Math.floor(sum / 10)),
    )
    Sfx.sell()
    this.ui.onToast(`+${sum} coins`)
    this.pushHud(true)
    saveGame(this.snapshot())
  }

  pushHud(refreshInventory = false): void {
    this.ui.onCoins(this.coins.value)
    this.ui.onBackpack(this.inventory.usedSlots, this.inventory.capacity)
    if (refreshInventory) this.ui.onInventoryRefresh()
  }

  tick(dt: number): void {
    this.time += dt
    this.accumulator += dt
    this.saveTimer += dt
    this.particles.update(dt)

    while (this.accumulator >= 1 / 30) {
      this.accumulator -= 1 / 30
      this.farm.tickGrowth(1 / 30, this.upgrades.growthSpeedMult)
    }

    if (this.tractorPulse > 0) this.tractorPulse = Math.max(0, this.tractorPulse - dt * 1.6)
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 1.4)
    if (this.clickHighlight && this.clickHighlight.t > 0) {
      this.clickHighlight.t = Math.max(0, this.clickHighlight.t - dt * 5)
      if (this.clickHighlight.t <= 0) this.clickHighlight = null
    }

    if (this.saveTimer >= 12) {
      this.saveTimer = 0
      saveGame(this.snapshot())
    }

    const rect = this.canvas.getBoundingClientRect()
    const vw = rect.width
    const vh = rect.height

    this.ctx.save()
    if (this.shake > 0) {
      const mag = this.shake * 5
      this.ctx.translate(
        (Math.random() - 0.5) * mag,
        (Math.random() - 0.5) * mag,
      )
    }

    drawSceneLayers(this.ctx, vw, vh, this.time)
    this.particles.tickAmbient(vw, vh, dt)

    const tileSize = this.tileSizePx()
    const { ox, oy } = farmScreenOffset(this.farm, tileSize, vw, vh)

    const frame: RenderFrame = {
      farm: this.farm,
      tileSize,
      decoSpots: this.decoLayout(vw, vh, ox, oy),
      tractorPulse: this.tractorPulse,
      tractorRadius: this.upgrades.tractorRadius,
      hasTractor: this.upgrades.tractorRadius > 0,
      growthSpeedMult: this.upgrades.growthSpeedMult,
      dragHighlight: this.dragHighlight,
      hoverHighlight: this.hoverHighlight,
      clickHighlight: this.clickHighlight,
    }
    renderFarm(this.ctx, frame, this.time, vw, vh)

    this.ctx.restore()

    this.ctx.save()
    this.particles.draw(this.ctx)
    this.ctx.restore()
  }
}
