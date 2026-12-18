import {SignTarget} from "./SignTarget"
import {WayTraceHud} from "./WayTraceHud"
import {addMesh, breadcrumbMesh, chevronMesh, tinted} from "./WayTraceMeshes"

export type WayTraceMode = "FORWARD" | "RETURN" | "ARRIVED"

interface Breadcrumb {
  position: vec3
  visual: RenderMeshVisual
}

interface SavedPin {
  label: string
  position: vec3
  visual: RenderMeshVisual
}

const TARGETS = ["Concourse B", "Gate 14", "Exit"]
const CHEVRON_AHEAD = 350 // cm — far enough that a slight downward glance shows it
const CHEVRON_LIFT = 2 // cm
const CRUMB_REACHED = 80 // cm
const ORIGIN_REACHED = 100 // cm
const PIN_REACHED = 100 // cm
const FLOOR_PROBE_SECONDS = 0.5
const OUT_OF_VIEW_DEG = 35

const worldQuery = require("LensStudio:WorldQueryModule") as WorldQueryModule

/** WayTrace state machine: drops the trail, matches signs, aims the floor chevron. All lengths are cm. */
@component
export class WayTraceController extends BaseScriptComponent {
  @input
  @hint("SPECS camera, tracked in 6DoF")
  camera!: Camera

  @input
  @hint("Parent of the SignTarget objects")
  signsRoot!: SceneObject

  @input
  hud!: WayTraceHud

  @input
  @hint("Two-sided unlit material, cloned for each colour")
  material!: Material

  @input
  @hint("Assumed eye height (cm), used until the real floor is detected")
  eyeHeight: number = 145

  @input
  @hint("Horizontal distance (cm) between breadcrumbs")
  breadcrumbSpacing: number = 150

  @input("int")
  maxBreadcrumbs: number = 60

  @input("int")
  @hint("Consecutive OCR reads required before locking onto a sign")
  signMatchThreshold: number = 2

  private _mode: WayTraceMode = "FORWARD"
  private targetIndex = 0
  private lockedSign: SignTarget | null = null
  private signs: SignTarget[] = []
  private crumbs: Breadcrumb[] = []
  private pins: SavedPin[] = []
  private returnPinIndex = -1 // -1 = Origin (crumbs[0]), 0+ = index in pins

  private floorY = 0
  private floorDetected = false
  private floorProbe?: HitTestSession
  private nextProbeTime = 0

  private crumbMesh!: RenderMesh
  private trailMaterial!: Material
  private returnMaterial!: Material
  private nextMaterial!: Material
  private pinMaterial!: Material
  private forwardChevronMaterial!: Material

  private chevron!: RenderMeshVisual
  private chevronMoving = false
  private viewDirection = new vec3(0, 0, -1)
  private _lastTurnAngleDeg = 0

  // Live OCR debounce state
  private liveOcrLabel: string | null = null
  private liveOcrHits = 0

  onAwake(): void {
    this.trailMaterial = tinted(this.material, new vec4(0.1, 0.5, 0.65, 1))
    this.returnMaterial = tinted(this.material, new vec4(0.9, 0.5, 0.08, 1))
    this.nextMaterial = tinted(this.material, new vec4(1, 0.88, 0.4, 1))
    this.pinMaterial = tinted(this.material, new vec4(0.45, 0.95, 0.45, 1))
    this.forwardChevronMaterial = tinted(this.material, new vec4(0.2, 0.9, 1, 1))
    this.crumbMesh = breadcrumbMesh(12)
    this.chevron = addMesh(this.getSceneObject(), "FloorChevron", chevronMesh(60), this.forwardChevronMaterial)
    this.chevron.getSceneObject().enabled = false

    this.createEvent("OnStartEvent").bind(() => this.start())
    this.createEvent("UpdateEvent").bind(() => this.update())
  }

  // ---- State read by the HUD and tests ----

  get mode(): WayTraceMode {
    return this._mode
  }

  get activeTarget(): string {
    return TARGETS[this.targetIndex]
  }

  get activeReturnLabel(): string {
    if (this.returnPinIndex >= 0 && this.returnPinIndex < this.pins.length) {
      return this.pins[this.returnPinIndex].label
    }
    return "Start"
  }

  get lastTurnAngleDeg(): number {
    return this._lastTurnAngleDeg
  }

  get outOfViewCue(): "LEFT" | "RIGHT" | null {
    if (this._lastTurnAngleDeg <= -OUT_OF_VIEW_DEG) return "LEFT"
    if (this._lastTurnAngleDeg >= OUT_OF_VIEW_DEG) return "RIGHT"
    return null
  }

  get breadcrumbObjects(): SceneObject[] {
    return this.crumbs.map((c) => c.visual.getSceneObject())
  }

  get pinObjects(): SceneObject[] {
    return this.pins.map((p) => p.visual.getSceneObject())
  }

