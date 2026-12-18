import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {positionOf, WalkScenario} from "./WalkScenario"

/** Pacing back and forth must not pile up crumbs: the trail stays one clean route back to the start. */
@component
export class PacingScenario extends WalkScenario {
  protected async check(): Promise<void> {
    let most = 0
    const count = () => (most = Math.max(most, this.controller.breadcrumbObjects.length))

    // Four laps of 3 m, drifting sideways a little like a real person.
    for (let lap = 0; lap < 4; lap++) {
      await this.walkTo(40, -300, count)
      await this.walkTo(-40, -20, count)
    }
    print(`PACING most crumbs at once ${most}, left at the end ${this.controller.breadcrumbObjects.length}`)
    expect(most, "crumbs while pacing over 3 m").toBeLessThan(4)
    expect(this.controller.breadcrumbObjects.length, "only the origin is left beside the start").toBe(1)

    // The trail must still work normally afterwards.
    await this.walkTo(0, -620, count)
    const trail = this.controller.breadcrumbObjects.map(positionOf)
    expect(trail.length, "crumbs after walking on").toBeWithinRange(4, 5)
    trail.forEach((p, i) => {
      for (let j = 0; j < i; j++) expect(p.distance(trail[j]), `gap between crumbs ${j} and ${i}`).toBeGreaterThan(119)
    })
  }
}
