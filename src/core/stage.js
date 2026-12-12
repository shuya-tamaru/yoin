import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'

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
    vertexShader:`varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 v;
    void main(){
      vec2 d=(v-vec2(.5,.49))*vec2(1.35,1.);
      vec3 col=vec3(.004,.006,.012)+vec3(.021,.036,.060)*exp(-5.*dot(d,d));
      vec2 floorUV=(v-vec2(.5,.20))*vec2(3.4,10.);
      col+=vec3(.060,.029,.009)*exp(-dot(floorUV,floorUV));
      gl_FragColor=vec4(col,1.);
    }`
  }))
  backdrop.frustumCulled=false
  backdrop.renderOrder=-100
  scene.add(backdrop)
  const composer=new EffectComposer(renderer)
  composer.renderTarget2.samples=2
  const bloom=new UnrealBloomPass(new T.Vector2(innerWidth,innerHeight),1.48,.42,2.12)
  // Keep invalid highlights on grazing triangles out of the entire blur pyramid.
  const highPass=bloom.materialHighPassFilter
  highPass.fragmentShader=highPass.fragmentShader.replace('float v = luminance',`
    if(any(isnan(texel)) || any(isinf(texel))) texel=vec4(0.);
    texel.rgb=min(texel.rgb,vec3(48.));
    float v = luminance`)
  // Let the blur fall off before the last sample on each axis, so isolated
  // bright motes do not reveal the rectangular support of the bloom kernel.
  for(const pass of bloom.separableBlurMaterials){
    const weights=pass.uniforms.gaussianCoefficients.value
    const sigma=weights.length/3.15
    for(let i=0;i<weights.length;i++) weights[i]=Math.exp(-.5*(i/sigma)**2)
  }
  composer.addPass(new RenderPass(scene,camera))
  composer.addPass(bloom)
  composer.addPass(new OutputPass())
  composer.setPixelRatio(ratio)
  function resize(){
    renderer.setSize(innerWidth,innerHeight,false)
    composer.setSize(innerWidth,innerHeight)
    camera.aspect=innerWidth/innerHeight
    camera.updateProjectionMatrix()
  }
  resize()
  window.addEventListener('resize',resize)
  scene.add(new T.HemisphereLight(0xe3f1ff,0xffc38e,.16))
  for(const [x,y,z,color,power] of [[-3,4,2,0xc9e4ff,.54],[2,1,-1,0xffc083,1.22]]){
    const light=new T.DirectionalLight(color,power)
    light.position.set(x,y,z)
    scene.add(light)
  }
  // When frames run long, step the resolution down (never below 1x) until it keeps up.
  // Only downward, so the canvas never oscillates between sizes.
  let warmup=2.5,span=0,frames=0
  function govern(dt){
    if(dt>.25 || document.hidden)return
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
