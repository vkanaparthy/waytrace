import {addMesh, addText, buildMesh, quad, tinted} from "./WayTraceMeshes"

const LEFT = -465
const RIGHT = 515
const NEAR = 900
const FAR = -2600
const CEILING = 230
const FLOOR = -151.5 // just under the "Plane" preview floor, so trail markers never flicker against it

type Color = [number, number, number]

const FLOOR_COLOR: Color = [0.3, 0.31, 0.34]
const TILE_LINE: Color = [0.22, 0.23, 0.26]
const CARPET: Color = [0.16, 0.22, 0.34]
const CEILING_COLOR: Color = [0.4, 0.42, 0.45]
const LIGHT: Color = [0.95, 0.95, 0.9]
const WALL: Color = [0.46, 0.48, 0.51]
const FRAME: Color = [0.2, 0.22, 0.25]
const DOOR: Color = [0.24, 0.42, 0.52]
const SEAT: Color = [0.14, 0.2, 0.32]
const SIGNAGE: Color = [0.06, 0.07, 0.09]

/**
 * Airport concourse at real size, as a backdrop for the Lens Studio preview.
 * It removes itself outside the editor: on glasses the real building is the backdrop.
 * Use it with the preview's "Plane" environment, whose floor is 150 cm below the start.
 */
@component
export class AirportScenery extends BaseScriptComponent {
  @input
  @hint("Two-sided unlit material, cloned for each colour")
  material!: Material

  @input
  @hint("Textured material: airfield seen through the windows")
  windowView!: Material

  @input
  @hint("Textured material: shopfronts")
  shops!: Material

  private readonly solids = new Map<string, {color: Color; triangles: vec3[]}>()

  private windowPicture!: Material
  private shopPicture!: Material

  onAwake(): void {
    if (!global.deviceInfoSystem.isEditor()) {
      this.getSceneObject().destroy()
      return
    }
    // Dimmed so the white status text stays readable in front of them.
    this.windowPicture = tinted(this.windowView, new vec4(0.6, 0.6, 0.6, 1))
    this.shopPicture = tinted(this.shops, new vec4(0.42, 0.42, 0.42, 1))
    this.buildShell()
    this.buildWindowSide()
    this.buildShopSide()
    this.buildHangingSigns()
    for (const {color, triangles} of this.solids.values()) {
      this.show("Solid", buildMesh(triangles), tinted(this.material, new vec4(color[0], color[1], color[2], 1)))
    }
  }

  private buildShell(): void {
    this.floorRect(LEFT, RIGHT, FAR, NEAR, FLOOR, FLOOR_COLOR)
    for (let z = FAR; z <= NEAR; z += 200) this.floorRect(LEFT, RIGHT, z, z + 3, FLOOR + 0.3, TILE_LINE)
    for (let x = LEFT + 65; x < RIGHT; x += 200) this.floorRect(x, x + 3, FAR, NEAR, FLOOR + 0.3, TILE_LINE)
    this.floorRect(360, RIGHT, FAR, NEAR, FLOOR + 0.5, CARPET)

    this.floorRect(LEFT, RIGHT, FAR, NEAR, CEILING, CEILING_COLOR)
    for (let z = FAR + 150; z < NEAR; z += 300) {
      this.floorRect(-260, -60, z, z + 25, CEILING - 1, LIGHT)
      this.floorRect(110, 310, z, z + 25, CEILING - 1, LIGHT)
    }
    for (const z of [NEAR, FAR]) {
      this.add(
        WALL,
        quad(new vec3(LEFT, FLOOR, z), new vec3(RIGHT, FLOOR, z), new vec3(RIGHT, CEILING, z), new vec3(LEFT, CEILING, z))
      )
    }
    for (const z of [-1050, -1650, -2250]) {
      this.box(-330, -290, FLOOR, CEILING, z, z + 40, WALL)
      this.box(330, 370, FLOOR, CEILING, z, z + 40, WALL)
    }
  }

  /** Right-hand side: windows onto the airfield, with the Gate 14 doors under their sign. */
  private buildWindowSide(): void {
    this.wallRect(RIGHT + 2, FAR, NEAR, FLOOR, CEILING, FRAME)
    for (let z = FAR + 10; z + 400 <= NEAR; z += 420) {
      if (z < -100 && z + 400 > -400) continue // the gate
      this.picture(this.windowPicture, RIGHT, z, z + 400, -140, 172, 0.196, 0.643)
      this.wallRect(RIGHT - 1, z + 197, z + 203, -140, 172, FRAME)
    }
    this.wallRect(RIGHT, -420, -80, FLOOR, CEILING, WALL)
    this.doors(RIGHT - 1, -250, 190)
    this.box(400, 450, FLOOR, -45, -470, -400, FRAME) // gate desk

    for (const z of [-1000, -1420, -1840, 250, 560]) {
      this.box(425, 480, -112, -104, z, z + 260, SEAT)
      this.box(474, 482, -104, -62, z, z + 260, SEAT)
      this.box(440, 465, FLOOR, -112, z + 20, z + 30, FRAME)
      this.box(440, 465, FLOOR, -112, z + 230, z + 240, FRAME)
    }
  }

