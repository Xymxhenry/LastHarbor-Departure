import { M1_WORLD } from './campaign-layout.mjs'
import { CH2_SAFE_ZONES } from './campaign-ch2-layout.mjs'
import { mapView, isDoor, isBarrier, distance, clamp } from './campaign-map-routing.mjs'

const minX=Math.min(...M1_WORLD.sectors.map(s=>s.bounds.minX))-1
const minZ=Math.min(...M1_WORLD.sectors.map(s=>s.bounds.minZ))-1
const width=Math.max(...M1_WORLD.sectors.map(s=>s.bounds.maxX))+1-minX
const height=Math.max(...M1_WORLD.sectors.map(s=>s.bounds.maxZ))+1-minZ
const ink='#0b1215',amber='#ffbc55',green='#69e1ab',white='#fffaf0'
const color={facility:'#b4cad6',supply:'#89ccff',shelter:green,objective:amber}
function atlas(doc,density){
  const canvas=doc.createElement('canvas')
  canvas.width=width*density;canvas.height=height*density
  const ctx=canvas.getContext('2d')
  ctx.setTransform(density,0,0,density,-minX*density,-minZ*density)
  return ctx
}
function chartPath(ctx,sector) {
  ctx.beginPath()
  for(const [x,z] of sector.footprint)ctx.lineTo(x,z)
  ctx.closePath()
}
function footprint(ctx,{min,max}){
  const w=Math.max(.28,max.x-min.x),h=Math.max(.28,max.z-min.z)
  ctx.fillRect(min.x,min.z,w,h)
  if(w*h>1.5)ctx.strokeRect(min.x,min.z,w,h)
}
function drawTerrain(ctx,boxes,count) {
  ctx.clearRect(minX,minZ,width,height)
  for(const sector of M1_WORLD.sectors.slice(0,count)) {
    ctx.save();chartPath(ctx,sector)
    ctx.fillStyle='#23333a';ctx.fill()
    ctx.lineWidth=.6;ctx.strokeStyle='#9bacac';ctx.stroke()
    ctx.clip()
    ctx.lineWidth=.18;ctx.strokeStyle='#35454c';ctx.beginPath()
    for(let x=minX+1;x<minX+width;x+=10){ctx.moveTo(x,minZ);ctx.lineTo(x,minZ+height)}
    for(let z=minZ+1;z<minZ+height;z+=10){ctx.moveTo(minX,z);ctx.lineTo(minX+width,z)}
    ctx.stroke()
    const b=sector.bounds
    ctx.lineWidth=.2;ctx.strokeStyle='#869395'
    for(const box of boxes) {
      if(box.min.x>b.maxX||box.max.x<b.minX||box.min.z>b.maxZ||box.max.z<b.minZ||!isBarrier(box)||isDoor(box))continue
      ctx.fillStyle=box.surface==='wood'?'#6d7067':'#596970'
      footprint(ctx,box)
    }
    if(sector.chapterId==='CH2'){
      ctx.strokeStyle='#aebdba';ctx.lineWidth=.22
      for(const {bounds:s} of CH2_SAFE_ZONES)ctx.strokeRect(s.minX,s.minZ,s.maxX-s.minX,s.maxZ-s.minZ)
    }
    ctx.restore()
  }
}

