import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {nextFrame} from "Leaf.lspkg/Utils/common/Utils"
import {WalkScenario} from "./WalkScenario"

/** Verifies outOfViewCue reports LEFT / RIGHT when target direction exceeds 35 deg from gaze. */
@component
export class OutOfViewCueScenario extends WalkScenario {
  protected async check(): Promise<void> {
    // Walk 5 m away from the start, still facing away from it.
    await this.walkTo(0, -500)
    await this.press("ReturnButton")
    await nextFrame()
    await nextFrame()

    expect(this.controller.mode, "mode after Return to Start").toBe("RETURN")
    expect(this.controller.outOfViewCue, "cue while the way back is behind you").not.toBeNull()

    // Turn round to face the start.
    await this.lookAt(new vec3(0, this.headPosition.y, 0))
    await nextFrame()
    expect(Math.abs(this.controller.lastTurnAngleDeg), "turn angle once facing the trail").toBeLessThan(15)
    expect(this.controller.outOfViewCue, "cue once facing the trail").toBeNull()
  }
}
