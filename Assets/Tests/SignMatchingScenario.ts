import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {chevron, chevronError, flat, isHighlighted, positionOf, sign, SIGNS, textOf, WalkScenario} from "./WalkScenario"

/** DC-2: each target highlights only its own sign, only once in view, and the chevron aims at it. */
@component
export class SignMatchingScenario extends WalkScenario {
  protected async check(): Promise<void> {
    for (let i = 0; i < SIGNS.length; i++) {
      // Face away from every sign, then choose a destination. No match may be claimed yet.
      await this.lookAt(new vec3(200, 0, 600))
      await this.press("NextTargetButton")
      const label = this.controller.activeTarget
      const others = SIGNS.filter((s) => s !== label)
      expect(textOf("StatusTitle"), "status names the target").toBe(label)
      expect(isHighlighted(label), `${label} is not highlighted before it is seen`).toBe(false)
      expect(chevron().enabled, "no chevron before a match").toBe(false)

      // Looking at the wrong sign must not match either.
      await this.lookAt(positionOf(sign(others[0])))
      expect(isHighlighted(others[0]), `${others[0]} is ignored while seeking ${label}`).toBe(false)

      const target = positionOf(sign(label))
      await this.lookAt(target)
      await sleep(1500)
      expect(isHighlighted(label), `${label} is highlighted once in view`).toBe(true)
      others.forEach((o) => expect(isHighlighted(o), `${o} stays unlit`).toBe(false))
      expect(chevron().enabled, "chevron is shown").toBe(true)
      expect(chevronError(target), `chevron heading error to ${label} (deg)`).toBeLessThan(3)
      expect(this.headPosition.y - positionOf(chevron()).y, "chevron lies on the floor").toBeWithinRange(95, 210)
      const metres = flat(target.sub(this.headPosition)).length / 100
      expect(textOf("StatusDetail").startsWith(metres.toFixed(1)), "status shows the distance").toBe(true)
    }
  }
}
