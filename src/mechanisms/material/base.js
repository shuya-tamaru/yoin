import * as T from 'three'
import { light } from '../../core/light.js'
import { createTrail } from '../../particles/trail.js'

// Shared parts for the glass and iron prototypes.
export function plinth(root){
  const gold=new T.MeshStandardMaterial({color:0xe8b284,roughness:.2,metalness:.92})
  const bronze=new T.MeshStandardMaterial({color:0x706253,roughness:.43,metalness:.52})
  function drum(radius,h,y,material,sides=128,top=radius){
    const mesh=new T.Mesh(new T.CylinderGeometry(top,radius,h,sides),material)
    mesh.position.y=y+h/2
    root.add(mesh)
    return mesh
  }
  drum(.555,.047,-.047,bronze)
  drum(.556,.003,-.042,gold)
  return {gold,bronze,drum}
}
export const glow=()=>new T.MeshBasicMaterial({color:0xffac48})
export function lit(material,amount){
  material.color.copy(light.lightTint.value).multiplyScalar(amount*light.lightPower.value)
}
export function glass(options={}){
  return new T.MeshPhysicalMaterial({color:0xffffff,roughness:.03,metalness:0,transmission:1,thickness:.12,ior:1.5,
    dispersion:.5,clearcoat:1,clearcoatRoughness:.03,envMapIntensity:2.4,specularIntensity:1,
    attenuationColor:new T.Color(0xffdcb8),attenuationDistance:.7,...options})
}
export function sparks(root,radius=.02,count=1200){
  const origin=new T.Vector3(),direction=new T.Vector3()
  return {origin,direction,emit:createTrail(root,origin,direction,radius,count)}
}
export const invisible=()=>new T.MeshBasicMaterial({visible:false})
