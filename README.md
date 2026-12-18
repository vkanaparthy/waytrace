# WayTrace

**Mapless, offline-first indoor AR wayfinding for Snap SPECS.**  
No GPS, no BLE beacons, no pre-scanned floorplans—just local 6DoF Visual-Inertial Odometry, `WorldQueryModule` floor hit-testing, detour-pruned breadcrumbs, and debounced signage matching.

Built for **[Learn AR with SPECS](https://learn-specs.devpost.com/)**.

![Snap SPECS](https://img.shields.io/badge/Platform-Snap%20SPECS-yellow)
![Lens Studio](https://img.shields.io/badge/Lens%20Studio-TypeScript-blue)
![Version](https://img.shields.io/badge/Release-v2.0.0-brightgreen)
![Tests](https://img.shields.io/badge/LEAF%20Tests-Passing-success)

## Demo Video
> **[Watch the WayTrace v2.0.0 Demo on YouTube (Coming Soon)](https://www.youtube.com/shorts/pw-tFeu9_aw)**  
> *Walkthrough in Lens Studio Preview (SPECS 27): forward signage matching, `WorldQueryModule` floor chevron, saved landmark pins, out-of-view turn cues, and `RETURN` mode traversal.*

---

## The Problem
Outdoor navigation apps get you to the front door of an airport, hospital, or convention center—and then stop. GPS fails indoors, BLE beacon deployments require venue cooperation, and pre-scanned `CustomLocation` meshes don't generalize to unmapped buildings.

## The Solution
**WayTrace** runs completely locally from the moment you start a session:
- **Zero-Infrastructure Tracking:** Local 6DoF world-space breadcrumbs grounded to the detected floor plane via `WorldQueryModule` hit-testing.
- **Smart Trail Management:** Automatic detour retirement (`retireDetour`) and minimum detour-cost thinning (`thinTrail`) keep the path readable at a 60-node cap.
- **Saved Landmark Pins:** Drop named indoor waypoints (`dropPin`) on the fly and cycle `RETURN` targets between `Start` and any pin (`cycleReturnPin`).
- **Out-of-View Turn Cues:** Signed horizontal angle calculation (`outOfViewCue`) triggers `LEFT` / `RIGHT` directional hints whenever the target exceeds ±35° from gaze.
- **Debounced OCR Bridge:** `onSignTextDetected` enforces consecutive-read confirmation (`signMatchThreshold = 2`) to prevent chevron flicker from noisy camera OCR frames.

---

## Project Structure
- `Assets/Scripts/WayTraceController.ts` — Core state machine (`FORWARD` / `RETURN` / `ARRIVED`), floor probing, trail pruning, saved pins, OCR debounce bridge, and chevron aiming.
- `Assets/Scripts/WayTraceHud.ts` — Peripheral HUD status readout and Interaction Kit button bindings.
- `Assets/Scripts/SignTarget.ts` — Sign anchor visibility and highlight logic for Lens Studio Preview.
- `Assets/Tests/WayTraceV2Scenarios.ts` — Automated **LEAF** test scenarios (`PinAndReturnCycleScenario`, `OcrDebounceScenario`, `OutOfViewCueScenario`).
- `devpost/design-brief.md` — Design brief and architecture notes.

---

## Running & Testing in Lens Studio
1. Open the project (`.esproj`) in **Lens Studio**.
2. Set the **Preview** panel device override to **SPECS 27** and select an **Interactive Preview** room (e.g., **Sunlit Room**).
3. Walk with `WASD` to drop floor breadcrumbs, cycle targets (`Concourse B`, `Gate 14`, `Exit`), drop saved pins, and toggle **Return to Start**.
4. To run automated tests: open the **LEAF** panel, start a session, and execute:
   - `waytrace_pin_and_return_cycle`
   - `waytrace_ocr_debounce`
   - `waytrace_out_of_view_cue`

## Roadmap
- On-device **W8A8 / Qualcomm DLC** camera OCR pipeline feeding `onSignTextDetected` (throttled inference over an upper/center ROI).
- Persistent Spatial Anchors so saved landmark pins survive across Lens restarts.
- Optional multi-user pin sharing via Connected Lenses.
