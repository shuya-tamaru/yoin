import * as T from 'three'
import { light,density } from '../core/light.js'
import { dustFragment } from './dust.js'

// Store positions in the stationary plinth frame so motes detach during a drag.
export function createTrail(parent,origin,direction,radius,count=1800){
  const geometry=new T.BufferGeometry()
  const position=new T.BufferAttribute(new Float32Array(count*3),3)
  const launch=new T.BufferAttribute(new Float32Array(count*4),4)
  geometry.setAttribute('position',position)
  geometry.setAttribute('launch',launch)
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,premultipliedAlpha:true,
    uniforms:{...light,clock:{value:0}},fragmentShader:dustFragment,
    vertexShader:`
      uniform float clock;
      attribute vec4 launch;
      varying float a,heat;
      void main(){
        float t=clamp((clock-launch.w)/.76,0.,1.);
        heat=fract(float(gl_VertexID)*.618034);
        vec3 p=position+launch.xyz*(1.-exp(-4.*t));
        p.y+=.18*t*t;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=max(3.,(3.4+4.5*heat*heat)*5.6/-mv.z);
        a=launch.w>0.? (1.-smoothstep(.07,1.,t))*(.8+.2*cos(22.*t+heat*6.)) : 0.;
      }`
  })
  const points=new T.Points(geometry,material)
  points.frustumCulled=false
  points.visible=false
  points.renderOrder=3
  parent.add(points)
  let cursor=0,last=-1,carry=0
  const random=new T.Vector3(),p=new T.Vector3(),v=new T.Vector3()
  return (time,movement,drive)=>{
    carry+=Math.min(.55,movement)*540*density
    if(carry>=1){
      last=time
      while(carry>=1){
        carry--
        random.randomDirection()
        p.copy(origin).addScaledVector(random,radius)
        v.copy(direction).addScaledVector(random,.6).multiplyScalar((.14+.42*Math.random())*(.5+drive))
        position.setXYZ(cursor,p.x,p.y,p.z)
        launch.setXYZW(cursor,v.x,v.y,v.z,time)
        cursor=(cursor+1)%count
      }
      position.needsUpdate=launch.needsUpdate=true
    }
    points.visible=density>0 && time-last<.76
    material.uniforms.clock.value=time
  }
}
