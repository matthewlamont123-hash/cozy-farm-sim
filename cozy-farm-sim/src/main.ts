import './style.css'
import { CROP_LIST, CROPS, cropUnlocked, type CropId } from './data/crops'
import type { UpgradeCategory } from './data/upgrades'
import { UPGRADE_NODES } from './data/upgrades'
import type { PanelId } from './game/Game'
import { GameLoop } from './game/Game'
import { Sfx } from './game/Audio'
import type { ToolMode } from './game/types'
import { clearSave } from './systems/SaveSystem'

const CATEGORY_LABEL: Record<UpgradeCategory, string> = {
  water: 'Watering mastery',
  tractor: 'Tractor antics',
  backpack: 'Hefty packs',
  land: 'More dirt to love',
  crops: 'Cuter seedlings',
  decor: 'Playground props',
}

const canvas = document.getElementById('game') as HTMLCanvasElement
const coinsEl = document.getElementById('coins')!
const coinSticker = document.querySelector('.coin-sticker')!
const capacityEl = document.getElementById('capacity')!
const capacityPill = document.querySelector('.pill.sack')!
const toastEl = document.getElementById('toast')!
const cropSelect = document.getElementById('crop-select') as HTMLSelectElement
const backdrop = document.getElementById('backdrop')!

const panels = {
  shop: document.getElementById('panel-shop')!,
  upgrades: document.getElementById('panel-upgrades')!,
  inventory: document.getElementById('panel-inventory')!,
}

function showToast(text: string): void {
  toastEl.textContent = text
  toastEl.classList.add('visible')
  window.clearTimeout((showToast as unknown as { t?: number }).t)
  ;(showToast as unknown as { t: number }).t = window.setTimeout(() => {
    toastEl.classList.remove('visible')
  }, 2400)
}

function bumpCoins(): void {
  coinSticker.classList.add('bump')
  window.setTimeout(() => coinSticker.classList.remove('bump'), 220)
}

function bumpCapacity(): void {
  capacityPill.classList.add('bump')
  window.setTimeout(() => capacityPill.classList.remove('bump'), 220)
}

function populateCropSelect(loop: GameLoop): void {
  cropSelect.innerHTML = ''
  for (const c of CROP_LIST) {
    const opt = document.createElement('option')
    opt.value = c.id
    opt.textContent = `${c.emoji} ${c.name}`
    if (!cropUnlocked(c, loop.upgrades.owned)) {
      opt.disabled = true
      opt.textContent += ' (upgrade)'
    }
    cropSelect.appendChild(opt)
  }
  cropSelect.value = loop.selectedCrop
}

function buildShop(loop: GameLoop): void {
  const root = document.getElementById('shop-rows')!
  root.innerHTML = ''
  for (const c of CROP_LIST) {
    const locked = !cropUnlocked(c, loop.upgrades.owned)
    const card = document.createElement('article')
    card.className = `catalog-card rarity-${c.rarity}` + (locked ? ' locked' : '')
    card.innerHTML = `
      <div class="catalog-art">${c.emoji}</div>
      <div>
        <strong>${c.name}</strong>
        <div class="muted small">${c.sellPrice}¢ each · ${c.baseGrowSeconds}s</div>
      </div>
      <div class="row-actions">
        <span class="tag">${c.seedBuyPrice}¢</span>
        <button type="button" data-seed="${c.id}">×1</button>
        <button type="button" data-seed-bundle="${c.id}">×10</button>
      </div>`
    if (locked) {
      card.querySelectorAll<HTMLButtonElement>('button').forEach((b) => {
        b.disabled = true
      })
    }
    root.appendChild(card)
  }
  root.querySelectorAll<HTMLButtonElement>('[data-seed]').forEach((btn) => {
    btn.addEventListener('click', () => loop.buySeed(btn.dataset.seed as CropId))
  })
  root.querySelectorAll<HTMLButtonElement>('[data-seed-bundle]').forEach((btn) => {
    btn.addEventListener('click', () => loop.buySeedBundle(btn.dataset.seedBundle as CropId))
  })
}

