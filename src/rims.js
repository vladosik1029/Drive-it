import * as T from 'three'

export const rimNames = ['Заводские', 'Пятиспицевые', 'Турбина', 'Многолучевые', 'Сетка', 'Моноблок']

// Replaces only the factory spokes and lug bolts. Coordinates are in the wheel's
// local frame: X is the axle, and the wheel face lies in the YZ plane.
export function customRim({ wheel, s, rim, chrome, black, trim, style }) {
  const design = Math.max(1, Math.min(5, Number(style?.rim) || 1))
  const accent = new T.MeshStandardMaterial({ color: style?.accent || '#d5d9e2', metalness: 0.72, roughness: 0.27 })
  const add = (geometry, material, x, y, z, rotationX = 0) => {
    const mesh = new T.Mesh(geometry, material)
    mesh.position.set(x, y, z)
    mesh.rotation.x = rotationX
    wheel.add(mesh)
    return mesh
  }
  const point = (r, a) => [r * Math.cos(a), r * Math.sin(a)]
  const spoke = (a, inner, outer, wi, wo, material, bend = 0, inset = 0) => {
    // A compact tapered bar, with a slight sweep to give each face depth.
    const p0 = point(inner, a - wi), p1 = point(inner, a + wi)
    const p2 = point(outer, a + wo + bend), p3 = point(outer, a - wo + bend)
    const points=[p0,p1,p2,p3]
    const positions=[],indices=[]
    const x=(material===accent?.165:.158)-inset
    for(const depth of [x,.144])for(const [y,z] of points)positions.push(s*depth,y,z)
    indices.push(0,1,2,0,2,3,4,6,5,4,7,6)
    for(let i=0;i<4;i++){const j=(i+1)%4;indices.push(i,i+4,j+4,i,j+4,j)}
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    geometry.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(16),2))
    // The local axle is mirrored for the right side. Keep the outer face visible.
    geometry.setIndex(s>0?indices.reverse():indices)
    const solid=geometry.toNonIndexed()
    solid.computeVertexNormals()
    add(solid,material,0,0,0)
  }
  if (design === 1) {
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 2 / 5
      spoke(a, 0.049, 0.264, 0.42, 0.125, rim, 0.018)
      spoke(a, 0.071, 0.229, 0.018, 0.009, accent, 0.018)
    }
  } else if (design === 2) {
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5
      spoke(a, 0.055, 0.264, 0.25, 0.158, i % 2 ? trim : rim, 0.12)
      add(new T.CylinderGeometry(0.005, 0.005, 0.12, 5), accent, s * 0.161, ...point(0.17, a), a)
    }
  } else if (design === 3) {
    for (let i = 0; i < 7; i++) {
      const a = i * Math.PI * 2 / 7
      spoke(a, 0.056, 0.264, 0.15, 0.051, rim, 0.028)
      spoke(a + 0.055, 0.06, 0.264, 0.064, 0.034, accent, 0.158)
    }
  } else if (design === 4) {
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5
      spoke(a,.058,.264,.098,.024,rim,.52)
      spoke(a,.058,.264,.098,.024,rim,-.52,.005)
      add(new T.CylinderGeometry(.004,.004,.008,8),chrome,s*.151,...point(.251,a)).rotation.z=Math.PI/2
    }
  } else {
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 2 / 5
      spoke(a, 0.052, 0.264, 0.58, 0.34, rim)
      spoke(a, 0.09, 0.21, 0.017, 0.012, accent)
    }
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5
      add(new T.CylinderGeometry(0.006, 0.006, 0.008, 8), chrome, s * 0.161, ...point(0.237, a)).rotation.z=Math.PI/2
    }
  }
  // Lug bolts sit just outside the already-built centre cap.
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * 2 / 5 + Math.PI / 5
    const [y, z] = point(0.088, a)
    add(new T.CylinderGeometry(0.008, 0.008, 0.012, 8), design === 4 ? accent : chrome, s * 0.17, y, z).rotation.z=Math.PI/2
  }
}
