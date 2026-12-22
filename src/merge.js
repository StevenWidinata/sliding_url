// Joins still scenery into one mesh per material, so a room of hundreds of small parts (candles,
// glazing bars, dentils) costs a handful of draw calls.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/** Layer for things the main camera sees but the polished floors don't reflect. */
export const UNREFLECTED = 1

/**
 * Merge the plain meshes under `root`. Skips anything animated, picked or drawn in a set order:
 * meshes under `keep`, with userData, a renderOrder, transparency, or hidden.
 */
export function mergeStill(root, keep = []) {
  root.updateMatrixWorld(true)
  const toRoot = root.matrixWorld.clone().invert()
  const groups = new Map()
  const visit = (o) => {
    if (keep.includes(o)) return
    if (o.isMesh && !o.isInstancedMesh && !o.isReflector && o.visible && !o.renderOrder && !Array.isArray(o.material) && !o.material.transparent && !Object.keys(o.userData).length) {
      const color = o.geometry.attributes.color ? 1 : 0
      const key = [o.material.uuid, o.castShadow, o.receiveShadow, o.layers.mask, color].join()
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key).push(o)
    }
    o.children.forEach(visit)
  }
  visit(root)
  for (const meshes of groups.values()) {
    if (meshes.length < 2) continue
    const parts = meshes.map((m) => {
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()
      if (!g.attributes.normal) g.computeVertexNormals()
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2))
      for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(name)) g.deleteAttribute(name)
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(toRoot, m.matrixWorld))
      return g
    })
    const one = new THREE.Mesh(mergeGeometries(parts), meshes[0].material)
    one.castShadow = meshes[0].castShadow
    one.receiveShadow = meshes[0].receiveShadow
    one.layers.mask = meshes[0].layers.mask
    for (const m of meshes) {
      // keep the node if other things hang from it
      if (m.children.length) m.geometry = new THREE.BufferGeometry()
      else m.removeFromParent()
    }
    root.add(one)
  }
}
