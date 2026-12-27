import { BufferGeometry, Curve, Float32BufferAttribute, TubeGeometry, Vector3 } from 'three'

const { sin, cos, PI, sqrt } = Math
const TAU = 2 * PI

class Trefoil extends Curve {
  getPoint(u, target = new Vector3()) {
    const t = TAU * u
    return target.set(
      1.08 * sin(t) + 2 * sin(2 * t),
      2 * cos(2 * t) - 1.08 * cos(t),
      1.33 * sin(3 * t)
    )
  }
}

// Weld both poles and wrap the meridian so reflections stay continuous.
function surface(meridians, parallels, point) {
  const vertices = [...point(0, 0, 1)]
  const triangles = []
  for (let j = 1; j < parallels; j++) {
    const angle = j * PI / parallels
    const row = vertices.length / 3
    for (let i = 0; i < meridians; i++) {
      vertices.push(...point(TAU * i / meridians, sin(angle), cos(angle)))
      const a = row + i, b = row + (i + 1) % meridians
      if (j === 1) triangles.push(0, a, b)
      else triangles.push(a - meridians, a, b, a - meridians, b, b - meridians)
    }
  }
  const end = vertices.length / 3
  vertices.push(...point(0, 0, -1))
  for (let i = 0; i < meridians; i++) {
    triangles.push(end - meridians + i, end, end - meridians + (i + 1) % meridians)
  }
  const mesh = new BufferGeometry()
  mesh.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  mesh.setIndex(triangles)
  mesh.computeVertexNormals()
  return mesh
}

function petals(t, s, c) {
  const wave = cos(6 * t) * s ** 4
  const angle = t + 0.072 * sin(6 * t) * s ** 3 + 0.16 * c
  const radius = s * (0.735 + 0.265 * wave)
  const z = c * (0.435 + 0.1 * wave) + 0.11 * sin(3 * t + 1.2) * s ** 3
  return [radius * cos(angle), radius * sin(angle), z]
}

function shell(t, s, c) {
  const angle = t + 1.58 * c
  const ridge = sqrt(0.026 + 0.5 + 0.5 * cos(18 * t))
  const radius = 0.94 + 0.15 * s * s * (ridge - 0.62)
  return [radius * s * cos(angle), radius * s * sin(angle), radius * c * (1 - 0.16 * c ** 8)]
}

export function makeShape(index) {
  let geometry
  if (index === 1) {
    geometry = new TubeGeometry(new Trefoil(), 512, 0.61, 72, true).rotateZ(-0.2)
  } else if (index === 2) {
    geometry = surface(288, 136, petals).rotateZ(0.24).rotateX(-0.16)
  } else if (index === 3) {
    geometry = surface(504, 128, shell).rotateX(-0.46).rotateY(-0.35)
  } else {
    throw new RangeError('Expected sculpture 1, 2 or 3')
  }
  geometry.center()
  geometry.computeBoundingSphere()
  const scale = 1 / geometry.boundingSphere.radius
  return geometry.scale(scale, scale, scale)
}
