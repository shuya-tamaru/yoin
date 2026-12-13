import * as T from 'three'
import { light,lightGLSL } from '../core/light.js'

export function createDust(count=3000,mode='rise'){
  const geometry=new T.BufferGeometry()
  const seed=Float32Array.from({length:count*6},()=>Math.random())
  geometry.setAttribute('position',new T.BufferAttribute(seed,3))
  const material=new T.ShaderMaterial({transparent:true,depthWrite:false,premultipliedAlpha:true,
    defines:mode==='mouth'?{MOUTH:1}:{},
    uniforms:{...light,age:{value:10},force:{value:0}},
    vertexShader:`uniform float age,force; varying float a,heat;
    #ifdef MOUTH
      attribute vec4 launch;
    #endif
    void main(){
      vec3 r=position;
      heat=fract(41.39*r.x+6.78*r.z);
      #ifdef MOUTH
        float life=max(0.,age-launch.w);
        float speed=fract(127.37*r.y+72.46*r.z);
        float t=clamp(life/(.78+.78*fract(r.x*99.34)),0.,1.);
        // Fast initial jet, then coast to the original range and fade.
        float impulse=1.-smoothstep(.035,.22,life);
        float travel=(1.-.6*exp(-13.*life)-.4*exp(-4.*life))*(.14+.55*speed)*sqrt(force);
        float angle=6.283185*r.z;
        float fan=travel*(.12+.39*r.y)*(1.-.78*impulse);
        vec3 pos=launch.xyz+vec3(travel,fan*cos(angle),fan*sin(angle));
        pos.y+=t*t*(.24+.40*speed);
        pos.z+=.055*sin(t*7.+angle)*t;
        a=smoothstep(0.,.009,life)*(1.-smoothstep(.16,1.,t))*
          (.62+.38*sin(28.*life+angle))*force*.83*(1.+.24*impulse);
      #else
        float t=clamp((age-r.x*.62)/(1.25+.78*fract(r.z*76.13)),0.,1.);
        float spread=fract(123.71*r.y+29.4*r.x);
        float angle=6.283*r.z+4.7*t;
        float radius=.042*sqrt(spread)+pow(t,.74)*(.08+.65*spread*spread);
        float h=(1.-pow(1.-t,1.75))*(.24+.63*r.y)*sqrt(force);
        vec3 pos=vec3(radius*cos(angle)+.145*sin(t*12.)*sqrt(t),h,radius*sin(angle));
        a=smoothstep(0.,.12,t)*(1.-smoothstep(.36,1.,t))*(.6+.4*sin(age*18.+r.z*48.))*force;
      #endif
      vec4 mv=modelViewMatrix*vec4(pos,1.);
      gl_Position=projectionMatrix*mv;
      gl_PointSize=max(2.8,(2.8+4.6*pow(heat,5.))*5.6/(-mv.z));
    }`,
    fragmentShader:dustFragment})
  const points=new T.Points(geometry,material)
  points.userData.burstSize=count
  geometry.setDrawRange(0,count)
  points.frustumCulled=false
  points.renderOrder=3
  return points
}

export const dustFragment=lightGLSL+`varying float a,heat;void main(){
      vec2 xy=2.*gl_PointCoord-1.;
      float r2=dot(xy,xy);
      if(r2>=1. || a<=0.) discard;
      float opacity=a*(1.-smoothstep(.025,.92,r2))*exp(-6.8*r2);
      vec3 fire=lightPower*pow(lightTint,vec3(1.4-.65*heat));
      // Premultiplied coverage bounds the radiance of coincident motes.
      float coverage=clamp((.38+.62*heat)*opacity,0.,1.);
      gl_FragColor=vec4(fire*5.8*coverage,coverage*min(1.,lightPower*3.));
    }`
