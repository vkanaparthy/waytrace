import {addMesh, addText, frameMesh, plateMesh, tinted} from "./WayTraceMeshes"

const WIDTH = 130
const HEIGHT = 40

/**
 * Simulated hallway sign: the Preview stand-in for a sign recognised by the camera.
 * It faces local +Z. A real recogniser would only need to supply `label`, a world
 * position and `isSeenBy`.
 */
@component
export class SignTarget extends BaseScriptComponent {
  @input
  @hint("Text on the sign. It must match a WayTrace destination.")
  label: string = "Exit"

  @input
  @hint("Two-sided unlit material, cloned for each colour")
  material!: Material

  @input
  @hint("Farthest distance (cm) at which the sign can be read")
  readRange: number = 1500

  private frame!: RenderMeshVisual
  private plate!: RenderMeshVisual
  private plateIdle!: Material
  private plateMatched!: Material
  private _highlighted = false

  onAwake(): void {
    const root = this.getSceneObject()
    this.plateIdle = tinted(this.material, new vec4(0.08, 0.16, 0.26, 1))
    this.plateMatched = tinted(this.material, new vec4(0.04, 0.42, 0.2, 1))
    this.plate = addMesh(root, "Plate", plateMesh(WIDTH, HEIGHT), this.plateIdle)
    this.frame = addMesh(root, "Highlight", frameMesh(WIDTH + 4, HEIGHT + 4, 5), tinted(this.material, new vec4(0.3, 1, 0.5, 1)))
    this.frame.getSceneObject().enabled = false
    addText(root, "Label", this.label, 760, new vec3(0, 0, 1))
    this.createEvent("UpdateEvent").bind(() => this.pulse())
  }

  get highlighted(): boolean {
    return this._highlighted
  }

  set highlighted(on: boolean) {
    if (on === this._highlighted) return
    this._highlighted = on
    this.frame.getSceneObject().enabled = on
    this.plate.mainMaterial = on ? this.plateMatched : this.plateIdle
  }

  get position(): vec3 {
    return this.getTransform().getWorldPosition()
  }

  /** True when the sign's centre is inside the camera view, in range and facing the camera. */
  isSeenBy(camera: Camera): boolean {
    if (!this.getSceneObject().isEnabledInHierarchy) return false
    const cameraTransform = camera.getTransform()
    const toCamera = cameraTransform.getWorldPosition().sub(this.position)
    if (toCamera.length > this.readRange || toCamera.dot(this.getTransform().forward) <= 0) return false
    const local = cameraTransform.getInvertedWorldTransform().multiplyPoint(this.position)
    if (local.z >= 0) return false
    const tanV = Math.tan(camera.fov / 2)
    return Math.abs(local.y / local.z) < tanV && Math.abs(local.x / local.z) < tanV * camera.aspect
  }

  private pulse(): void {
    if (!this._highlighted) return
    const s = 1 + 0.025 * Math.sin(getTime() * 4)
    this.frame.getTransform().setLocalScale(new vec3(s, s, 1))
  }
}
