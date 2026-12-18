import {scenariosIndex} from "Leaf.lspkg/Scenarios/decorator/ScenarioIndexDecorator"
import {ScenarioMetadata} from "Leaf.lspkg/Scenarios/scenario/ScenarioMetadata"
import {BreadcrumbTrackingScenario} from "./BreadcrumbTrackingScenario"
import {HudStabilityScenario} from "./HudStabilityScenario"
import {PacingScenario} from "./PacingScenario"
import {ReturnPathScenario} from "./ReturnPathScenario"
import {SignMatchingScenario} from "./SignMatchingScenario"
import {OcrDebounceScenario} from "./OcrDebounceScenario"
import {OutOfViewCueScenario} from "./OutOfViewCueScenario"
import {PinAndReturnCycleScenario} from "./WayTraceV2Scenarios"

/** LEAF test entry point. Delete the "LEAF Tests" scene object before publishing. */
@component
export class WayTraceScenarioIndex extends BaseScriptComponent {
  @scenariosIndex
  static readonly scenarios: ScenarioMetadata[] = [
    {id: "DC-1_breadcrumb_tracking", typename: BreadcrumbTrackingScenario.getTypeName()},
    {id: "DC-1_pacing", typename: PacingScenario.getTypeName()},
    {id: "DC-2_signage_matching", typename: SignMatchingScenario.getTypeName()},
    {id: "DC-3_return_path", typename: ReturnPathScenario.getTypeName()},
    {id: "UI-1_hud_stability", typename: HudStabilityScenario.getTypeName()},
    {id: "V2_pin_return_cycle", typename: PinAndReturnCycleScenario.getTypeName()},
    {id: "V2_ocr_debounce", typename: OcrDebounceScenario.getTypeName()},
    {id: "V2_out_of_view_cue", typename: OutOfViewCueScenario.getTypeName()}
  ]
}