  /** Distance left along the breadcrumb trail to the active return target, in cm. */
  get remainingDistance(): number {
    const goal = this.activeReturnGoal()
    let from = this.userFloorPosition()
    let total = 0
    for (let i = this.crumbs.length - 1; i >= 0; i--) {
      total += from.distance(this.crumbs[i].position)
      from = this.crumbs[i].position
    }
    total += from.distance(goal)
    return total
  }

  // ---- Actions ----

  /** Starts a new trail and clears saved pins at the user's current position. */
  resetOrigin(): void {
    this.floorY = this.camera.getTransform().getWorldPosition().y - this.eyeHeight
    this.floorDetected = false
    this.lockedSign = null
    this.clearPins()
    this.returnPinIndex = -1
    this.liveOcrLabel = null
    this.liveOcrHits = 0
    this._lastTurnAngleDeg = 0
    this.startTrail()
  }

  cycleTarget(): void {
    this.hud.clearNotice()
    this.targetIndex = (this.targetIndex + 1) % TARGETS.length
    this.lockedSign = null
    this.liveOcrLabel = null
    this.liveOcrHits = 0
    this.goForward()
  }

  toggleReturnMode(): void {
    this.hud.clearNotice()
    if (this._mode === "FORWARD") {
      this._mode = "RETURN"
      this.paintTrail()
    } else if (this._mode === "RETURN") {
      this.goForward()
    }
  }

  /** Drops a named spatial landmark pin on the floor at the user's current position. */
  dropPin(customLabel?: string): void {
    const pos = this.userFloorPosition()
    const label = customLabel ?? `Pin ${this.pins.length + 1}`
    const visual = addMesh(this.getSceneObject(), `Pin_${label}`, this.crumbMesh, this.pinMaterial)
    const transform = visual.getTransform()
    transform.setWorldPosition(pos)
    transform.setLocalScale(new vec3(1.35, 1.35, 1.35))
    this.pins.push({label, position: pos, visual})
    this.returnPinIndex = this.pins.length - 1
    this.hud.showNotice(`Pinned ${label}`, "Added to return targets", 2)
  }

  /** Cycles return destination between Start (origin) and any dropped pins. */
  cycleReturnPin(): void {
    if (this.pins.length === 0) {
      this.returnPinIndex = -1
      this.hud.showNotice("Return target: Start", "No extra pins dropped", 1.5)
      return
    }
    this.returnPinIndex++
    if (this.returnPinIndex >= this.pins.length) {
      this.returnPinIndex = -1
    }
    this.hud.showNotice(`Return target: ${this.activeReturnLabel}`, "", 1.5)
    if (this._mode === "ARRIVED") {
      this._mode = "RETURN"
      this.paintTrail()
    }
  }

  /**
   * Bridge for live camera OCR: call when text is recognized in view.
   * Requires `signMatchThreshold` consecutive matching reads to avoid single-frame flicker.
   */
  onSignTextDetected(rawText: string): void {
    const target = this.activeTarget.toLowerCase()
    const normalized = rawText.trim().toLowerCase()
    if (normalized.includes(target)) {
      this.liveOcrHits++
      if (this.liveOcrHits >= this.signMatchThreshold) {
        this.liveOcrLabel = this.activeTarget
      }
    } else {
      this.liveOcrHits = 0
      this.liveOcrLabel = null
    }
  }

  // ---- Frame loop ----

  private start(): void {
    this.signs = this.signsRoot.children
      .map((child) => child.getComponent(SignTarget.getTypeName()) as SignTarget)
      .filter((sign) => !isNull(sign))
    this.hud.init(this.camera, {
      nextTarget: () => this.cycleTarget(),
      returnToStart: () => this.toggleReturnMode(),
      resetOrigin: () => {
        this.resetOrigin()
        this.hud.showNotice("New start set", "Your trail begins here", 2)
      }
    })
    this.startFloorProbe()
    this.resetOrigin()
  }

  private update(): void {
    const back = this.camera.getTransform().forward // a camera looks along its -Z
    const flat = new vec3(-back.x, 0, -back.z)
    if (flat.length > 0.2) this.viewDirection = flat.normalize()

    this.probeFloor()
    const user = this.userFloorPosition()
    if (this._mode === "FORWARD") this.updateForward(user)
    else if (this._mode === "RETURN") this.updateReturn(user)
    for (const sign of this.signs) {
      sign.highlighted = this._mode === "FORWARD" && sign === this.lockedSign && sign.isSeenBy(this.camera)
    }
  }

