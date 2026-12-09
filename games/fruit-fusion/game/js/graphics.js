(function graphics(F){
 const cache=new Map(),assets=new Map();
 function ellipse(c,x,y,rx,ry,fill,rot=0){c.beginPath();c.ellipse(x,y,rx,ry,rot,0,Math.PI*2);c.fillStyle=fill;c.fill();}
 // Small identifying accents, kept close to the fruit silhouette.
 function stem(c,x,y,dx,dy){c.strokeStyle="#805c40";c.lineWidth=2.8;c.lineCap="round";c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x,y+dy*.65,x+dx,y+dy);c.stroke();}
 function miniLeaf(c,x,y,dx,dy,w,color="#508b51"){const len=Math.hypot(dx,dy),nx=-dy/len*w,ny=dx/len*w;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+dx*.42+nx,y+dy*.42+ny,x+dx,y+dy);c.quadraticCurveTo(x+dx*.55-nx,y+dy*.55-ny,x,y);c.closePath();c.fillStyle=color;c.fill();}
 function topDetail(c,id){
 c.save();
 if(id===0){stem(c,0,-45,4,-8);}
 if(id===1){miniLeaf(c,0,-37,-13,-5,4,"#568d4d");miniLeaf(c,0,-37,13,-5,4,"#568d4d");miniLeaf(c,0,-36,1,-9,4,"#6b9c55");}
 if(id===5){stem(c,0,-37,2,-9);miniLeaf(c,1,-40,12,-5,4);}
 if(id===6){stem(c,0,-46,2,-8);miniLeaf(c,1,-46,10,-4,3.5);}
 if(id===7){stem(c,0,-43,2,-5);}
 if(id===8){miniLeaf(c,0,-38,-12,-11,4,"#4f884d");miniLeaf(c,0,-38,12,-11,4,"#4f884d");miniLeaf(c,0,-37,0,-15,4,"#6c9d55");}
 c.restore();
 }
 function shape(c,id){F.traceFruit(c,id);}
 function build(id){const f=F.fruits[id],canvas=document.createElement("canvas");canvas.width=canvas.height=256;const c=canvas.getContext("2d");c.translate(128,128);c.scale(2.16,2.16);
 const grad=c.createRadialGradient(-20,-25,2,6,9,65);grad.addColorStop(0,"#fff5ce");grad.addColorStop(.24,f.color);grad.addColorStop(.7,f.color);grad.addColorStop(1,f.dark);
 c.shadowColor="#57352f38";c.shadowBlur=3;c.shadowOffsetY=3;shape(c,id);c.fillStyle=grad;c.fill();c.shadowBlur=0;c.shadowOffsetY=0;c.save();shape(c,id);c.clip();
 if(id===2){for(const [x,y,r] of [[-21,-25,22],[14,-26,23],[-28,8,21],[4,5,24],[27,10,20],[-11,30,22]]){const g=c.createRadialGradient(x-7,y-9,1,x,y,r);g.addColorStop(0,"#ead1ff");g.addColorStop(.35,f.color);g.addColorStop(1,f.dark);ellipse(c,x,y,r,r,g);}}
 if(id===1){for(let y=-26;y<42;y+=14)for(let x=-35;x<40;x+=14)ellipse(c,x+(y%3)*2,y,1.8,3,"#ffe7a4",.3);}
 if(id===3||id===4){for(let i=0;i<35;i++){let x=Math.sin(i*12.7)*44,y=Math.cos(i*8.6)*44;ellipse(c,x,y,1.15,1.15,f.dark+"80");}}
 if(id===7){const blush=c.createRadialGradient(25,5,0,25,5,48);blush.addColorStop(0,"#ec657d99");blush.addColorStop(1,"#ec657d00");ellipse(c,20,5,50,53,blush);}
 if(id===5||id===7){c.strokeStyle=id===5?"#b3383a75":"#e46d7588";c.lineWidth=2;c.beginPath();c.moveTo(1,-39);c.bezierCurveTo(-13,-3,19,17,5,43);c.stroke();}
 if(id===8||id===9){c.strokeStyle=id===8?"#b3812e99":"#f2efd0bb";c.lineWidth=id===8?3:2;for(let i=-100;i<100;i+=id===8?19:13){c.beginPath();c.moveTo(i,-60);c.lineTo(i+96,60);c.stroke();c.beginPath();c.moveTo(i,60);c.lineTo(i+96,-60);c.stroke();}if(id===8){for(let y=-35;y<50;y+=18)for(let x=-36;x<40;x+=18)ellipse(c,x,y,1.9,1.9,"#a16c24");}}
 if(id===10){for(let i=-2;i<=2;i++){c.strokeStyle="#21694b";c.lineWidth=9;c.beginPath();c.moveTo(i*15,-51);c.bezierCurveTo(i*25+10,-20,i*27-11,19,i*15,51);c.stroke();c.strokeStyle="#b4d68188";c.lineWidth=2;c.stroke();}}
 ellipse(c,-20,-22,15,7,"#ffffff65",-.65);ellipse(c,30,26,8,3,"#ffffff28",-.7);c.restore();
 topDetail(c,id);
 // Tiny friendly faces, distinct from the main fruit detailing.
 ellipse(c,-10,5,2.3,3.2,"#573f43");ellipse(c,10,5,2.3,3.2,"#573f43");c.strokeStyle="#573f43";c.lineWidth=1.6;c.beginPath();c.arc(0,9,4,0,Math.PI);c.stroke();ellipse(c,-17,12,4,2,"#fa7f894f");ellipse(c,17,12,4,2,"#fa7f894f");
 return canvas;}
 F.sprite=function(id){if(!cache.has(id)){cache.set(id,build(id));const asset=F.fruits[id].asset;if(asset){const image=new Image();image.onload=()=>assets.set(id,image);image.src=asset;}}return assets.get(id)||cache.get(id);};
 F.drawFruit=function(c,id,x,y,r,angle=0,scale=1){const im=F.sprite(id),size=r*2.35*scale;c.save();c.translate(x,y);c.rotate(angle);const ratio=im.width/im.height;const w=ratio>=1?size:size*ratio,h=ratio>=1?size/ratio:size;c.drawImage(im,-w/2,-h/2,w,h);c.restore();};
 F.iconFruit=function(id,size=64,locked=false){const canvas=document.createElement("canvas");canvas.width=canvas.height=size*2;canvas.style.width=size+"px";canvas.style.height=size+"px";const c=canvas.getContext("2d");if(locked)c.filter="brightness(0) opacity(.20)";F.drawFruit(c,id,size,size,size*.8);canvas.setAttribute("aria-hidden","true");return canvas;};
 F.Renderer=class{
 constructor(canvas){this.canvas=canvas;this.c=canvas.getContext("2d");this.particles=[];this.labels=[];this.birth=new Map();this.flash=0;this.resize();}
 resize(){const d=Math.min(2,globalThis.devicePixelRatio||1);this.canvas.width=Math.round(F.W*d);this.canvas.height=Math.round(F.H*d);this.c.setTransform(d,0,0,d,0,0);}
 reset(){this.particles=[];this.labels=[];this.birth.clear();this.flash=0;}
 burst(x,y,type,points,combo,low){const special=type>=9;const count=low?5:special?38:14;for(let i=0;i<count;i++){const a=Math.random()*Math.PI*2,v=35+Math.random()*(special?240:120);this.particles.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:.45+Math.random()*.4,color:F.fruits[Math.min(10,type+1)].color,r:2+Math.random()*5});}if(this.particles.length>150)this.particles.splice(0,this.particles.length-150);if(points)this.labels.push({x,y,life:1,points,combo});if(special&&!low)this.flash=.35;}
 draw(g,dt,low,hammer,t){const c=this.c;const {left,right,floor}=g.world;c.clearRect(0,0,F.W,F.H);
 let glass=c.createLinearGradient(0,F.LINE,0,floor);glass.addColorStop(0,"#ffffff86");glass.addColorStop(1,"#e8f4e3e8");c.beginPath();c.roundRect(left-8,113,right-left+16,floor-113+8,26);c.fillStyle=glass;c.fill();c.strokeStyle="#83b49a";c.lineWidth=7;c.stroke();
 c.fillStyle="#ffffff55";c.fillRect(left+4,166,7,floor-192);c.fillRect(right-11,166,7,floor-192);
 const w=g.warn>.65?g.warn:0;c.save();c.setLineDash([12,10]);c.strokeStyle=w?"#e65d64":"#dca95e";c.lineWidth=3;c.beginPath();c.moveTo(left+4,F.LINE);c.lineTo(right-4,F.LINE);c.stroke();c.restore();if(w){c.fillStyle="#e65d642a";c.fillRect(left,F.LINE-18,right-left,18);c.fillStyle="#e65d64";c.fillRect(left,F.LINE-7,(right-left)*Math.min(1,w/3),5);}
 const can=g.world.canPlace(g.current,g.x,g.spawnY);if(g.state==="playing"&&!hammer&&!g.limitReached){c.save();c.setLineDash([6,9]);c.strokeStyle=can?"#4a8d7e85":"#df596c";c.lineWidth=2;c.beginPath();c.moveTo(g.x,g.spawnY+F.fruits[g.current].r);c.lineTo(g.x,floor);c.stroke();c.restore();c.globalAlpha=can?1:.45;F.drawFruit(c,g.current,g.x,g.spawnY,F.fruits[g.current].r);c.globalAlpha=1;}
 const ids=new Set();for(const b of g.world.bodies){ids.add(b.id);if(!this.birth.has(b.id))this.birth.set(b.id,0);let age=this.birth.get(b.id)+dt;this.birth.set(b.id,age);let scale=low?1:1-.14*Math.max(0,1-age/.19);F.drawFruit(c,b.type,b.x,b.y,b.r,b.a,scale);if(hammer||F.debugHitboxes){const poly=F.shapeAt(b.type,b.x,b.y,b.a);c.beginPath();poly.forEach((v,i)=>i?c.lineTo(v.x,v.y):c.moveTo(v.x,v.y));c.closePath();c.strokeStyle=F.debugHitboxes?"#c72b83":"#fff";c.lineWidth=F.debugHitboxes?1.5:3;c.stroke();}}
 for(const id of this.birth.keys())if(!ids.has(id))this.birth.delete(id);
 for(const p of this.particles){p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=140*dt;c.globalAlpha=Math.max(0,Math.min(1,p.life*2));ellipse(c,p.x,p.y,p.r,p.r,p.color);}this.particles=this.particles.filter(p=>p.life>0);
 for(const p of this.labels){p.life-=dt;p.y-=48*dt;c.globalAlpha=Math.max(0,p.life);c.font="900 25px system-ui";c.textAlign="center";c.lineWidth=4;c.strokeStyle="#fff";const txt="+"+p.points+(p.combo>1?" ×"+p.combo:"");c.strokeText(txt,p.x,p.y-12);c.fillStyle="#376a50";c.fillText(txt,p.x,p.y-12);}this.labels=this.labels.filter(p=>p.life>0);c.globalAlpha=1;
 this.flash=Math.max(0,this.flash-dt);if(this.flash){c.fillStyle="rgba(255,235,135,"+this.flash*.5+")";c.fillRect(0,0,F.W,F.H);}
 if(w){c.fillStyle="#bd4053";c.textAlign="center";c.font="bold 21px system-ui";c.fillText(t("danger")+" "+Math.max(0,3-w).toFixed(1),270,126);}
 }
 };
})(globalThis.FruitFusion ||= {});
