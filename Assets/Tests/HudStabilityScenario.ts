import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {findSceneObjectByName, sleep} from "Leaf.lspkg/Utils/common/Utils"
import {WalkScenario} from "./WalkScenario"

/** The status text and buttons must hold still in the user's view while they walk straight ahead. */
@component
export class HudStabilityScenario extends WalkScenario {
  protected async check(): Promise<void> {
    await sleep(1500)
    const camera = findSceneObjectByName("Camera Object")!.getTransform()
    const parts = ["StatusTitle", "NextTargetButton"].map((name) => findSceneObjectByName(name)!.getTransform())
    const inView = () => parts.map((t) => camera.getInvertedWorldTransform().multiplyPoint(t.getWorldPosition()))

    const start = inView()
    let previous = start
    let drift = 0
    let shake = 0
    await this.walkTo(0, -600, () => {
      const now = inView()
      now.forEach((p, i) => {
        drift = Math.max(drift, p.distance(start[i]))
        shake = Math.max(shake, p.distance(previous[i]))
      })
      previous = now
    })
    print(`HUD in view while walking: drift ${drift.toFixed(2)} cm, largest frame-to-frame jump ${shake.toFixed(2)} cm`)
    expect(drift, "HUD drift within the view (cm)").toBeLessThan(0.5)
    expect(shake, "HUD jump between frames (cm)").toBeLessThan(0.2)
  }
}
