import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {flat, positionOf, WalkScenario} from "./WalkScenario"

/** DC-1: walking drops spaced, world-anchored crumbs on the floor along the path behind the user. */
@component
export class BreadcrumbTrackingScenario extends WalkScenario {
  protected async check(): Promise<void> {
    const crumbs = () => this.controller.breadcrumbObjects.map(positionOf)
    expect(crumbs().length, "reset leaves only the origin crumb").toBe(1)
    expect(flat(crumbs()[0]).length, "origin crumb is where the user stood").toBeLessThan(1)

    await this.walkTo(0, -620)
    const firstLeg = crumbs()
    await this.walkTo(320, -620)
    const trail = crumbs()

    // 9.4 m walked at 1.5 m spacing. Cutting the corner can cost one crumb.
    expect(trail.length, "crumb count for a 9.4 m walk").toBeWithinRange(6, 7)
    firstLeg.forEach((p, i) => expect(p.distance(trail[i]), `crumb ${i} stayed put in the world`).toBeLessThan(0.5))
    trail.forEach((p, i) => {
      expect(this.headPosition.y - p.y, `crumb ${i} is at floor height`).toBeWithinRange(100, 210)
      expect(Math.min(Math.abs(p.x), Math.abs(p.z + 620)), `crumb ${i} is on the walked path`).toBeLessThan(2)
      if (i > 0) expect(p.distance(trail[i - 1]), `gap before crumb ${i}`).toBeWithinRange(149, 195)
    })
    const behind = flat(trail[trail.length - 1].sub(this.headPosition))
    expect(behind.x, "newest crumb is behind the user, who faces +X").toBeLessThan(1)

    await this.lookAt(new vec3(0, 0, 500))
    expect(crumbs().length, "turning on the spot drops nothing").toBe(trail.length)
  }
}
