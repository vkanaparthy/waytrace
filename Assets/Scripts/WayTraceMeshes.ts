/** Small procedural meshes and visuals. Units are centimetres. Use two-sided unlit materials. */

export function buildMesh(triangles: vec3[], uvs?: vec2[]): RenderMesh {
  const builder = new MeshBuilder([
    {name: "position", components: 3},
    {name: "normal", components: 3},
    {name: "texture0", components: 2}
  ])
  builder.topology = MeshTopology.Triangles
  builder.indexType = MeshIndexType.UInt16
  const vertices: number[] = []
  const indices: number[] = []
  triangles.forEach((v, i) => {
    vertices.push(v.x, v.y, v.z, 0, 1, 0, uvs?.[i].x ?? 0, uvs?.[i].y ?? 0)
    indices.push(i)
  })
  builder.appendVerticesInterleaved(vertices)
  builder.appendIndices(indices)
  builder.updateMesh()
  return builder.getMesh()
}

export const quad = (a: vec3, b: vec3, c: vec3, d: vec3): vec3[] => [a, b, c, a, c, d]

/** Two nested chevrons flat on the floor plane, pointing along local +Z. */
export function chevronMesh(width: number): RenderMesh {
  const half = width / 2
  const thick = width * 0.28
  const out: vec3[] = []
  for (const tip of [width * 0.1, width * 0.6]) {
    for (const side of [-1, 1]) {
      out.push(
        ...quad(
          new vec3(0, 0, tip),
          new vec3(side * half, 0, tip - half),
          new vec3(side * half, 0, tip - half - thick),
          new vec3(0, 0, tip - thick)
        )
      )
    }
  }
  return buildMesh(out)
}

/** Breadcrumb: a hexagonal ring on the floor with a small octahedron hovering above it. */
export function breadcrumbMesh(radius: number): RenderMesh {
  const out: vec3[] = []
  const at = (i: number, r: number) => {
    const a = (i * Math.PI) / 3
    return new vec3(Math.cos(a) * r, 0, Math.sin(a) * r)
  }
  for (let i = 0; i < 6; i++) {
    out.push(...quad(at(i, radius), at(i + 1, radius), at(i + 1, radius * 0.72), at(i, radius * 0.72)))
  }
  const r = radius * 0.4
  const mid = radius * 0.9
  const top = new vec3(0, mid + r * 1.4, 0)
  const bottom = new vec3(0, mid - r * 1.4, 0)
  const corners = [new vec3(r, mid, 0), new vec3(0, mid, r), new vec3(-r, mid, 0), new vec3(0, mid, -r)]
  corners.forEach((c, i) => {
    const next = corners[(i + 1) % 4]
    out.push(c, next, top, c, next, bottom)
  })
  return buildMesh(out)
}

/** Filled rectangle facing +Z. */
export function plateMesh(w: number, h: number): RenderMesh {
  const x = w / 2
  const y = h / 2
  return buildMesh(quad(new vec3(-x, -y, 0), new vec3(x, -y, 0), new vec3(x, y, 0), new vec3(-x, y, 0)))
}

/** Rectangular outline facing +Z, drawn outside a w x h plate. */
export function frameMesh(w: number, h: number, t: number): RenderMesh {
  const x = w / 2
  const y = h / 2
  const bar = (x0: number, y0: number, x1: number, y1: number) =>
    quad(new vec3(x0, y0, 0), new vec3(x1, y0, 0), new vec3(x1, y1, 0), new vec3(x0, y1, 0))
  return buildMesh([
    ...bar(-x - t, y, x + t, y + t),
    ...bar(-x - t, -y - t, x + t, -y),
    ...bar(-x - t, -y, -x, y),
    ...bar(x, -y, x + t, y)
  ])
}

export function tinted(base: Material, color: vec4): Material {
  const material = base.clone()
  material.mainPass.baseColor = color
  return material
}

export function addMesh(parent: SceneObject, name: string, mesh: RenderMesh, material: Material): RenderMeshVisual {
  const object = global.scene.createSceneObject(name)
  object.setParent(parent)
  const visual = object.createComponent("Component.RenderMeshVisual") as RenderMeshVisual
  visual.mesh = mesh
  visual.mainMaterial = material
  return visual
}

export function addText(parent: SceneObject, name: string, text: string, size: number, position: vec3): Text {
  const object = global.scene.createSceneObject(name)
  object.setParent(parent)
  object.getTransform().setLocalPosition(position)
  const component = object.createComponent("Component.Text") as Text
  component.text = text
  component.size = size
  component.horizontalAlignment = HorizontalAlignment.Center
  component.verticalAlignment = VerticalAlignment.Center
  component.horizontalOverflow = HorizontalOverflow.Overflow
  component.verticalOverflow = VerticalOverflow.Overflow
  return component
}
