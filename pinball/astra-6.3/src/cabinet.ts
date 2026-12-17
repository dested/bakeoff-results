import { Game, Field, simulate, HZ, idle, type GameEvent, type Phase, type Buttons } from './physics'
import { Renderer } from './render'
import { Driver } from './player'
import { AudioRack } from './audio'
import { background } from './scene'
import { load, save } from './config'
import type { Table } from './table'

export type Panel = 'pause' | 'settings' | 'restart' | 'guide' | 'editor' | 'over' | ''
type Callout = { title: string; points: number; until: number; priority: number }
export type Status = {
  score: number
  best: number
  ball: number
  total: number
  multiplier: number
  boost: number
  max: number
  phase: Phase
  charge: number
  charging: boolean
  callout: Callout | null
  multi: boolean
  tilt: boolean
  heat: number
  muted: boolean
  music: boolean
  panel: Panel
  buttons: Buttons
  auto: boolean
  table: string
}

const actions: Record<string, keyof Buttons> = {
  KeyA: 'left',
  KeyD: 'right',
  KeyZ: 'left',
  Slash: 'right',
  ShiftLeft: 'left',
  ShiftRight: 'right',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  Space: 'launch',
  ArrowDown: 'launch',
}
declare global {
  interface Window {
    __pinball: {
      newGame: (seed?: number | string) => void
      play: (seed: number | string, balls?: number) => ReturnType<typeof simulate>
    }
  }
}
function seedValue(seed: number | string) {
  if (typeof seed === 'number') return seed
  let hash = 2166136261
  for (let i = 0; i < seed.length; i++) hash = Math.imul(hash ^ seed.charCodeAt(i), 16777619)
  return hash
}
export const film = new URLSearchParams(location.search).get('film') === '1'
export class Cabinet {
  field: Field
  game: Game
  renderer: Renderer
  scene: ReturnType<typeof background>
  muted = !film && load('muted') === 'yes'
  music = film || load('music') !== 'no'
  rack?: AudioRack
  controls = new Map<string, keyof Buttons>()
  driver: Driver | null = film ? new Driver() : null
  best = 0
  panel: Panel = ''
  message: Callout | null = null
  time = 0
  last = 0
  carry = 0
  shake = 0
  cycle = 0
  prev = ''
  lastButtons = idle()
  constructor(
    public tables: Table[],
    public custom: Table | undefined,
    table: Table,
    public canvas: HTMLCanvasElement,
    bg: HTMLCanvasElement,
    public base: HTMLCanvasElement,
    public update: (u: Status) => void,
  ) {
    this.scene = background(bg)
    this.field = new Field(table)
    this.renderer = new Renderer(canvas, this.field, this.res(), base)
    this.best = +load('best:' + table.id, '0')
    this.game = new Game(this.field, film ? 10 : Date.now())
    this.game.events = this.event
    window.__pinball = {
      newGame: (seed = 1) => this.newGame(seedValue(seed)),
      play: (seed, balls = this.field.spec.balls) => simulate(this.field, seedValue(seed), balls),
    }
    if (film) this.audio()
    window.addEventListener('resize', this.resize)
    window.addEventListener('keydown', this.key)
    window.addEventListener('keyup', this.releaseKey)
    window.addEventListener('blur', this.blur)
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.blur()
    })
    document.addEventListener('pointerdown', () => this.audio(), true)
    this.notify()
    requestAnimationFrame(this.loop)
  }
  res() {
    return Math.min(2, Math.max(1, (innerHeight / 1140) * devicePixelRatio))
  }
  resize = () => {
    this.scene.resize()
    if (Math.abs(this.canvas.height / 1140 - this.res()) > 0.08)
      this.renderer = new Renderer(this.canvas, this.field, this.res(), this.base)
  }
  audio() {
    if (!this.rack) {
      this.rack = new AudioRack()
      this.rack.levels(this.muted, this.music, !!this.panel)
    }
    this.rack.play()
  }
  change(table: Table) {
    const field = new Field(table)
    this.renderer = new Renderer(this.canvas, field, this.res(), this.base)
    this.field = field
    this.best = +load('best:' + table.id, '0')
    if (this.tables.includes(table)) save('selected', table.id)
    else {
      this.custom = table
      save('custom', JSON.stringify(table))
      save('selected', '@custom')
    }
    this.newGame()
  }
  newGame(seed = Date.now(), demo = false) {
    this.game = new Game(this.field, seed)
    this.driver = demo ? new Driver() : null
    this.game.events = this.event
    this.lastButtons = idle()
    this.message = null
    this.renderer.effects = []
    this.renderer.tails.clear()
    this.controls.clear()
    this.carry = 0
    this.show('')
  }
  show(panel: Panel) {
    this.panel = panel
    this.controls.clear()
    this.rack?.levels(this.muted, this.music, !!panel)
    this.last = 0
    this.notify()
  }
  close() {
    if (this.game.phase === 'over') this.show('over')
    else this.show('')
  }
  sound(music = false) {
    this.audio()
    if (music) {
      this.music = !this.music
      save('music', this.music ? 'yes' : 'no')
    } else {
      this.muted = !this.muted
      save('muted', this.muted ? 'yes' : 'no')
    }
    this.rack?.levels(this.muted, this.music, !!this.panel)
    this.notify()
  }
  blur = () => {
    if (this.driver) return
    this.controls.clear()
    if (!this.panel && (this.game.phase === 'play' || this.game.charging)) this.show('pause')
  }
  key = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (e.code === 'Escape' && !e.repeat) {
      if (this.panel === 'over') this.newGame()
      else if (this.panel) this.close()
      else this.show('pause')
      return
    }
    if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) return
    if (
      !actions[e.code] &&
      !['KeyP', 'KeyM', 'KeyR', 'ArrowUp', 'KeyX', 'KeyC', 'Space', 'Enter'].includes(e.code)
    )
      return
    if (e.code === 'Enter' && e.target instanceof HTMLButtonElement) return
    e.preventDefault()
    if (e.repeat) return
    this.audio()
    if (e.code === 'KeyM') this.sound()
    else if (e.code === 'KeyP') this.panel ? this.close() : this.show('pause')
    else if (e.code === 'KeyR') this.panel === 'restart' ? this.newGame() : this.show('restart')
    else if (this.panel === 'over' && (e.code === 'Enter' || e.code === 'Space')) this.newGame()
    else if (!this.panel) {
      if (actions[e.code]) this.press(e.code, actions[e.code])
      else if (e.code === 'ArrowUp' || e.code === 'KeyX' || e.code === 'KeyC')
        this.game.nudge(e.code === 'ArrowUp' ? 0 : e.code === 'KeyX' ? -1 : 1)
    }
  }
  press(id: string, button: keyof Buttons) {
    if (this.panel) return
    if (this.driver) this.driver = null
    this.controls.set(id, button)
    // Even a key press and release between two animation frames reaches the switch.
    const v = idle()
    for (const k of this.controls.values()) v[k] = true
    this.game.step(v)
    this.carry -= 1
  }
  releaseKey = (e: KeyboardEvent) => {
    this.controls.delete(e.code)
  }
  event = (e: GameEvent) => {
    this.renderer.event(e, this.time)
    this.rack?.hit(e)
    if (e.type === 'nudge') this.shake = 0.17
    if (e.type === 'over' && !this.driver) this.show('over')
    let title = e.label,
      priority = 0
    if (['multi', 'nudge', 'drain', 'save'].includes(e.type) && title) priority = 4
    else if (['scoop', 'ramp', 'bonus', 'skill'].includes(e.type)) priority = 3
    else if (e.type === 'roll' && title === 'ORBIT') priority = 2
    else if (e.type === 'target') {
      title = 'TARGET'
      priority = 1
    } else if (e.type === 'pop') {
      title = 'BUMPER'
      priority = 1
    } else if (e.type === 'lane') {
      title = this.game.spec.lanes.map((v) => v.label).join('')
      priority = 1
    }
    if (priority && (!this.message || this.message.until < this.time || this.message.priority <= priority)) {
      this.message = {
        title,
        points: e.type === 'nudge' ? 0 : e.value,
        until: this.time + (priority > 2 ? 1.3 : 0.7),
        priority,
      }
    }
  }
  notify() {
    const g = this.game
    if (g.score > this.best && !this.driver) {
      this.best = g.score
      save('best:' + this.field.spec.id, String(this.best))
    }
    if (this.message && this.time > this.message.until) this.message = null
    const u: Status = {
      score: g.score,
      best: Math.max(this.best, g.score),
      ball: Math.min(g.lives, g.drained + (g.phase === 'drain' ? 0 : 1)),
      total: g.lives,
      multiplier: g.multiplier,
      boost: g.boost,
      max: g.spec.multiballAt,
      phase: g.phase,
      charge: Math.round(g.charge * 100),
      charging: g.charging,
      callout: this.message,
      multi: g.multiball,
      tilt: g.tilted,
      heat: g.tiltHeat > 1.7 ? 2 : g.tiltHeat > 0.6 ? 1 : 0,
      muted: this.muted,
      music: this.music,
      panel: this.panel,
      buttons: this.lastButtons,
      auto: !!this.driver,
      table: g.spec.name,
    }
    const key = JSON.stringify(u)
    if (key !== this.prev) {
      this.prev = key
      this.update(u)
    }
  }
  loop = (now: number) => {
    requestAnimationFrame(this.loop)
    const delta = this.last ? Math.min(0.12, (now - this.last) * 0.001) : 0
    this.last = now
    const g = this.game
    if (this.panel) return
    this.time += delta
    this.carry += delta * HZ
    if (this.driver && g.phase === 'over') {
      this.newGame(10 + ++this.cycle, true)
      return
    }
    const input = idle()
    for (const k of this.controls.values()) input[k] = true
    while (this.carry >= 1) {
      this.lastButtons = this.driver ? this.driver.control(g) : input
      g.step(this.lastButtons)
      this.carry--
    }
    this.rack?.rolling(g)
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - delta)
      this.base.style.marginLeft = this.canvas.style.marginLeft =
        Math.sin(this.shake * 103) * this.shake * 47 + 'px'
    }
    this.notify()
    this.renderer.draw(g, this.time)
  }
}
