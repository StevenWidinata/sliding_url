// What's outside the foyer: a moonlit sea under moving cloud. It's drawn by the glass itself: each
// pixel works out which way you're looking through the window and paints the sky in that direction,
// so the view shifts behind the frames exactly as a far-off landscape would.
import * as THREE from 'three'
import { noiseTexture } from './pbr.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/** Where the moon stands, from the visitor. */
export const MOON = new THREE.Vector3(-0.425, 0.105, -0.896).normalize()

/** @param roof the plain sky overhead: stars and cloud only, for the glass roof */
export function skyMaterial(roof = false) {
  return new THREE.ShaderMaterial({
    defines: roof ? { ROOF: 1 } : {},
    side: THREE.DoubleSide,
    uniforms: { time: { value: 0 }, noiseMap: { value: noiseTexture() }, moon: { value: MOON } },
    vertexShader: /* glsl */ `
      varying vec3 vAt;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vAt = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float time;
      uniform sampler2D noiseMap;
      uniform vec3 moon;
      varying vec3 vAt;
      float n(vec2 p) { return textureLod(noiseMap, p, 0.0).r; }
      float fbm(vec2 p) { return 0.6 * n(p) + 0.28 * n(p * 2.7 + 0.31) + 0.12 * n(p * 7.1 + 0.73); }
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

      vec3 air(vec3 d) {
        float up = clamp(d.y, 0.0, 1.0);
        vec3 c = mix(vec3(0.030, 0.068, 0.132), vec3(0.004, 0.011, 0.034), pow(up, 0.38));
        float m = max(dot(d, moon), 0.0);
        return c + vec3(0.075, 0.115, 0.17) * pow(m, 16.0) + vec3(0.30, 0.34, 0.38) * pow(m, 320.0);
      }

      void main() {
        vec3 d = normalize(vAt - cameraPosition);
        d = normalize(vec3(d.x, d.y - 0.045, d.z)); // stand a little above the water
        vec3 c = air(d);
        if (d.y > 0.0) {
          // stars
          vec2 sp = d.xz / (d.y + 0.55) * 70.0;
          vec2 id = floor(sp);
          float h = hash(id);
          vec2 off = fract(sp) - 0.5 - (vec2(hash(id + 3.1), hash(id + 7.7)) - 0.5) * 0.7;
          float star = step(0.86, h) * smoothstep(0.13, 0.0, length(off)) * (0.35 + 0.65 * fract(h * 57.0));
          c += star * (0.75 + 0.25 * sin(time * (0.6 + h * 1.6) + h * 40.0)) * vec3(0.8, 0.88, 1.0) * smoothstep(0.02, 0.25, d.y);
          #ifndef ROOF
          // the moon, with its grey seas
          vec3 mx = normalize(cross(vec3(0.0, 1.0, 0.0), moon));
          vec2 mp = vec2(dot(d, mx), dot(d, cross(moon, mx))) / 0.050;
          float r = length(mp);
          float face = 0.78 + 0.5 * (fbm(mp * 0.09 + 0.2) - 0.45) - 0.16 * smoothstep(0.5, 0.62, fbm(mp * 0.05 + 0.6));
          c = mix(c, vec3(1.0, 0.97, 0.9) * face * 1.25, smoothstep(1.02, 0.97, r) * step(0.0, dot(d, moon)));
          #endif
          // clouds drift over it, bright on the side the moon is on
          vec2 cp = d.xz / (d.y + 0.16) * 0.085 + vec2(time * 0.0011, time * 0.0004);
          float dens = fbm(cp);
          float cover = smoothstep(0.47, 0.74, dens);
          #ifdef ROOF
          float edge = 0.35;
          #else
          float toMoon = fbm(cp + normalize(moon.xz / (moon.y + 0.16) - d.xz / (d.y + 0.16) + 1e-4) * 0.016);
          float edge = clamp((dens - toMoon) * 5.0 + 0.35, 0.0, 1.0);
          #endif
          float near = pow(max(dot(d, moon), 0.0), 5.0);
          vec3 cloud = mix(vec3(0.010, 0.021, 0.046), vec3(0.25, 0.31, 0.40), edge * (0.16 + 0.95 * near));
          c = mix(c, cloud, cover * 0.86 * smoothstep(0.0, 0.10, d.y));
          #ifndef ROOF
          // far islands on the horizon
          float a = atan(d.x, -d.z);
          float far = 0.010 + 0.045 * smoothstep(0.42, 0.75, n(vec2(a * 0.32 + 0.13, 0.37))) * (0.6 + 0.8 * n(vec2(a * 1.9, 0.71)));
          float close = 0.060 * smoothstep(0.50, 0.80, n(vec2(a * 0.27 + 0.55, 0.12))) * (0.6 + 0.8 * n(vec2(a * 2.6, 0.22)));
          c = mix(c, vec3(0.020, 0.044, 0.084), smoothstep(0.0016, 0.0, d.y - far));
          c = mix(c, vec3(0.007, 0.016, 0.032), smoothstep(0.0016, 0.0, d.y - close));
          #endif
        }
        #ifndef ROOF
        else {
          // the sea: small waves that flatten with distance and carry the moon's path
          float t = 1.0 / max(-d.y, 0.002);
          vec2 p = d.xz * t;
          float calm = 1.0 / (1.0 + t * 0.06);
          vec2 e = vec2(0.004, 0.0);
          vec2 q1 = p * vec2(0.045, 0.10) + time * vec2(0.006, 0.010);
          vec2 q2 = p.yx * vec2(0.19, 0.11) - time * vec2(0.012, 0.007);
          vec2 g = vec2(n(q1 + e.xy) - n(q1 - e.xy) + n(q2 + e.yx) - n(q2 - e.yx), n(q1 + e.yx) - n(q1 - e.yx) + n(q2 + e.xy) - n(q2 - e.xy));
          vec3 nr = normalize(vec3(g.x * 2.4 * calm, 1.0, g.y * 2.4 * calm));
          vec3 r = reflect(d, nr);
          r.y = abs(r.y);
          float fres = 0.04 + 0.96 * pow(1.0 - max(dot(-d, nr), 0.0), 4.0);
          c = mix(vec3(0.003, 0.011, 0.024), air(r), clamp(fres, 0.0, 1.0) * 0.8);
          vec2 side = vec2(dot(normalize(r.xz), normalize(moon.xz)), r.y - moon.y);
          float path = smoothstep(0.984, 1.0, side.x);
          float glint = smoothstep(0.52, 0.80, n(p * vec2(0.11, 0.31) + time * vec2(0.013, 0.021)) * 0.55 + n(p.yx * vec2(0.5, 0.23) - time * 0.017) * 0.55);
          c += vec3(0.90, 0.90, 0.84) * path * (0.05 + 1.0 * glint) * smoothstep(0.0, 0.02, -d.y + 0.012);
          c = mix(c, air(vec3(d.x, 0.0, d.z)), exp(d.y * 45.0) * 0.55);
        }
        #endif
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  })
}

/** An arched outline: straight sides from the sill to the spring line, then a half circle. */
export function archPoints(x, w, sill, spring, grow = 0, steps = 40) {
  const r = w / 2 + grow
  const pts = [new THREE.Vector2(x - r, sill - grow)]
  for (let i = 0; i <= steps; i++) {
    const a = Math.PI - (i / steps) * Math.PI
    pts.push(new THREE.Vector2(x + Math.cos(a) * r, spring + Math.sin(a) * r))
  }
  pts.push(new THREE.Vector2(x + r, sill - grow))
  return pts
}

/**
 * A tall arched window set into the facade: marble casing and sill, a deep reveal, iron glazing bars
 * and the night behind the glass. Cut `archPoints(x, w, sill, spring)` out of the wall for it.
 */
export function archWindow({ add, x, w, sill, spring, wallZ, sky, marble, iron, depth = 0.34, rows, cols = 4 }) {
  const inner = archPoints(x, w, sill, spring)
  const glassZ = wallZ - depth
  const shape = new THREE.Shape(inner)
  add(new THREE.Mesh(new THREE.ShapeGeometry(shape, 1), sky), 0, 0, glassZ - 0.02)

  // the reveal: the wall's thickness, all the way round
  const loop = [...inner, inner[0]]
  const pos = []
  for (let i = 0; i < loop.length - 1; i++) {
    const a = loop[i], b = loop[i + 1]
    pos.push(a.x, a.y, wallZ + 0.02, a.x, a.y, glassZ, b.x, b.y, wallZ + 0.02, b.x, b.y, wallZ + 0.02, a.x, a.y, glassZ, b.x, b.y, glassZ)
  }
  const reveal = new THREE.BufferGeometry()
  reveal.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  reveal.computeVertexNormals()
  const revealMat = marble.clone()
  revealMat.onBeforeCompile = marble.onBeforeCompile
  revealMat.customProgramCacheKey = marble.customProgramCacheKey
  revealMat.side = THREE.DoubleSide
  add(new THREE.Mesh(reveal, revealMat), 0, 0, 0)

  // casing in two steps, a sill and a keystone
  for (const [out, cut, d] of [[0.14, 0.004, 0.06], [0.2, 0.12, 0.12]]) {
    const ring = new THREE.Shape(archPoints(x, w, sill, spring, out))
    ring.holes.push(new THREE.Path(archPoints(x, w, sill, spring, cut)))
    const m = add(new THREE.Mesh(new THREE.ExtrudeGeometry(ring, { depth: d, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelOffset: -0.01, bevelSegments: 2, curveSegments: 1 }), marble), 0, 0, wallZ)
  }
  add(new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.1, 0.3), marble), x, sill - 0.2, wallZ + 0.13)
  const key = new THREE.CylinderGeometry(0.17, 0.11, 0.42, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 0.75)
  add(new THREE.Mesh(key, marble), x, spring + w / 2 + 0.13, wallZ + 0.09)

  // glazing bars: uprights and rails up to the spring line, a fan in the arch
  const bars = []
  const bar = (len, t, px, py, rot = 0) => bars.push(new THREE.BoxGeometry(t, len, 0.05).rotateZ(rot).translate(px, py, 0))
  for (let i = 1; i < cols; i++) bar(spring - sill, i * 2 === cols ? 0.06 : 0.03, x - w / 2 + (w * i) / cols, (sill + spring) / 2)
  for (let j = 1; j < rows; j++) bar(w, 0.03, x, sill + ((spring - sill) * j) / rows, Math.PI / 2)
  bar(w, 0.07, x, spring, Math.PI / 2)
  const R = w / 2
  for (let i = 1; i < 6; i++) {
    const a = (Math.PI * i) / 6
    bar(R * 0.62, 0.03, x + Math.cos(a) * R * 0.69, spring + Math.sin(a) * R * 0.69, a - Math.PI / 2)
  }
  bars.push(new THREE.TorusGeometry(R * 0.38, 0.018, 6, 32, Math.PI).translate(x, spring, 0))
  const flat = bars.map((g) => g.toNonIndexed())
  const mesh = add(new THREE.Mesh(mergeGeometries(flat), iron), 0, 0, glassZ + 0.05)
  mesh.castShadow = true
}

/**
 * Moonlight hanging in the air: one soft sheet of light behind each gap between the glazing bars,
 * stretched along the way the light falls.
 * @param dir the way the light travels, z pointing into the room
 */
export function moonShaft({ add, x, w, sill, spring, wallZ, dir, cols = 4, length = 5.2 }) {
  const along = dir.clone().multiplyScalar(length / dir.z)
  const pos = [], uv = [], index = []
  for (let i = 0; i < cols; i++) {
    const u = (i + 0.5) / cols
    const px = (u - 0.5) * w
    const top = spring + Math.sqrt(Math.max(0, (w / 2) ** 2 - px * px))
    const k = pos.length / 3
    for (const [y, v] of [[sill, 0], [top, 1]]) for (const t of [0, 1]) {
      pos.push(px + along.x * t, y + along.y * t, along.z * t)
      uv.push(t, v)
    }
    index.push(k, k + 1, k + 2, k + 2, k + 1, k + 3)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geo.setIndex(index)
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.AdditiveBlending,
    uniforms: { time: { value: 0 }, noiseMap: { value: noiseTexture() } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying float vY;
      void main() {
        vUv = uv;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vY = w.y;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float time;
      uniform sampler2D noiseMap;
      varying vec2 vUv;
      varying float vY;
      void main() {
        float soft = 0.06 + 0.3 * vUv.x;
        float a = smoothstep(0.0, soft, vUv.y) * smoothstep(1.0, 1.0 - soft, vUv.y) * pow(1.0 - vUv.x, 1.3) * smoothstep(0.0, 0.5, vY) * smoothstep(0.0, 0.12, vUv.x);
        a *= 0.55 + 0.9 * texture2D(noiseMap, vec2(vUv.x * 0.10 + time * 0.004, vUv.y * 0.55)).r;
        gl_FragColor = vec4(vec3(0.40, 0.58, 1.0) * a * 0.15, 1.0);
      }`,
  })
  const mesh = add(new THREE.Mesh(geo, mat), x, 0, wallZ - 0.05)
  mesh.renderOrder = 3
  return mesh
}
