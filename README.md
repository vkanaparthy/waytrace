# WayTrace — Mapless Indoor AR Wayfinding for Snap SPECS

> Zero-setup indoor navigation for AR glasses: filter real-world signage to guide you forward, and trace world-anchored spatial breadcrumbs back to your starting point—with no GPS, Wi-Fi fingerprinting, or pre-scanned floorplans required.

---

## Overview

Traditional indoor navigation relies on pre-scanned 3D building meshes, BLE beacons, or cloud floorplans that do not exist in unfamiliar buildings. **WayTrace** solves this using two complementary on-device spatial modes built for Snap SPECS:

1. **Signage & Landmark Filtering (`FORWARD` Mode):** Reads and matches existing real-world directional signs (`Concourse B`, `Gate 14`, `Exit`) against your active destination, highlights the matching sign in 3D space, and aligns a 1:1 scale directional chevron on the floor ahead.
2. **Spatial Breadcrumb Return (`RETURN` Mode):** Uses local 6DoF Visual-Inertial Odometry (World Tracking) to drop lightweight, world-anchored breadcrumbs on the floor along your walking path from your starting origin. Toggling **Return to Start** reverses the trail into an illuminated floor path back to your origin with live remaining distance in meters.

---

## Core SPECS AR Design Principles

* **Shared View:** Reacts directly to real-world signage and landmarks in the wearer's forward field of view.
* **World-Anchored Content:** Places directional chevrons and spatial breadcrumbs at true 1:1 scale on the floor rather than floating a distracting 2D mini-map in screen space.
* **Hands-Free & Eyes-Up Ergonomics:** Minimal peripheral status readout (`WayTrace [MODE] • Target • Status`) paired with lightweight Spectacles Interaction Kit pinch/voice triggers (`Next Target`, `Return to Start`, `Reset Origin`).
* **Offline-First & Lightweight:** Runs 100% locally on Snap OS without external servers or map downloads, capping active breadcrumb nodes (`maxBreadcrumbs = 60`) and spacing drops every `1.5 m` to preserve battery and compute headroom.

---

## Repository Structure

```text
├── Assets/
│   └── Scripts/
│       └── WayTraceController.ts   # Core 6DoF breadcrumb, signage matching & return state controller
├── devpost/
│   └── design-brief.md             # Hackathon planning & AR design specification
└── README.md                       # Project documentation & preview setup guide