  private updateForward(user: vec3): void {
    // Coming back near an older crumb makes the detour since then pointless, so pacing and loops
    // leave no clutter. The radius is under one spacing so a new crumb can't blink on and off.
    this.retireDetour(user, this.breadcrumbSpacing * 0.8)
    if (user.distance(this.crumbs[this.crumbs.length - 1].position) >= this.breadcrumbSpacing) this.dropCrumb(user)

    // Once a matching sign has been seen its position is remembered, so guidance survives looking away.
    if (!this.lockedSign) {
      this.lockedSign = this.signs.find((s) => s.label === this.activeTarget && s.isSeenBy(this.camera)) ?? null
    }
    if (!this.lockedSign && this.liveOcrLabel === this.activeTarget) {
      this._lastTurnAngleDeg = 0
      this.hideChevron()
      this.hud.setStatus(this.activeTarget, "OCR matched — follow sign", false)
      return
    }
    if (!this.lockedSign) {
      this._lastTurnAngleDeg = 0
      this.hideChevron()
      this.hud.setStatus(this.activeTarget, "Look around for this sign", false)
      return
    }
    const sign = this.onFloor(this.lockedSign.position)
    const distance = user.distance(sign)
    if (distance < ORIGIN_REACHED) {
      this._lastTurnAngleDeg = 0
      this.hideChevron()
      this.hud.setStatus(this.activeTarget, "You're here", false)
      return
    }
    this.placeChevron(user, distance, (chevron) => sign.sub(chevron), this.forwardChevronMaterial)
    const cue = this.outOfViewCue
    const cueSuffix = cue === "LEFT" ? " (Turn left)" : cue === "RIGHT" ? " (Turn right)" : ""
    this.hud.setStatus(this.activeTarget, `${(distance / 100).toFixed(1)} m, arrow on floor${cueSuffix}`, false)
  }

  private updateReturn(user: vec3): void {
    const goal = this.activeReturnGoal()
    const goalLabel = this.activeReturnLabel
    const arrivalRadius = this.returnPinIndex >= 0 ? PIN_REACHED : ORIGIN_REACHED

    if (user.distance(goal) < arrivalRadius) {
      this._mode = "ARRIVED"
      this._lastTurnAngleDeg = 0
      if (this.returnPinIndex < 0) this.clearTrail()
      this.hideChevron()
      this.hud.setStatus(`Back at ${goalLabel}`, this.returnPinIndex < 0 ? "Trail cleared" : "Pin reached", false)
      return
    }

    // Pop reached crumbs so the next one becomes the goal.
    const reached = this.crumbs.findIndex((c, i) => i > 0 && user.distance(c.position) < CRUMB_REACHED)
    if (reached > 0) this.cutTrail(reached)

    const next = this.crumbs.length > 0 ? this.crumbs[this.crumbs.length - 1].position : goal
    const aimPoint = this.returnPinIndex >= 0 && user.distance(goal) < 400 ? goal : next
    // Aim from the user: the next crumb is often nearer than the chevron.
    this.placeChevron(user, Infinity, () => aimPoint.sub(user), this.nextMaterial)

    const cue = this.outOfViewCue
    const cueSuffix = cue === "LEFT" ? " • Turn left" : cue === "RIGHT" ? " • Turn right" : ""
    this.hud.setStatus(`Return to ${goalLabel}`, `${(this.remainingDistance / 100).toFixed(1)} m left${cueSuffix}`, true)
  }

  // ---- Trail & Pins ----

  private activeReturnGoal(): vec3 {
    if (this.returnPinIndex >= 0 && this.returnPinIndex < this.pins.length) {
      return this.pins[this.returnPinIndex].position
    }
    return this.crumbs.length > 0 ? this.crumbs[0].position : this.userFloorPosition()
  }

  private clearPins(): void {
    this.pins.forEach((p) => p.visual.getSceneObject().destroy())
    this.pins = []
  }

  private goForward(): void {
    if (this._mode === "ARRIVED") {
      this.startTrail()
      return
    }
    this._mode = "FORWARD"
    this.paintTrail()
  }

  private startTrail(): void {
    this._mode = "FORWARD"
    this.clearTrail()
    this.hideChevron()
    this.dropCrumb(this.userFloorPosition())
  }

  private clearTrail(): void {
    this.crumbs.forEach((c) => c.visual.getSceneObject().destroy())
    this.crumbs = []
  }

  /** Keeps the trail up to the earliest crumb within `radius` of the user and removes the rest. */
  private retireDetour(user: vec3, radius: number): void {
    const near = this.crumbs.findIndex((c) => user.distance(c.position) < radius)
    if (near >= 0 && near < this.crumbs.length - 1) this.cutTrail(near + 1)
  }

  /** Removes the crumb at `index` and every later one. */
  private cutTrail(index: number): void {
    this.crumbs.splice(index).forEach((c) => c.visual.getSceneObject().destroy())
    this.paintTrail()
  }

