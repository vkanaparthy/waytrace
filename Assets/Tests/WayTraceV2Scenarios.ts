import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {findSceneObjectByName, nextFrame} from "Leaf.lspkg/Utils/common/Utils"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {WayTraceController} from "../Scripts/WayTraceController"

export function getController(): WayTraceController {
  // The WayTraceController script sits on the "Controller" scene object.
  const obj = findSceneObjectByName("Controller")
  expect(obj).toBeTruthy()
  const ctrl = obj!.getComponent(WayTraceController.getTypeName()) as WayTraceController
  expect(ctrl).toBeTruthy()
  return ctrl
}

/** Verifies dropping named pins and cycling return targets between pins and Start. */
@component
export class PinAndReturnCycleScenario extends Scenario {
  async run(): Promise<void> {
    const ctrl = getController()
    const camTransform = ctrl.camera.getTransform()
    const startPos = camTransform.getWorldPosition()

    ctrl.resetOrigin()
    await nextFrame()
    expect(ctrl.activeReturnLabel).toBe("Start")
    expect(ctrl.pinObjects.length).toBe(0)

    camTransform.setWorldPosition(new vec3(startPos.x + 250, startPos.y, startPos.z))
    await nextFrame()
    ctrl.dropPin("Gate A")
    await nextFrame()

    expect(ctrl.pinObjects.length).toBe(1)
    expect(ctrl.activeReturnLabel).toBe("Gate A")

    camTransform.setWorldPosition(new vec3(startPos.x + 500, startPos.y, startPos.z))
    await nextFrame()
    ctrl.dropPin("Cafe")
    await nextFrame()

    expect(ctrl.pinObjects.length).toBe(2)
    expect(ctrl.activeReturnLabel).toBe("Cafe")

    ctrl.cycleReturnPin()
    await nextFrame()
    expect(ctrl.activeReturnLabel).toBe("Start")

    ctrl.cycleReturnPin()
    await nextFrame()
    expect(ctrl.activeReturnLabel).toBe("Gate A")

    ctrl.cycleReturnPin()
    await nextFrame()
    expect(ctrl.activeReturnLabel).toBe("Cafe")
  }
}
