import * as T from './three.module.min.js'

const $ = id => document.getElementById(id)
const stage = $('art')
const renderer = new T.WebGLRenderer({alpha:true,antialias:true})
renderer.setPixelRatio(Math.min(devicePixelRatio,2))
stage.append(renderer.domElement)
stage.hidden=false
const controls=document.querySelector('.controls')
controls.hidden=false
const scene=new T.Scene()
const camera=new T.OrthographicCamera(-1,1,1,-1,.1,20)
camera.position.z=6
const cat=new T.Group(), head=new T.Group(), tail=new T.Group()
scene.add(cat)
cat.add(head,tail)
head.position.y=.424
tail.position.set(.35,-.84,-.17)
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
scene.add(new T.HemisphereLight(0xfff4ec,0xd1b6da,1.55))
const key=new T.DirectionalLight(0xfff0df,2.1)
key.position.set(-4,7,4)
scene.add(key)
const rim=new T.DirectionalLight(0xffdebf,2.3)
rim.position.set(2,3,-4)
scene.add(rim)
const paint=color=>new T.MeshStandardMaterial({color,roughness:.72})
const fur=paint(0x343344),stripe=paint(0x181423),cream=paint(0xffebcf)
const ink=paint(0x170e19)
const white=new T.MeshBasicMaterial({color:0xffffff})
const sphere=new T.SphereGeometry(1,36,24)
function oval(parent,mat,x,y,z,a,b,c){
  const mesh=new T.Mesh(sphere,mat)
  mesh.position.set(x,y,z)
  mesh.scale.set(a,b,c)
  parent.add(mesh)
  return mesh
}
function curve(parent,mat,path,radius){
  const line=new T.CatmullRomCurve3(path.map(v=>new T.Vector3(...v)))
  parent.add(new T.Mesh(new T.TubeGeometry(line,28,radius,10,false),mat))
}
const coats=[]
const ivory=paint(0xffedcf), nose=paint(0xb96459)
const whisker=new T.MeshBasicMaterial({color:0x997e63,transparent:true,opacity:.65})
const iris=paint(0xbac577)
iris.roughness=.18
// Short guard hairs follow the surface, growing down and away from the nose.
function coat(parent,x,y,z,a,b,c,kind,count){
  oval(parent,kind==='white'?ivory:kind==='ring'?stripe:fur,x,y,z,a,b,c)
  const vertices=[], tones=[], rgb=new Float32Array(count*6)
  for(let i=0;i<count;i++){
    const v=Math.random()*2-1, angle=Math.random()*Math.PI*2
    const r=Math.sqrt(1-v*v), u=r*Math.cos(angle), w=r*Math.sin(angle)
    const px=a*u,py=b*v,pz=c*w
    const len=(.018+.035*Math.random())*(kind==='white'?.48:1)
    let band=0, pale=kind==='white'?1:0
    if(kind==='face'){
      const brow=Math.abs(u)+.07*Math.sin(8*v)+.023*Math.random()
      if(v>.18)band=Math.pow(.5+.5*Math.cos(27*brow),3)*Math.min(1,(v-.18)*5)
      if(Math.abs(u)>.52&&v<.26)band=Math.pow(.5+.5*Math.cos(26*v-10*Math.abs(u)),4)
      pale=Math.max(0,Math.min(1,(-v-.25)*2+.25-Math.abs(u)*.55))
      if(Math.hypot(Math.abs(u)-.39,v-.04)<.31)pale=.7
    }else if(kind==='ring'||kind==='tail'){
      band=kind==='ring'?.83:0
    }else if(kind!=='white'){
      band=Math.pow(.5+.5*Math.sin(v*19+u*3+w),4)*.72
    }
    const dx=kind==='face'?u*.9:u*.3
    vertices.push(x+px,y+py,z+pz,
      x+px+len*(dx+Math.random()*.3-.15),y+py+len*(v*.48-.78+Math.random()*.25),z+pz+len*w*.47)
    tones.push(band,pale,(.48+Math.random()*.7)*(.68+.27*v-.21*u+.24*w))
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  const color=new T.BufferAttribute(rgb,3)
  geo.setAttribute('color',color)
  parent.add(new T.LineSegments(geo,new T.LineBasicMaterial({vertexColors:true})))
  coats.push(()=>{
    const tint=new T.Color()
    for(let i=0;i<count;i++){
      tint.copy(fur.color).lerp(stripe.color,tones[i*3]).lerp(ivory.color,tones[i*3+1]).multiplyScalar(tones[i*3+2])
      tint.toArray(rgb,i*6)
      tint.multiplyScalar(1.16).toArray(rgb,i*6+3)
    }
    color.needsUpdate=true
  })
}
oval(cat,new T.MeshBasicMaterial({color:0x532d17,transparent:true,opacity:.12}),.05,-1.035,-.55,.78,.066,.02)
const tailPath=new T.CatmullRomCurve3([
  [0,0],[.26,-.1],[.53,-.07],[.61,.09],[.56,.23]
].map(([x,y])=>new T.Vector3(x,y,0)))
for(let i=0;i<=24;i++){
  const point=tailPath.getPointAt(i/24)
  const r=.094-.022*i/24
  coat(tail,point.x,point.y,0,r,r,r,i%6<2||i>21?'ring':'tail',390)
}
coat(cat,0,-.36,-.05,.426,.66,.38,'body',14000)
coat(cat,0,-.27,.22,.285,.46,.185,'white',7000)
coat(head,0,0,0,.53,.444,.426,'face',39000)
coat(head,0,-.288,.296,.168,.099,.119,'white',2000)
const eyes=[],pupils=[],ears=[]
for(const side of [-1,1]){
  const ear=new T.Group()
  ear.position.set(.32*side,.245,-.04)
  head.add(ear)
  ears.push(ear)
  function triangle(mat,size,z){
    const shape=new T.Shape()
    shape.moveTo(-.205,-.09)
    shape.quadraticCurveTo(-.15,.17,0,.36)
    shape.quadraticCurveTo(.15,.17,.205,-.09)
    shape.closePath()
    const geo=new T.ExtrudeGeometry(shape,{depth:.06,bevelSegments:5,bevelSize:.027,bevelThickness:.045})
    const mesh=new T.Mesh(geo,mat)
    mesh.scale.setScalar(size)
    mesh.position.z=z
    ear.add(mesh)
  }
  triangle(fur,1,0)
  triangle(nose,.78,.09)
  for(let i=0;i<10;i++){
    const h=i*.014
    curve(ear,ivory,[[side*(.14-h*.32),h,.19],[side*.09,h+.03,.195],[side*.03,h+.085,.2]],.0025)
  }
  coat(cat,side*.344,-.702,-.015,.233,.317,.309,'leg',5500)
  coat(cat,side*.19,-.652,.283,.126,.344,.129,'leg',4300)
  coat(cat,side*.19,-.946,.34,.142,.098,.158,'white',2400)
  for(let k=-1;k<=1;k++)oval(cat,ivory,side*.19+k*.07,-.963,.438,.058,.067,.07)
  const eye=new T.Group()
  head.add(eye)
  eyes.push(eye)
  eye.position.set(.207*side,.016,.394)
  eye.rotation.z=side*.16
  oval(eye,ink,0,0,0,.119,.108,.055)
  oval(eye,iris,0,-.004,.014,.108,.096,.053)
  const pupil=new T.Group()
  eye.add(pupil)
  pupils.push(pupil)
  oval(pupil,ink,0,0,.053,.052,.09,.027)
  oval(pupil,white,-.027,.042,.08,.019,.015,.008)
  oval(pupil,white,.032,-.036,.078,.007,.007,.005)
  coat(head,.091*side,-.173,.414,.121,.094,.091,'white',2200)
  for(let j=-2;j<=2;j++){
    const y=-.184+j*.018
    oval(head,stripe,(.114+.009*(j%2))*side,y,.51,.006,.005,.003)
    curve(head,whisker,[[.126*side,y,.51],[.36*side,y+.043*j+.02,.52],[(.7-.029*j*j)*side,y+.096*j-.023,.42]],.0024)
  }
  curve(head,ink,[[0,-.146,.517],[0,-.207,.514],[.054*side,-.231,.497],[.112*side,-.218,.49]],.005)
}
oval(head,nose,0,-.121,.496,.072,.039,.042)
for(const side of [-1,1])oval(head,ink,.041*side,-.127,.528,.013,.007,.008)
const heartShape=new T.Shape()
heartShape.moveTo(0,0)
heartShape.bezierCurveTo(-.5,.4,-1.4,1.05,-.73,1.56)
heartShape.bezierCurveTo(-.42,1.8,-.1,1.62,0,1.37)
heartShape.bezierCurveTo(.1,1.62,.42,1.8,.73,1.56)
heartShape.bezierCurveTo(1.4,1.05,.5,.4,0,0)
const heart=new T.Mesh(new T.ShapeGeometry(heartShape),new T.MeshBasicMaterial({color:0xff4233}))
scene.add(heart)
const palettes=[[0x393746,0x171424],[0xd9914c,0x763719],[0x9798ac,0x505265],[0xffe0bd,0xb67953]]
let seed=0,lookX=0,lookY=0,pet=-5000,held=false
function generate(){
  seed=(seed+1)%palettes.length
  fur.color.setHex(palettes[seed][0])
  stripe.color.setHex(palettes[seed][1])
  coats.forEach(update=>update())
  draw()
}
function draw(){
  const now=performance.now(), t=reduced?0:now/1000
  const age=(now-pet)/1000
  const happy=held||age<.7
  head.rotation.set(-lookY*.21,lookX*.38,happy?.15:.04*Math.sin(t*1.4))
  head.position.y=.424+.015*Math.sin(t*2)
  for(const [i,eye] of eyes.entries()){
    eye.scale.y=happy?.12:Math.min(1,.055+Math.abs(Math.sin(t*.84+1))*16)
    pupils[i].position.set(lookX*.023,lookY*.01,0)
    ears[i].rotation.z=(i?1:-1)*(-.4+(happy?.13*Math.sin(t*14):0))
  }
  tail.rotation.z=-.045+.055*Math.sin(t*2)
  heart.visible=happy||age<1.25
  heart.position.set(.04,.945+(reduced?0:Math.min(1,age)*.08),.8)
  heart.scale.setScalar(.084)
  renderer.render(scene,camera)
}
function resize(){
  const w=stage.clientWidth,h=stage.clientHeight
  const unit=1.24/Math.min(w,h)
  Object.assign(camera,{left:-w*unit,right:w*unit,top:h*unit,bottom:-h*unit})
  camera.updateProjectionMatrix()
  renderer.setSize(w,h)
  draw()
}
generate()
new ResizeObserver(resize).observe(stage)
function follow(e){
  const r=stage.getBoundingClientRect()
  lookX=T.MathUtils.clamp((e.clientX-r.left)/r.width*2-1,-1,1)
  lookY=T.MathUtils.clamp(1-(e.clientY-r.top)/r.height*2,-1,1)
  if(held)pet=performance.now()
  draw()
}
stage.onpointerdown=e=>{
  if(!e.isPrimary)return
  stage.setPointerCapture(e.pointerId)
  held=true
  follow(e)
}
stage.onpointermove=follow
function release(){
  held=false
  lookX=lookY=0
  draw()
  if(reduced)setTimeout(draw,1300)
}
stage.onlostpointercapture=stage.onpointercancel=stage.onpointerup=release
stage.onpointerleave=()=>{if(!held)release()}
stage.onclick=e=>{
  if(!e.detail){pet=performance.now();release()}
}
$('new').onclick=generate
if(!reduced)renderer.setAnimationLoop(draw)
$('save').onclick=()=>{
  const poster=document.createElement('canvas')
  poster.width=1080
  poster.height=1350
  const ctx=poster.getContext('2d')
  ctx.fillStyle='#f6f3ea'
  ctx.fillRect(0,0,1080,1350)
  const ratio=renderer.getPixelRatio()
  try{
    renderer.setPixelRatio(1)
    renderer.setSize(1080,1080,false)
    Object.assign(camera,{left:-1.24,right:1.24,top:1.24,bottom:-1.24})
    camera.updateProjectionMatrix()
    draw()
    ctx.drawImage(renderer.domElement,0,120)
  }finally{
    renderer.setPixelRatio(ratio)
    resize()
  }
  ctx.fillStyle='#211e1b'
  ctx.font='italic 66px Georgia'
  ctx.fillText('Emre Kayık',60,1270)
  ctx.textAlign='right'
  ctx.font='26px monospace'
  ctx.fillText('emrekayik.github.io/me',1020,1270)
  const link=document.createElement('a')
  link.href=poster.toDataURL()
  link.download='kedi-'+seed+'.png'
  link.click()
}
