import {BufferGeometry, Float32BufferAttribute} from 'three'

// Sweep a rounded square around a circle, beveling each individual lamella.
export function orbitGeometry(count = 80, lite = false) {
  const pos = [], indices = [], coord = []
  const turns = Math.PI * 2, segments = lite?32:72
  const square = n => Math.sign(n) * Math.pow(Math.abs(n), .78)
  const profile = [[.91,-1],[.94,-1]]
  const steps=lite?2:5
  for(let i=0;i<=steps;i++){
    const a = i / steps * Math.PI/2
    profile.push([.968+.032*Math.sin(a),-.56-.44*Math.cos(a)])
  }
  profile.push(...profile.slice().reverse().map(([r,v])=>[r,-v]))
  for(let k=0;k<count;k++){
    const t = turns * k/count
    const twist = t * .5 + .55
    const radius = .699 + .025*Math.sin(t*3)
    const thickness = .29 + .018*Math.sin(2*t+.45)
    for(let j=0;j<profile.length;j++){
      const [r,v] = profile[j]
      const theta = t + v * Math.PI/count * .86
      const start = pos.length/3
      for(let i=0;i<segments;i++){
        const a = turns * i / segments
        const x = square(Math.cos(a)), z = square(Math.sin(a))
        const R = radius + thickness*r*(x*Math.cos(twist)-z*Math.sin(twist))
        const Z = thickness*r*(x*Math.sin(twist)+z*Math.cos(twist))+.048*Math.sin(2*t)
        pos.push(R*Math.cos(theta), R*Math.sin(theta), Z)
        coord.push(r,v,k/count)
        if(j){
          const a0=start+i, b=start+(i+1)%segments
          indices.push(a0-segments,a0,b,a0-segments,b,b-segments)
        }
      }
    }
  }
  // The half twist shifts the seam by half of the profile at the last plate.
  const row=segments*profile.length
  for(let k=0;k<count;k++){
    const shift=k===count-1?segments/2:0
    const a=(k+1)*row-segments,b=((k+1)%count)*row
    for(let i=0;i<segments;i++){
      const n=(i+1)%segments, j=(i+shift)%segments, m=(j+1)%segments
      indices.push(a+i,b+j,b+m,a+i,b+m,a+n)
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute(pos,3))
  geo.setAttribute('layer',new Float32BufferAttribute(coord,3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  geo.rotateX(-.87)
  geo.rotateZ(.73)
  return geo
}