  /** Left-hand side: exit doors, departures board and shops. */
  private buildShopSide(): void {
    this.wallRect(LEFT - 2, FAR, NEAR, FLOOR, CEILING, WALL)
    this.doors(LEFT, 150, 200)

    this.wallRect(LEFT, -160, 20, -40, 90, SIGNAGE)
    const rows = [
      "Departures",
      "09:40  Boston   Gate 14  Boarding",
      "09:55  Denver   Gate 11  On time",
      "10:10  Seattle  Gate 18  On time",
      "10:25  Austin   Gate 16  Delayed"
    ]
    rows.forEach((row, i) => this.label(row, i === 0 ? 420 : 250, LEFT + 2, 72 - i * 23, -70, 90, [1, 0.8, 0.25]))

    for (const [z, names] of [
      [-1180, ["News & Books", "Runway Café"]],
      [-2400, ["Travel Goods", "Juice Bar"]]
    ] as [number, string[]][]) {
      this.picture(this.shopPicture, LEFT, z, z + 980, FLOOR, 80, 0.304, 0.437)
      this.wallRect(LEFT + 1, z, z + 980, 80, 135, SIGNAGE)
      names.forEach((name, i) => this.label(name, 620, LEFT + 3, 107, z + 735 - i * 490, 90, [1, 1, 1]))
    }
  }

  /** Ordinary airport signs. WayTrace should ignore them. */
  private buildHangingSigns(): void {
    this.box(-110, -107, 85, CEILING, -604, -601, FRAME) // hangers for the Concourse B sign
    this.box(-13, -10, 85, CEILING, -604, -601, FRAME)
    for (const [text, x, z] of [
      ["Baggage Claim", 200, -1100],
      ["Concourse C", -120, -1700]
    ] as [string, number, number][]) {
      this.box(x - 90, x + 90, 90, 135, z - 6, z, SIGNAGE)
      this.box(x - 60, x - 57, 135, CEILING, z - 4, z - 1, FRAME)
      this.box(x + 57, x + 60, 135, CEILING, z - 4, z - 1, FRAME)
      this.label(text, 620, x, 112, z + 2, 0, [1, 0.8, 0.25])
    }
  }

  // ---- Building blocks ----

  private doors(x: number, z: number, width: number): void {
    const top = 36
    this.wallRect(x + (x > 0 ? -1 : 1), z - width / 2 - 10, z + width / 2 + 10, FLOOR, top + 8, FRAME)
    const inner = x + (x > 0 ? -2 : 2)
    this.wallRect(inner, z - width / 2, z - 3, FLOOR, top, DOOR)
    this.wallRect(inner, z + 3, z + width / 2, FLOOR, top, DOOR)
  }

  private add(color: Color, triangles: vec3[]): void {
    const key = color.join()
    if (!this.solids.has(key)) this.solids.set(key, {color, triangles: []})
    this.solids.get(key)!.triangles.push(...triangles)
  }

  private floorRect(x0: number, x1: number, z0: number, z1: number, y: number, color: Color): void {
    this.add(color, quad(new vec3(x0, y, z0), new vec3(x1, y, z0), new vec3(x1, y, z1), new vec3(x0, y, z1)))
  }

  private wallRect(x: number, z0: number, z1: number, y0: number, y1: number, color: Color): void {
    this.add(color, quad(new vec3(x, y0, z0), new vec3(x, y0, z1), new vec3(x, y1, z1), new vec3(x, y1, z0)))
  }

  /** A box whose sides are shaded a little differently, since the materials are unlit. */
  private box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: Color): void {
    const shade = (k: number) => color.map((c) => Math.min(1, c * k)) as Color
    this.floorRect(x0, x1, z0, z1, y1, shade(1.25))
    this.floorRect(x0, x1, z0, z1, y0, shade(0.6))
    this.wallRect(x0, z0, z1, y0, y1, shade(0.8))
    this.wallRect(x1, z0, z1, y0, y1, shade(0.8))
    for (const z of [z0, z1]) {
      this.add(color, quad(new vec3(x0, y0, z), new vec3(x1, y0, z), new vec3(x1, y1, z), new vec3(x0, y1, z)))
    }
  }

  /** A picture on a side wall, the right way round when seen from inside the hall. */
  private picture(
    material: Material, x: number, z0: number, z1: number, y0: number, y1: number, v0: number, v1: number
  ): void {
    const [left, right] = x > 0 ? [z0, z1] : [z1, z0]
    const corners = quad(new vec3(x, y0, left), new vec3(x, y0, right), new vec3(x, y1, right), new vec3(x, y1, left))
    const uv = [new vec2(0, v0), new vec2(1, v0), new vec2(1, v1), new vec2(0, v0), new vec2(1, v1), new vec2(0, v1)]
    this.show("Picture", buildMesh(corners, uv), material)
  }

  private label(text: string, size: number, x: number, y: number, z: number, yaw: number, color: Color): void {
    const label = addText(this.getSceneObject(), "SceneryLabel", text, size, new vec3(x, y, z))
    label.getTransform().setLocalRotation(quat.angleAxis((yaw * Math.PI) / 180, vec3.up()))
    label.textFill.color = new vec4(color[0], color[1], color[2], 1)
    label.renderOrder = -90
  }

  private show(name: string, mesh: RenderMesh, material: Material): void {
    // Drawn before everything else, so the see-through HUD buttons blend over it.
    addMesh(this.getSceneObject(), name, mesh, material).renderOrder = -100
  }
}