  private dropCrumb(position: vec3): void {
    if (this.crumbs.length >= this.maxBreadcrumbs) this.thinTrail()
    const visual = addMesh(this.getSceneObject(), "Breadcrumb", this.crumbMesh, this.trailMaterial)
    visual.getTransform().setWorldPosition(position)
    this.crumbs.push({position, visual})
  }

  /** At the cap, drops the crumb whose loss changes the path least. The origin is never removed. */
  private thinTrail(): void {
    let best = 1
    let bestDetour = Infinity
    for (let i = 1; i < this.crumbs.length - 1; i++) {
      const [a, b, c] = [this.crumbs[i - 1].position, this.crumbs[i].position, this.crumbs[i + 1].position]
      const detour = a.distance(b) + b.distance(c) - a.distance(c)
      if (detour < bestDetour) {
        bestDetour = detour
        best = i
      }
    }
    this.crumbs.splice(best, 1)[0].visual.getSceneObject().destroy()
  }

  private paintTrail(): void {
    this.crumbs.forEach((c, i) => {
      const isNext = i === this.crumbs.length - 1
      c.visual.mainMaterial =
        this._mode === "FORWARD" ? this.trailMaterial : isNext ? this.nextMaterial : this.returnMaterial
    })
  }

  // ---- Chevron ----

  /** The chevron rests on one floor spot, and moves only after the user outgrows it. */
  private placeChevron(user: vec3, targetDistance: number, aim: (chevron: vec3) => vec3, material: Material): void {
    const ahead = Math.min(CHEVRON_AHEAD, Math.max(60, targetDistance * 0.6))
    const ideal = user.add(this.viewDirection.uniformScale(ahead))
    ideal.y = this.floorY + CHEVRON_LIFT

    const object = this.chevron.getSceneObject()
    const transform = object.getTransform()
    const blend = object.enabled ? 1 - Math.exp(-6 * getDeltaTime()) : 1
    object.enabled = true
    this.chevron.mainMaterial = material

    const gap = transform.getWorldPosition().distance(ideal)
    if (blend === 1 || gap > Math.min(100, ahead * 0.4)) this.chevronMoving = true
    if (this.chevronMoving) {
      transform.setWorldPosition(vec3.lerp(transform.getWorldPosition(), ideal, blend))
      if (gap < 5) this.chevronMoving = false
    }
    const direction = aim(transform.getWorldPosition())
    direction.y = 0
    if (direction.length < 1) {
      this._lastTurnAngleDeg = 0
      return
    }
    const targetDir = direction.normalize()
    this._lastTurnAngleDeg = this.signedAngleDeg(this.viewDirection, targetDir)
    const rotation = quat.lookAt(targetDir, vec3.up())
    transform.setWorldRotation(quat.slerp(transform.getWorldRotation(), rotation, blend))
  }

  private signedAngleDeg(fromFlat: vec3, toFlat: vec3): number {
    const crossY = fromFlat.z * toFlat.x - fromFlat.x * toFlat.z
    const dot = Math.max(-1, Math.min(1, fromFlat.dot(toFlat)))
    return (Math.atan2(crossY, dot) * 180) / Math.PI
  }

  private hideChevron(): void {
    this.chevron.getSceneObject().enabled = false
  }

  // ---- Floor ----

  private userFloorPosition(): vec3 {
    return this.onFloor(this.camera.getTransform().getWorldPosition())
  }

  private onFloor(p: vec3): vec3 {
    return new vec3(p.x, this.floorY, p.z)
  }

  private startFloorProbe(): void {
    try {
      this.floorProbe = worldQuery.createHitTestSession()
      this.floorProbe.start()
    } catch (e) {
      print(`WayTrace: no floor detection here, assuming eye height ${this.eyeHeight} cm (${e})`)
    }
  }

  /** Looks for a level surface at floor height where the user is looking. */
  private probeFloor(): void {
    if (!this.floorProbe || getTime() < this.nextProbeTime) return
    this.nextProbeTime = getTime() + FLOOR_PROBE_SECONDS
    const transform = this.camera.getTransform()
    const head = transform.getWorldPosition()
    this.floorProbe.hitTest(head, head.sub(transform.forward.uniformScale(600)), (hit) => {
      if (!hit || hit.normal.y < 0.95) return
      const drop = head.y - hit.position.y
      // Ignore furniture: too high to be floor, or above a floor already found.
      if (drop < 125 || drop > 210 || (this.floorDetected && hit.position.y > this.floorY - 3)) return
      this.floorDetected = true
      this.setFloor(hit.position.y)
    })
  }

  private setFloor(y: number): void {
    this.floorY = y
    for (const crumb of this.crumbs) {
      crumb.position = this.onFloor(crumb.position)
      crumb.visual.getTransform().setWorldPosition(crumb.position)
    }
    for (const pin of this.pins) {
      pin.position = this.onFloor(pin.position)
      pin.visual.getTransform().setWorldPosition(pin.position)
    }
  }
}
