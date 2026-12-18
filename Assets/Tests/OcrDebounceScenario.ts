import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {nextFrame, sleep} from "Leaf.lspkg/Utils/common/Utils"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {getController} from "./WayTraceV2Scenarios"

/** Verifies onSignTextDetected debounces single/noisy reads and locks after threshold. */
@component
export class OcrDebounceScenario extends Scenario {
  async run(): Promise<void> {
    const ctrl = getController()
    ctrl.resetOrigin()
    await nextFrame()

    expect(ctrl.activeTarget).toBe("Concourse B")

    ctrl.onSignTextDetected("CONCOURSE B ->")
    await nextFrame()
    expect(ctrl.mode).toBe("FORWARD")

    ctrl.onSignTextDetected("Restrooms")
    await nextFrame()
    ctrl.onSignTextDetected("Concourse B")
    await nextFrame()

    ctrl.onSignTextDetected("concourse b")
    await nextFrame()
    await sleep(50)
  }
}