function buildUpgrades(loop: GameLoop): void {
  const root = document.getElementById('upgrade-columns')!
  root.innerHTML = ''
  const categories = Array.from(new Set(UPGRADE_NODES.map((n) => n.category)))
  for (const cat of categories) {
    const col = document.createElement('div')
    col.className = 'upgrade-col'
    const h = document.createElement('h3')
    h.textContent = CATEGORY_LABEL[cat]
    col.appendChild(h)
    const list = document.createElement('div')
    list.className = 'node-list'
    for (const node of UPGRADE_NODES.filter((n) => n.category === cat)) {
      const row = document.createElement('div')
      const owned = loop.upgrades.isOwned(node.id)
      const can = loop.upgrades.canUnlock(node)
      const afford = loop.upgrades.affordable(node, loop.coins.value)
      row.className =
        'node' + (owned ? ' owned' : '') + (!can || (!afford && !owned) ? ' dim' : '')
      row.innerHTML = `
        <div>
          <strong>${node.name}</strong>
          <p class="muted small">${node.description}</p>
        </div>
        <div class="node-foot">
          <span class="tag">${node.cost === 0 ? 'free' : `${node.cost}¢`}</span>
          <button type="button" data-upgrade="${node.id}" ${owned || !can || !afford ? 'disabled' : ''}>
            ${owned ? 'Owned' : 'Unlock'}
          </button>
        </div>`
      list.appendChild(row)
    }
    col.appendChild(list)
    root.appendChild(col)
  }
  root.querySelectorAll<HTMLButtonElement>('[data-upgrade]').forEach((btn) => {
    btn.addEventListener('click', () => loop.tryBuyUpgrade(btn.dataset.upgrade!))
  })
}

function buildInventory(loop: GameLoop): void {
  const root = document.getElementById('inv-rows')!
  root.innerHTML = ''
  if (loop.inventory.harvest.size === 0) {
    root.innerHTML = `<div class="muted">Nothing harvested yet.</div>`
    return
  }
  for (const [id, qty] of loop.inventory.harvest.entries()) {
    const def = CROPS[id]
    const row = document.createElement('div')
    row.className = 'row'
    row.innerHTML = `
      <div><strong>${def.emoji} ${def.name}</strong></div>
      <div class="tag">×${qty}</div>`
    root.appendChild(row)
  }
}

function setPanelVisible(loop: GameLoop, id: PanelId): void {
  Object.values(panels).forEach((p) => {
    p.classList.add('hidden')
    p.setAttribute('aria-hidden', 'true')
    p.setAttribute('inert', '')
  })

  const showBackdrop = id === 'shop' || id === 'inventory'
  backdrop.classList.toggle('hidden', !showBackdrop)
  backdrop.setAttribute('aria-hidden', showBackdrop ? 'false' : 'true')
  if (showBackdrop) backdrop.removeAttribute('inert')
  else backdrop.setAttribute('inert', '')

  if (id === 'shop') {
    panels.shop.classList.remove('hidden')
    panels.shop.setAttribute('aria-hidden', 'false')
    panels.shop.removeAttribute('inert')
  } else if (id === 'upgrades') {
    panels.upgrades.classList.remove('hidden')
    panels.upgrades.setAttribute('aria-hidden', 'false')
    panels.upgrades.removeAttribute('inert')
  } else if (id === 'inventory') {
    panels.inventory.classList.remove('hidden')
    panels.inventory.setAttribute('aria-hidden', 'false')
    panels.inventory.removeAttribute('inert')
  }

  document.body.classList.toggle('panel-open', id !== 'none')
  const plantBar = document.getElementById('plant-bar')!
  plantBar.style.display = id === 'none' && loop.tool === 'plant' ? 'flex' : 'none'
}

