import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {findSceneObjectByName, sleep} from "Leaf.lspkg/Utils/common/Utils"
import {chevron, chevronError, positionOf, textOf, WalkScenario} from "./WalkScenario"

/** DC-3: Return lights the trail, counts the distance down, points at the next crumb, and clears at the origin. */
@component
export class ReturnPathScenario extends WalkScenario {
  protected async check(): Promise<void> {
    await this.walkTo(0, -620)
    await this.walkTo(320, -620)
    const forwardMaterial = this.materials()[0]
    const dropped = this.controller.breadcrumbObjects.length
    expect(dropped, "crumbs dropped on the way out").toBeWithinRange(6, 7)

    await this.press("ReturnButton")
    expect(this.controller.mode, "mode after Return to Start").toBe("RETURN")
    this.materials().forEach((m, i) => expect(m.isSame(forwardMaterial), `crumb ${i} changed colour`).toBe(false))
    const start = this.shownDistance()
    // Walking the trail is about 9.4 m. The straight line back would be 7.0 m.
    expect(start, "distance follows the trail, not the straight line").toBeWithinRange(8, 9.6)

    let last = start
    const countsDown = () => {
      if (this.controller.mode !== "RETURN") return
      const now = this.shownDistance()
      expect(now, "distance never climbs while walking back").toBeLessThan(last + 0.15)
      last = now
    }
    await this.walkTo(0, -620, countsDown)
    expect(last, "distance at the corner").toBeLessThan(start - 2)
    expect(this.controller.breadcrumbObjects.length, "passed crumbs are retired").toBeLessThan(dropped)

    await this.walkTo(0, -340, countsDown)
    await sleep(1200)
    const crumbs = this.controller.breadcrumbObjects
    const next = positionOf(crumbs[crumbs.length - 1])
    expect(chevronError(next, this.headPosition), "chevron heading error to the next crumb (deg)").toBeLessThan(3)

    await this.walkTo(0, 0, countsDown)
    expect(last, "distance shown just before arrival").toBeLessThan(1.5)
    expect(this.controller.mode, "mode at the origin").toBe("ARRIVED")
    expect(this.controller.breadcrumbObjects.length, "trail is cleared").toBe(0)
    expect(findSceneObjectByName("Breadcrumb") === undefined, "no crumb left in the scene").toBe(true)
    expect(chevron().enabled, "chevron is hidden").toBe(false)
    expect(textOf("StatusTitle"), "arrival status").toBe("Back at Start")
  }

  private materials(): Material[] {
    return this.controller.breadcrumbObjects.map(
      (o) => (o.getComponent("Component.RenderMeshVisual") as RenderMeshVisual).mainMaterial
    )
  }

  private shownDistance(): number {
    return parseFloat(textOf("StatusDetail"))
  }
}
