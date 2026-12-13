import * as T from 'three'
import { light,lightGLSL } from '../core/light.js'
import { finiteGLSL } from '../core/finite.js'

// A seamless plain weave. The red channel stores relief, green the variations
// in thread density. Mip levels keep the fibre pattern stable in motion.
function weave(){
  const size=512, pixels=new Uint8Array(size*size*4)
  let seed=17
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)-.5
  const yarn=Array.from({length:128},random)
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const a=x>>3,b=y>>3
    const u=(x%8+.5)/8,v=(y%8+.5)/8
    const warp=Math.sin(u*Math.PI),weft=Math.sin(v*Math.PI)
    const over=(a+b)%2
    const h=over?warp*(.55+.45*weft):weft*(.55+.45*warp)
    const fuzz=random()
    const slub=yarn[a]+yarn[64+b]
    const offset=4*(x+size*y)
    pixels[offset]=T.MathUtils.clamp(36+171*h+42*fuzz,0,255)
    pixels[offset+1]=T.MathUtils.clamp(114+68*slub+53*fuzz+48*(h-.5),0,255)
    pixels[offset+2]=128
    pixels[offset+3]=255
  }
  const map=new T.DataTexture(pixels,size,size)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.anisotropy=4
  map.needsUpdate=true
  return map
}

const clothGLSL=`
  varying vec3 clothUV;
  varying float slack;
  // Each gore gathers at the collars. The angular field is periodic at the UV seam.
  float gathers(vec3 p){
    float angle=(p.x+p.z)*.5235987756;
    float t=p.y;
    float wave=sin(5.*angle+7.*t)+.48*sin(11.*angle-6.*t);
    float lines=sin(32.*angle+3.*wave)+.53*sin(47.*angle+4.*wave);
    float crossFold=sin(74.*t+2.*wave+2.*sin(8.*angle+12.*t));
    return smoothstep(0.,.08,min(t,1.-t))*(
      lines*(.11+.86*exp(-6.*min(t,1.-t)))+
      crossFold*(.14+.34*pow(abs(sin(3.*angle+4.*t)),4.)));

  }
`

export function canvasCloth(energy,pulse=null,folds=0,curtain=null){
  const threads=weave()
  const mat=new T.MeshPhysicalMaterial({
    color:0xf4ead9,roughness:.94,metalness:0,sheen:.63,sheenColor:0xffead0,
    sheenRoughness:.88,ior:1.32,side:T.DoubleSide
  })
  // Object units per metre: a quantized mesh stores scaled-down positions and
  // carries the scale on its node, so slack and relief are corrected by it.
  mat.unit={value:1}
  if(pulse)mat.defines.VOLUTE=folds
  if(curtain)mat.defines[curtain.flash?'FAN':'CURTAIN']=folds
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,light)
    if(curtain)Object.assign(shader.uniforms,curtain)
    if(pulse)shader.uniforms.pulse=pulse
    shader.uniforms.energy=energy
    shader.uniforms.threadMap={value:threads}
    shader.uniforms.unit=mat.unit
    shader.vertexShader='uniform float unit;\n'+clothGLSL+shader.vertexShader.replace(
      '#include <morphtarget_vertex>',`
      #include <morphtarget_vertex>
      clothUV=vec3(uv.x*12.,1.-uv.y,0.);
      slack=smoothstep(.01,.31,(position.y-transformed.y)*unit);
      #ifdef VOLUTE
        transformed+=normalize(objectNormal)*.0016/unit*gathers(clothUV);
      #else
        transformed+=normalize(objectNormal)*.0048/unit*gathers(clothUV)*(1.+.35*slack);
      #endif
      `)
    shader.fragmentShader=lightGLSL+finiteGLSL+'uniform sampler2D threadMap; uniform float energy,pulse,front,wind,strength,flash;\n'+clothGLSL+shader.fragmentShader
    .replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      float u=clothUV.x, v=clothUV.y;
      vec2 yarnUV=vec2(u*1.25,v*6.4);
      vec2 fibre=texture2D(threadMap,yarnUV).rg;
      float ridge=gathers(clothUV);
      float relief=.004*ridge+.00078*(fibre.x-.5);
      vec3 dpdx=dFdx(-vViewPosition),dpdy=dFdy(-vViewPosition);
      vec3 rx=cross(dpdy,normal),ry=cross(normal,dpdx);
      float det=dot(dpdx,rx);
      vec3 grad=(rx*dFdx(relief)+ry*dFdy(relief))*sign(det)/max(abs(det),1.e-9);
      vec3 perturbed=normalize(normal-grad);
      if(dot(perturbed,normalize(vViewPosition))>.015) normal=perturbed;
    `)
    .replace('#include <opaque_fragment>',`
      vec3 eye=normalize(vViewPosition);
      float incidence=clamp(abs(dot(normal,eye)),0.,1.);
      float density=1.+.35*(fibre.y-.45)+.13*ridge;
      float source=exp(-8.4*(v-.39)*(v-.39));
      #ifdef FAN
        float face=.5+.5*cos(6.2831853*float(FAN)*u/12.);
        float edging=1.-smoothstep(.003,.009,abs(v-.034));
        float hem=1.-smoothstep(.0,.012,v);
        density+=.32*(1.-face)+.7*edging+.42*hem;
        source=.15+.56*exp(-5.*(v-.66)*(v-.66))+.2*face;
        source+=flash*(.85+1.7*exp(-16.*v));
        outgoingLight*=.73+.27*face-.3*edging;
      #endif
      #ifdef CURTAIN
        float across=u/12.;
        float seam=.5+.5*cos(6.2831853*float(CURTAIN)*across);
        float path=wind>0.?across:1.-across;
        float d=front-path+.19*v;
        float surge=strength*exp(-64.*d*d);
        float stitch=max(pow(seam,58.),1.-smoothstep(.002,.009,min(v,1.-v)));
        density+=.58*stitch+.21*(1.-seam);
        source=.16+.58*exp(-5.*(v-.68)*(v-.68))+.16*seam;
        source+=surge*(.85+1.5*pow(1.-v,6.));
        outgoingLight*=.86+.12*seam-.3*stitch;
      #endif
      #ifdef VOLUTE
        float wave=exp(-385.*(v-pulse)*(v-pulse));
        float crest=.5+.5*cos(6.2831853*float(VOLUTE)*v);
        source=(.38+.36*exp(-3.*v)+.19*crest)*(gl_FrontFacing?1.:.26);
        source+=wave*energy*.68;
        density+=.32*(1.-crest);
      #endif
      float transmission=exp(-density/(.4+.78*incidence));
      float sideLight=dot(normal,normalize(vec3(-.55,.55,.6)));
      float falloff=.42+.25*sideLight+.13*ridge;
      outgoingLight*=max(.12,falloff)*(1.-.22*slack);
      vec3 amber=lightPower*pow(lightTint,vec3(1.34-.71*min(1.,source*incidence)));
      #ifdef VOLUTE
        outgoingLight*=.68+.32*crest;
      #endif
      outgoingLight+=amber*(.11+source*(3.65+.72*energy))*transmission*
                     max(.14,.72+.27*sideLight-.17*slack);
      if(nonFinite(outgoingLight)) outgoingLight=amber*source;
      #include <opaque_fragment>
    `)
  }
  return mat
}