function marker(ctx,kind,x,y,size) {
  const c=color[kind]
  ctx.save();ctx.translate(x,y);ctx.strokeStyle=ink;ctx.lineWidth=2;ctx.fillStyle=c
  ctx.beginPath()
  if(kind==='objective'){
    ctx.moveTo(0,-size);ctx.lineTo(size,0);ctx.lineTo(0,size);ctx.lineTo(-size,0)
  }else if(kind==='shelter'){
    ctx.moveTo(-size,-1);ctx.lineTo(0,-size);ctx.lineTo(size,-1);ctx.lineTo(size,size);ctx.lineTo(-size,size)
  }else if(kind==='supply')ctx.rect(-size,-size,2*size,2*size)
  else ctx.arc(0,0,size*.72,0,2*Math.PI)
  ctx.closePath();ctx.stroke();ctx.fill()
  ctx.fillStyle=ink
  if(kind==='objective')ctx.fillRect(-2,-2,4,4)
  if(kind==='shelter')ctx.fillRect(-size*.3,0,size*.6,size)
  if(kind==='supply'){
    ctx.fillRect(-1,-size*.7,2,size*1.4)
    ctx.fillRect(-size*.7,-1,size*1.4,2)
  }
  ctx.restore()
}
function drawPlayer(ctx,p,forward) {
  ctx.save();ctx.translate(p.x,p.y);ctx.rotate(Math.atan2(forward.x,-forward.z))
  ctx.fillStyle='rgba(207,237,241,.16)'
  ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,34,-2.16,-.98);ctx.fill()
  ctx.beginPath();ctx.moveTo(0,-10);ctx.lineTo(7,7);ctx.lineTo(0,4);ctx.lineTo(-7,7);ctx.closePath()
  ctx.lineWidth=3;ctx.strokeStyle=ink;ctx.stroke();ctx.fillStyle=white;ctx.fill()
  ctx.restore()
}
function guide(ctx,w,h,scale,full){
  const length=[1,2,5,10,20,50,100].find(v=>v*scale>=(full?55:20))||100
  ctx.save();ctx.strokeStyle='#bfcaca';ctx.lineWidth=1;ctx.beginPath()
  ctx.moveTo(10,h-15);ctx.lineTo(10,h-11);ctx.lineTo(10+length*scale,h-11);ctx.lineTo(10+length*scale,h-15);ctx.stroke()
  ctx.font='bold 11px monospace';ctx.fillStyle=white;ctx.shadowColor=ink;ctx.shadowBlur=3
  ctx.fillText(length+' m',10,h-18)
  ctx.fillText('N',11,28);ctx.beginPath();ctx.moveTo(14,5);ctx.lineTo(18,16);ctx.lineTo(14,14);ctx.lineTo(10,16);ctx.fill()
  ctx.restore()
}
function drawCoordinates(ctx,view,w,h,scale) {
  const corner=view.world({x:0,y:0}),step=[5,10,20,50,100].find(v=>v*scale>78)||200
  ctx.save();ctx.font='11px monospace';ctx.fillStyle='#91a3a9'
  ctx.textAlign='center'
  for(let x=Math.ceil(corner.x/step)*step;x<corner.x+w/scale;x+=step){
    const col=view.screen({x,z:0}).x
    if(col<40||col>w-25)continue
    ctx.fillRect(col,0,1,4);ctx.fillText(x,col,17)
  }
  ctx.textAlign='right'
  for(let z=Math.ceil(corner.z/step)*step;z<corner.z+h/scale;z+=step){
    const row=view.screen({x:0,z}).y
    if(row<25||row>h-15)continue
    ctx.fillRect(w-5,row,5,1);ctx.fillText(z,w-9,row+4)
  }
  ctx.restore()
}
function label(ctx,w,h,placed,p,name,c) {
  const width=ctx.measureText(name).width+10,height=20
  for(const [x,y] of [[p.x+10,p.y-10],[p.x-10-width,p.y-10],[p.x-width/2,p.y+12],[p.x-width/2,p.y-32]]){
    if(x<6||y<6||x+width>w-6||y+height>h-6)continue
    if(placed.some(b=>x<b.right&&x+width>b.x&&y<b.bottom&&y+height>b.y))continue
    placed.push({x,y,right:x+width,bottom:y+height})
    ctx.fillStyle='rgba(7,14,17,.92)';ctx.fillRect(x,y,width,height)
    ctx.fillStyle=c;ctx.fillText(name,x+5,y+14)
    break
  }
}

