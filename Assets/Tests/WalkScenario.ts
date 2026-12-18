import {findInteractableByName} from "Leaf.lspkg/Interactors/InteractableUtils"
import {LeafHandInteractor} from "Leaf.lspkg/Interactors/interactor/LeafTwoHandInteractor"
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {findSceneObjectByName, nextFrame, sleep, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {WayTraceController} from "../Scripts/WayTraceController"

const WALK_SPEED = 250 // cm/s
export const SIGNS = ["Concourse B", "Gate 14", "Exit"]

export const flat = (v: vec3) => new vec3(v.x, 0, v.z)
export const positionOf = (o: SceneObject) => o.getTransform().getWorldPosition()
export const textOf = (name: string) => (findSceneObjectByName(name)!.getComponent("Component.Text") as Text).text
export const chevron = () => findSceneObjectByName("FloorChevron")!
export const sign = (label: string) => findSceneObjectByName(`Sign ${label}`)!

/** True when the sign's highlight frame is actually shown. */
export function isHighlighted(label: string): boolean {
  return sign(label).children.find((c) => c.name === "Highlight")!.enabled
}

/** Angle in degrees between the chevron's on-floor heading and the direction to a point. */
export function chevronError(target: vec3, from: vec3 = positionOf(chevron())): number {
  const heading = flat(chevron().getTransform().forward).normalize()
  const wanted = flat(target.sub(from)).normalize()
  return (Math.acos(Math.min(1, heading.dot(wanted))) * 180) / Math.PI
}

/** Pauses device tracking so the scenario can walk the real camera, and restores it at the end. */
export abstract class WalkScenario extends Scenario {
  protected controller!: WayTraceController
  private head!: Transform

  protected abstract check(): Promise<void>

  async run(): Promise<void> {
    this.controller = findSceneObjectByName("Controller")!.getComponent(
      WayTraceController.getTypeName()
    ) as WayTraceController
    const camera = findSceneObjectByName("Camera Object")!
    const tracking = camera.getComponent("Component.DeviceTracking") as DeviceTracking
    this.head = camera.getTransform()
    tracking.enabled = false
    try {
      this.head.setWorldPosition(vec3.zero())
      await this.lookAt(new vec3(0, 0, -100))
      await this.press("ResetOriginButton")
      await this.check()
    } finally {
      tracking.enabled = true
    }
  }

  /** Presses a HUD button with a simulated hand pinch, once the HUD has settled. */
  protected async press(name: string): Promise<void> {
    await sleep(900)
    await waitUntil(() => findInteractableByName(name, undefined, true) !== undefined, 5000)
    await LeafHandInteractor.get("right").trigger(findInteractableByName(name, undefined, true)!)
    await nextFrame()
  }

  protected async lookAt(point: vec3): Promise<void> {
    this.head.setWorldRotation(quat.lookAt(positionOf(this.head.getSceneObject()).sub(point).normalize(), vec3.up()))
    await nextFrame()
    await nextFrame()
  }

  /** Walks in a straight line at head height, facing the way it goes. */
  protected async walkTo(x: number, z: number, eachFrame: () => void = () => {}): Promise<void> {
    const goal = new vec3(x, this.head.getWorldPosition().y, z)
    await this.lookAt(goal)
    for (;;) {
      const to = goal.sub(this.head.getWorldPosition())
      const step = Math.min(WALK_SPEED * getDeltaTime(), 40)
      this.head.setWorldPosition(
        to.length <= step ? goal : this.head.getWorldPosition().add(to.normalize().uniformScale(step))
      )
      await nextFrame()
      eachFrame()
      if (to.length <= step) return
    }
  }

  protected get headPosition(): vec3 {
    return this.head.getWorldPosition()
  }
}
