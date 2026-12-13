import * as T from 'three'

// Paint directly onto the bell's UVs. The second, smaller fish swims back
// across the first, leaving a pocket of clear glass through the middle.
function paint(width,height,draw){
  if(typeof document==='undefined')return null
  const canvas=document.createElement('canvas')
  canvas.width=width
  canvas.height=height
  draw(canvas.getContext('2d'))
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}

export function goldfish(){
  return paint(2048,768,c=>{
    function brush(d,color){
      c.fillStyle=color
      c.fill(new Path2D(d))
    }
    function fish(x,y,scale,angle){
      c.save()
      c.translate(x,y)
      c.rotate(angle)
      c.scale(scale,Math.abs(scale))
      // Splayed, translucent caudal fins and dry-brush streaks.
      brush('M32 1C86 -9 76 -72 159 -62C109 -48 143 9 32 5','#fffdf4b0')
      brush('M36 3C99 -5 103 45 155 40C111 79 64 44 36 3','#fffdf493')
      brush('M44 5Q90 2 119 38Q77 21 44 5M49 0Q106 -51 125 -49Q105 -47 91 -16','#ffffff')
      brush('M-32 -18C-11 -64 28 -44 38 -14Q16 -26 11 -12M-33 22Q-35 57 13 60L-5 21','#ffffffab')
      const ink=c.createLinearGradient(-70,-30,30,41)
      ink.addColorStop(0,'#ffffff')
      ink.addColorStop(.4,'#f3f7ffbd')
      ink.addColorStop(1,'#ffffff57')
      brush('M-70 -3C-63 -40 -10 -50 23 -22Q46 -3 67 -3C26 17 21 42 -29 33Q-66 31 -70 -3',ink)
      brush('M-42 -29Q-13 -44 11 -26Q-9 -25 -20 -8Q-33 -11 -42 -29M-26 27Q-4 26 2 16L17 19Q0 34 -26 27','#fff3d8')
      brush('M-8 2Q14 -5 30 27Q1 21 -8 2','#ffffff')
      for(const [r,color] of [[8,'#ffde95'],[5,'#271a19'],[2,'#ffffff']]){
        c.fillStyle=color
        c.beginPath()
        c.arc(-51,-8,r,0,2*Math.PI)
        c.fill()
      }
      c.restore()
    }
    // SphereGeometry faces +Z at one quarter of the azimuth.
    fish(421,409,.97,-.42)
    fish(593,579,-.85,-.15)
    for(const [x,y,r] of [[302,341,13],[327,304,7],[314,275,4],[708,492,12],[685,460,6],[551,330,5],[429,574,9]]){
      c.beginPath()
      c.arc(x,y,r,0,2*Math.PI)
      c.strokeStyle='#edfcff'
      c.lineWidth=3
      c.stroke()
    }
    for(const [x,y,r] of [[634,380,110],[388,637,137],[265,530,88]]){
      for(let i=1;i<=3;i++){
        c.beginPath()
        c.ellipse(x,y,r*i/3,10*i,-.16,.1*i,2*Math.PI-.33*i)
        c.lineWidth=3.6-i*.5
        c.strokeStyle=i===2?'#ffffffbd':'#ffffff77'
        c.stroke()
      }
    }
  })
}

export function washi(){
  return paint(256,720,c=>{
    const sky=c.createLinearGradient(0,0,0,720)
    sky.addColorStop(0,'#fff6da')
    sky.addColorStop(.5,'#fffcef')
    sky.addColorStop(1,'#e8d3b1')
    c.fillStyle=sky
    c.fillRect(0,0,256,720)
    c.fillStyle='#c48849'
    c.beginPath()
    c.arc(144,395,43,0,2*Math.PI)
    c.fill()
    for(let i=0;i<7;i++)for(let j=-1;j<4;j++){
      const x=j*104+(i%2)*52,y=594+i*28
      c.strokeStyle='#fff8dd'
      c.lineWidth=4
      for(let r=6;r<54;r+=10){
        c.beginPath()
        c.arc(x,y,r,Math.PI,2*Math.PI)
        c.stroke()
      }
      c.fillStyle='#a87746'
      c.fillRect(x-52,y,104,28)
    }
    c.fillStyle='#a0542760'
    for(let i=0;i<6000;i++)c.fillRect(Math.random()*256,Math.random()*720,.65,2)
    c.fillStyle='#a32718'
    c.fillRect(119,0,18,38)
    c.beginPath()
    c.arc(128,42,13,0,2*Math.PI)
    c.fill()
  })
}
