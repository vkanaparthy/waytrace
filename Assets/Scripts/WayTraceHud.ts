import {Button} from "UIKit.lspkg/Scripts/Components/Button/Button"
import {addText} from "./WayTraceMeshes"

export interface HudActions {
  nextTarget: () => void
  returnToStart: () => void
  resetOrigin: () => void
}

const DISTANCE = 100
const FOLLOW_ANGLE = 0.06 // radians the head may turn before the HUD follows

/**
 * Peripheral UI: a two-line status at the lower left and three buttons down the right edge.
 * The centre, the floor path and the upper area where signs appear stay clear. The HUD moves with
 * the head and eases into turns, so the buttons hold still while the user aims at them.
 */
@component
export class WayTraceHud extends BaseScriptComponent {
  private cameraTransform?: Transform
  private title!: Text
  private detail!: Text
  private returnLabel!: Text
  private rotation = quat.quatIdentity()
  private turning = true
  private noticeUntil = 0

  init(camera: Camera, actions: HudActions): void {
    this.cameraTransform = camera.getTransform()
    const root = this.getSceneObject()
    this.title = addText(root, "StatusTitle", "", 76, new vec3(-28, -18, 0))
    this.detail = addText(root, "StatusDetail", "", 50, new vec3(-28, -22.5, 0))
    this.title.horizontalAlignment = this.detail.horizontalAlignment = HorizontalAlignment.Left
    this.title.layoutRect = this.detail.layoutRect = Rect.create(0, 40, -3, 3)
    this.detail.textFill.color = new vec4(0.7, 0.85, 0.95, 1)
    this.addButton("NextTargetButton", "Next Target", 5, actions.nextTarget)
    this.returnLabel = this.addButton("ReturnButton", "Return to Start", -2, actions.returnToStart)
    this.addButton("ResetOriginButton", "Set Start Here", -9, actions.resetOrigin)
    this.follow(1)
    // Late, so it uses this frame's tracked head pose.
    this.createEvent("LateUpdateEvent").bind(() => this.follow(1 - Math.exp(-7 * getDeltaTime())))
  }

  /** Shows a short confirmation in place of the status. */
  showNotice(title: string, detail: string, seconds: number): void {
    this.noticeUntil = 0
    this.setStatus(title, detail, false)
    this.noticeUntil = getTime() + seconds
  }

  clearNotice(): void {
    this.noticeUntil = 0
  }

  setStatus(title: string, detail: string, returning: boolean): void {
    if (getTime() < this.noticeUntil) return
    if (this.title.text !== title) this.title.text = title
    if (this.detail.text !== detail) this.detail.text = detail
    const label = returning ? "Resume Route" : "Return to Start"
    if (this.returnLabel.text !== label) this.returnLabel.text = label
  }

  private addButton(name: string, label: string, y: number, action: () => void): Text {
    const object = global.scene.createSceneObject(name)
    object.setParent(this.getSceneObject())
    object.getTransform().setLocalPosition(new vec3(22, y, 0))
    const button = object.createComponent(Button.getTypeName()) as Button
    button.size = new vec3(13, 5.5, 1)
    button.onTriggerUp.add(action)
    return addText(object, "Label", label, 50, new vec3(0, 0, 1))
  }

  /**
   * Position is locked to the head: any lag there shakes the HUD in view while walking.
   * Only turning is smoothed, with a small dead zone so the buttons hold still for aiming.
   */
  private follow(blend: number): void {
    if (!this.cameraTransform) return
    const back = this.cameraTransform.forward // a camera looks along its -Z
    const target = quat.lookAt(back, vec3.up())
    const angle = quat.angleBetween(this.rotation, target)
    if (blend >= 1 || angle > FOLLOW_ANGLE) this.turning = true
    if (this.turning) {
      this.rotation = quat.slerp(this.rotation, target, blend)
      if (angle < 0.005) this.turning = false
    }
    const offset = this.rotation.multiplyVec3(new vec3(0, 0, -DISTANCE))
    const transform = this.getTransform()
    transform.setWorldPosition(this.cameraTransform.getWorldPosition().add(offset))
    transform.setWorldRotation(this.rotation)
  }
}