// Reuse one ground plan and a lower-resolution exploration mask. The visible
// canvas clips both to the viewport before drawing live doors and vector marks.
export function createMapChart(doc,boxes) {
  const terrain=atlas(doc,4),fog=atlas(doc,1)
  let last=null,count=0,doors=[],size=0
  function reset() {
    last=null;count=0
    fog.globalCompositeOperation='source-over';fog.clearRect(minX,minZ,width,height)
    fog.fillStyle='rgba(6,14,18,.47)';fog.fillRect(minX,minZ,width,height)
    fog.beginPath();fog.strokeStyle='rgba(6,14,18,.15)';fog.lineWidth=.4
    for(let x=minX-height;x<minX+width;x+=3){fog.moveTo(x,minZ);fog.lineTo(x+height,minZ+height)}
    fog.stroke()
    fog.globalCompositeOperation='destination-out'
  }
  reset()
  function reveal(player,area) {
    if(count!==area||size!==boxes.length){
      count=area;size=boxes.length;drawTerrain(terrain,boxes,count)
      const sectors=M1_WORLD.sectors.slice(0,count)
      doors=boxes.filter(box=>isDoor(box)&&sectors.some(({bounds:b})=>
        box.min.x<=b.maxX&&box.max.x>=b.minX&&box.min.z<=b.maxZ&&box.max.z>=b.minZ))
    }
    if(!last||distance(last,player)>2){
      last={x:player.x,z:player.z}
      fog.beginPath();fog.arc(player.x,player.z,17,0,Math.PI*2);fog.fillStyle='#000';fog.fill()
    }
  }
  function draw(canvas,{center,scale,player,forward,objective,landmarks,points,full=false}){
    const {clientWidth:w,clientHeight:h}=canvas
    if(!w||!h)return
    const dpi=clamp(doc.defaultView.devicePixelRatio||1,1,full?2:1.5)
    if(canvas.width!==Math.round(w*dpi))canvas.width=Math.round(w*dpi)
    if(canvas.height!==Math.round(h*dpi))canvas.height=Math.round(h*dpi)
    const ctx=canvas.getContext('2d'),view=mapView(center,scale,w,h)
    ctx.setTransform(dpi,0,0,dpi,0,0)
    ctx.fillStyle='#0c161b';ctx.fillRect(0,0,w,h)
    ctx.save()
    ctx.translate(w/2-center.x*scale,h/2-center.z*scale);ctx.scale(scale,scale)
    ctx.imageSmoothingEnabled=scale<=4
    ctx.drawImage(terrain.canvas,minX,minZ,width,height)
    ctx.imageSmoothingEnabled=true;ctx.lineWidth=.35
    for(const box of doors)if(isBarrier(box)){
      ctx.fillStyle=ctx.strokeStyle=box.tag.startsWith('ch2.safe.')&&box.min.y>1.33?green:'#fb866b'
      footprint(ctx,box)
    }
    ctx.drawImage(fog.canvas,minX,minZ,width,height)
    if(points.length){
      ctx.beginPath();ctx.lineJoin='round';ctx.lineCap='round'
      for(const p of points)ctx.lineTo(p.x,p.z)
      ctx.strokeStyle='rgba(13,12,8,.75)';ctx.lineWidth=4.5/scale;ctx.stroke()
      ctx.strokeStyle=amber;ctx.lineWidth=2/scale;ctx.stroke()
    }
    ctx.restore()
    const p=view.screen(player),placed=[{x:p.x-10,y:p.y-10,right:p.x+10,bottom:p.y+10}]
    const visible=landmarks.filter(item=>!objective?.target||distance(item.position,objective.target)>1.3)
    ctx.font='600 12px system-ui,sans-serif'
    if(objective?.target){
      const q=view.screen(objective.target)
      // Keep distant bearings separate from the path. This rim chevron
      // points toward the objective even when the route bends away from it.
      const dx=q.x-w/2,dy=q.y-h/2,k=Math.max(Math.abs(dx)/(w/2-9),Math.abs(dy)/(h/2-9))
      if(!full&&k>1){
        ctx.save();ctx.translate(w/2+dx/k,h/2+dy/k);ctx.rotate(Math.atan2(dx,-dy))
        ctx.fillStyle=amber;ctx.strokeStyle=ink;ctx.lineWidth=2;ctx.beginPath()
        ctx.moveTo(0,-6);ctx.lineTo(6,3);ctx.lineTo(0,1);ctx.lineTo(-6,3);ctx.closePath()
        ctx.stroke();ctx.fill();ctx.restore()
      }else marker(ctx,'objective',q.x,q.y,full?9:7)
      if(full)label(ctx,w,h,placed,q,objective.title,amber)
    }
    for(const item of visible){
      const q=view.screen(item.position)
      if(q.x<0||q.x>w||q.y<0||q.y>h)continue
      marker(ctx,item.kind,q.x,q.y,full?6:5)
      if(full)label(ctx,w,h,placed,q,item.title+(item.cooldown?' · '+item.cooldown+' s':''),color[item.kind])
    }
    drawPlayer(ctx,p,forward)
    if(full)drawCoordinates(ctx,view,w,h,scale)
    guide(ctx,w,h,scale,full)
  }
  return {draw,reveal,reset,dispose(){terrain.canvas.width=fog.canvas.width=0}}
}
