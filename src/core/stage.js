import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { moonlight } from './light.js'

import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { CopyShader } from 'three/addons/shaders/CopyShader.js'
import { finiteGLSL } from './finite.js'

// Average display colours, not HDR radiance: one hot pixel cannot leave a
// bright streak. Keep history in the composer's unused single-sample target.
class StableOutput extends OutputPass{
  constructor(){
    super()
    this.history=false
    this.smooth=false
    Object.assign(this.material,{
      depthTest:false,depthWrite:false,
      blendSrc:T.ConstantAlphaFactor,blendDst:T.OneMinusConstantAlphaFactor
    })
    // Clean the scene radiance before tone mapping, so a stray NaN neither
    // reaches the screen nor stays in the smoothed history. Bit tests need GLSL3.
    const m=this.material
    const read='gl_FragColor = texture2D( tDiffuse, vUv );'
    if(!m.fragmentShader.includes(read))throw new Error('OutputShader changed')
    m.glslVersion=T.GLSL3
    m.vertexShader=m.vertexShader.replace(/\battribute\b/g,'in').replace(/\bvarying\b/g,'out')
    m.fragmentShader=m.fragmentShader.replace('varying vec2 vUv;','in vec2 vUv;\nout highp vec4 fragColor;'+finiteGLSL)
      .replace(read,'gl_FragColor = max( finite( texture( tDiffuse, vUv ) ), vec4( 0. ) );')
      .replaceAll('gl_FragColor','fragColor')
  }
  setSize(){this.history=false}
  render(renderer,write,read,dt){
    const blend=this.smooth&&this.history&&dt>0&&dt<.1
    this.material.blending=blend?T.CustomBlending:T.NoBlending
    this.material.blendAlpha=1-Math.exp(-dt/.032)
    const clear=renderer.autoClear
    renderer.autoClear=false
    try{
      super.render(renderer,write,read)
      this.history=this.smooth
    }finally{
      renderer.autoClear=clear
    }
  }
}

export function createComposer(renderer,scene,camera){
  const composer=new EffectComposer(renderer)
  composer.readBuffer.samples=2
  const bloom=new UnrealBloomPass(renderer.getSize(new T.Vector2()),.77,.35,1.48)
  configureBloom(bloom)
  const output=new StableOutput()
  const present=new ShaderPass(CopyShader)
  composer.setOverviewPlayback=enabled=>{
    output.smooth=enabled
    present.enabled=output.needsSwap=enabled
    bloom.strength=enabled ? .39 : .77
  }
  composer.setOverviewPlayback(false)
  composer.addPass(new RenderPass(scene,camera))
  composer.addPass(bloom)
  composer.addPass(output)
  // Two swaps restore the MSAA target for the next scene render.
  composer.addPass(present)
  return composer
}

export function createStage(canvas){
  const renderer=new T.WebGLRenderer({canvas,powerPreference:'high-performance'})
  const sharpest=Math.min(1.6,devicePixelRatio)
  const softest=Math.min(1,sharpest)
  let ratio=sharpest
  renderer.setPixelRatio(ratio)
  renderer.toneMapping=T.ACESFilmicToneMapping
  const scene=new T.Scene()
  const pmrem=new T.PMREMGenerator(renderer)
  const room=new RoomEnvironment()
  scene.environment=pmrem.fromScene(room,.035).texture
  scene.environmentIntensity=.29
  room.dispose()
  pmrem.dispose()
  const camera=new T.PerspectiveCamera(19,1,.02,40)
  const backdrop=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    depthWrite:false,depthTest:false,
    uniforms:{moonlight},
    vertexShader:`varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 v;
    uniform float moonlight;
    void main(){
      vec2 d=(v-vec2(.5,.49))*vec2(1.35,1.);
      vec3 col=vec3(.004,.006,.012)+vec3(.021,.036,.060)*exp(-5.*dot(d,d));
      vec2 floorUV=(v-vec2(.5,.20))*vec2(3.4,10.);
      col+=mix(vec3(.060,.029,.009),vec3(.012,.026,.055),moonlight)*exp(-dot(floorUV,floorUV));
      vec2 sky=(v-vec2(.62,.79))*vec2(1.8,2.6);
      col+=moonlight*vec3(.022,.033,.059)*exp(-dot(sky,sky));
      gl_FragColor=vec4(col,1.);
    }`
  }))
  backdrop.frustumCulled=false
  backdrop.renderOrder=-100
  scene.add(backdrop)
  const composer=createComposer(renderer,scene,camera)
  function resize(){
    renderer.setSize(innerWidth,innerHeight,false)
    composer.setSize(innerWidth,innerHeight)
    camera.aspect=innerWidth/innerHeight
    camera.updateProjectionMatrix()
  }
  resize()
  window.addEventListener('resize',resize)
  scene.add(new T.HemisphereLight(0xe3f1ff,0xffc38e,.16))
  const sunset=new T.Color(0xffc083),moon=new T.Color(0xd2e6ff)
  const rim=new T.DirectionalLight(sunset,1.22)
  rim.position.set(2,1,-1)
  scene.add(rim)
  const key=new T.DirectionalLight(0xc9e4ff,.54)
  key.position.set(-3,4,2)
  scene.add(key)
  // When frames run long, step the resolution down (never below 1x) until it keeps up.
  // Only downward, so the canvas never oscillates between sizes.
  let warmup=2.5,span=0,frames=0
  function govern(dt){
    rim.color.lerpColors(sunset,moon,moonlight.value)
    if(dt<=0 || dt>.25 || document.hidden)return
    if(warmup>0){warmup-=dt;return}
    span+=dt
    frames++
    if(span<2)return
    const average=span/frames
    span=frames=0
    if(average>1/45 && ratio>softest){
      ratio=Math.max(softest,ratio-.2)
      renderer.setPixelRatio(ratio)
      composer.setPixelRatio(ratio)
      warmup=1
    }
  }
  return {renderer,scene,camera,composer,govern}
}

function configureBloom(bloom){
  bloom.highPassUniforms.smoothWidth.value=1.32
  // Keep invalid highlights on grazing triangles out of the entire blur pyramid.
  const highPass=bloom.materialHighPassFilter
  highPass.fragmentShader=highPass.fragmentShader.replace('void main',finiteGLSL+'void main').replace('float v = luminance',`
    texel=max(finite(texel),vec4(0.));
    float peak=max(texel.r,max(texel.g,texel.b));
    if(peak>3.)texel.rgb*=(3.+3.*(1.-exp(-(peak-3.)/3.)))/peak;
    float v = luminance`)
  // Let the blur fall off before the last sample on each axis, so isolated
  // bright motes do not reveal the rectangular support of the bloom kernel.
  for(const pass of bloom.separableBlurMaterials){
    const weights=pass.uniforms.gaussianCoefficients.value
    const sigma=weights.length/3.15
    for(let i=0;i<weights.length;i++) weights[i]=Math.exp(-.5*(i/sigma)**2)
  }
}
