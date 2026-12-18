# WayTrace — Design Brief

## Overview
- **Project Name:** WayTrace
- **Tagline:** Mapless indoor AR wayfinding for Snap SPECS—filter real-world signage to guide you forward, and trace world-anchored breadcrumbs back to your start.
- **Target Platform:** Snap SPECS (built and verified in Lens Studio Preview with SPECS 27 device override & LEAF testing).

## Problem & Core Insight
GPS fails indoors, and traditional indoor navigation relies on pre-scanned 3D meshes, BLE beacons, or cloud floorplans that do not exist in unfamiliar buildings. **WayTrace** requires zero prior maps, zero internet, and zero venue setup—combining live signage matching with local 6DoF world-tracking breadcrumbs.

## SPECS AR Design Principles
1. **Shared View:** Uses the camera's forward view to detect/match real-world directional signs (e.g., `"Concourse B"`, `"Gate 14"`, `"Exit"`) against the user's active destination.
2. **World-Anchored Content:** Places directional chevrons on the floor at 1:1 scale pointing toward the matched corridor/sign and anchors low-poly breadcrumb markers directly onto the floor plane along the walked path.
3. **Hands-Free & Eyes-Up:** Keeps the central field of view unobstructed with a minimal peripheral status pill (`Target` / `Mode` / `Distance`) and lightweight Interaction Kit pinch/voice triggers (`Next Target`, `Return to Start`, `Reset Origin`).

## User Flow & Core States
1. **Forward Wayfinding (`FORWARD`):**
   - Captures initial world origin `(0, 0, 0)` on start/reset.
   - Automatically drops a world-anchored breadcrumb node on the floor every `1.5m` of horizontal displacement (capped at 60 nodes to stay lightweight).
   - Evaluates visible sign cues in the camera frustum; when a sign matches the active target, highlights the sign and aims a floor-anchored directional chevron toward it.
2. **Return Navigation (`RETURN`):**
   - Toggled via a single pinch/voice command (`Return to Start`).
   - Illuminates the breadcrumb trail in reverse order and points the floor chevron toward the next breadcrumb back to the origin, displaying live remaining distance in meters.

## Done Criteria (LEAF & Preview Verification)
- [ ] **DC-1 (Breadcrumb Tracking):** Moving through the Lens Studio SPECS preview drops spaced, world-anchored breadcrumb markers along the floor path behind the user.
- [ ] **DC-2 (Signage Matching):** Selecting a target destination highlights the matching simulated/real sign cue in view and aligns the floor directional chevron toward that target.
- [ ] **DC-3 (Return Path):** Activating `Return to Start` switches markers into Return Mode, updates remaining distance as the user walks back, and clears/completes upon reaching origin.