const game = new GameLoop(canvas, {
  onToast: showToast,
  onCoins: (n) => {
    coinsEl.textContent = String(Math.floor(n))
    bumpCoins()
  },
  onBackpack: (() => {
    let lastUsed = -1
    return (u: number, c: number) => {
      capacityEl.textContent = `${u} / ${c}`
      if (u !== lastUsed) {
        bumpCapacity()
        lastUsed = u
      }
    }
  })(),
  onPanelState: (p) => setPanelVisible(game, p),
  onToolMode: (t) => {
    document.querySelectorAll<HTMLButtonElement>('[data-tool]').forEach((b) => {
      b.classList.toggle('active', b.dataset.tool === t)
    })
    canvas.dataset.tool = t
    const plantBar = document.getElementById('plant-bar')!
    plantBar.style.display = game.panel === 'none' && t === 'plant' ? 'flex' : 'none'
  },
  onSelectedCrop: (c) => {
    cropSelect.value = c
  },
  onShopRefresh: () => buildShop(game),
  onUpgradesRefresh: () => {
    buildUpgrades(game)
    populateCropSelect(game)
    buildShop(game)
  },
  onInventoryRefresh: () => buildInventory(game),
})

document.querySelectorAll<HTMLButtonElement>('[data-tool]').forEach((btn) => {
  btn.addEventListener('click', () => {
    Sfx.ui()
    game.setTool(btn.dataset.tool as ToolMode)
  })
})

document.getElementById('btn-shop')!.addEventListener('click', () => {
  Sfx.ui()
  game.openPanel(game.panel === 'shop' ? 'none' : 'shop')
})
document.getElementById('btn-upgrades')!.addEventListener('click', () => {
  Sfx.ui()
  game.openPanel(game.panel === 'upgrades' ? 'none' : 'upgrades')
})
document.getElementById('btn-inventory')!.addEventListener('click', () => {
  Sfx.ui()
  game.openPanel(game.panel === 'inventory' ? 'none' : 'inventory')
})

backdrop.addEventListener('click', () => game.openPanel('none'))

document.querySelectorAll<HTMLButtonElement>('[data-close]').forEach((btn) =>
  btn.addEventListener('click', () => game.openPanel('none')),
)

cropSelect.addEventListener('change', () => {
  game.setCrop(cropSelect.value as CropId)
})

document.getElementById('btn-sell')!.addEventListener('click', (e) => {
  e.stopPropagation()
  Sfx.ui()
  game.sellHarvest()
})

capacityPill.addEventListener('click', () => {
  Sfx.ui()
  game.openPanel(game.panel === 'inventory' ? 'none' : 'inventory')
})

canvas.addEventListener('pointerdown', (e) => {
  canvas.focus()
  e.preventDefault()
  game.pointerDown(e.clientX, e.clientY, e.pointerId)
})

canvas.addEventListener('pointermove', (e) => {
  game.pointerMove(e.clientX, e.clientY)
})

canvas.addEventListener('pointerup', () => game.pointerUp())
canvas.addEventListener('pointercancel', () => game.pointerUp())
canvas.addEventListener('pointerleave', () => {
  game.hoverHighlight = null
  if (game.tool !== 'harvest') game.pointerUp()
})

canvas.addEventListener('keydown', (e) => {
  const keys: Record<string, ToolMode> = {
    '1': 'hoe',
    '2': 'plant',
    '3': 'water',
    '4': 'harvest',
  }
  if (keys[e.key]) game.setTool(keys[e.key])
})

document.getElementById('btn-reset')!.addEventListener('click', () => {
  if (confirm('Reset your saved farm forever on this browser?')) {
    clearSave()
    location.reload()
  }
})

const ro = new ResizeObserver(() => game.resize())
ro.observe(canvas)

populateCropSelect(game)
buildShop(game)
buildUpgrades(game)
buildInventory(game)
setPanelVisible(game, 'none')
canvas.dataset.tool = game.tool

let last = performance.now()
function frame(now: number): void {
  const dt = Math.min(0.05, (now - last) / 1000)
  last = now
  game.tick(dt)
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
