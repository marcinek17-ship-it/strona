(function physics(F){
 const clamp=F.clamp, cross=(x,y,nx,ny)=>x*ny-y*nx;
 function applyWall(b,nx,ny,rx,ry,impact){
  let vx=b.vx-b.w*ry,vy=b.vy+b.w*rx,vn=vx*nx+vy*ny;
  if(vn>=0)return;
  const rn=cross(rx,ry,nx,ny),j=-(1+(vn<-65?.13:0))*vn/(b.im+rn*rn*b.ii);
  b.vx+=j*nx*b.im;b.vy+=j*ny*b.im;b.w+=j*rn*b.ii;
  const tx=-ny,ty=nx,rt=cross(rx,ry,tx,ty),vt=(b.vx-b.w*ry)*tx+(b.vy+b.w*rx)*ty;
  const jt=clamp(-vt/(b.im+rt*rt*b.ii),-j*.5,j*.5);
  b.vx+=jt*tx*b.im;b.vy+=jt*ty*b.im;b.w+=jt*rt*b.ii;
  if(vn<-95)impact(-vn);
 }
 function support(z,nx,ny){let max=-Infinity;const tx=-ny,ty=nx;for(const v of z.vs)max=Math.max(max,v.x*nx+v.y*ny);let lo=Infinity,hi=-Infinity;for(const v of z.vs)if(max-(v.x*nx+v.y*ny)<=.22){const t=v.x*tx+v.y*ty;lo=Math.min(lo,t);hi=Math.max(hi,t);}const t=clamp(0,lo,hi);return {x:nx*max+tx*t,y:ny*max+ty*t};}
 // A polygon resting on a nearly horizontal supporting face can sleep.
 // Only snap tiny residual angles, never an unsupported pose.
 function settleFloor(b,floor){const z=F.localShape(b);if(b.y+z.bottom<floor-.2||Math.hypot(b.vx,b.vy)>18||Math.abs(b.w)>.45)return;
 let best=.085,turn=null;for(let i=0;i<z.vs.length;i++){const a=z.vs[i],c=z.vs[(i+1)%z.vs.length];if((a.y+c.y)/2<z.bottom-4)continue;const angle=Math.atan2(c.y-a.y,c.x-a.x);let d=-angle;while(d>Math.PI/2)d-=Math.PI;while(d<-Math.PI/2)d+=Math.PI;const ca=Math.cos(d),sa=Math.sin(d),x1=a.x*ca-a.y*sa,x2=c.x*ca-c.y*sa;if(Math.min(x1,x2)>0||Math.max(x1,x2)<0)continue;if(Math.abs(d)<best){best=Math.abs(d);turn=d;}}
 if(turn!==null){b.a+=turn;b.y=floor-F.localShape(b).bottom;b.vx=0;b.vy=0;b.w=0;}
 }
 F.Physics=class{
 constructor(width=1){this.left=270-245*width;this.right=270+245*width;this.floor=F.FLOOR;this.bodies=[];this.id=0;this.onMerge=()=>{};this.onImpact=()=>{};}
 add(type,x,y,vx=0,vy=0){const r=F.fruits[type].r;const b={id:++this.id,type,r,x,y,vx,vy,a:0,w:0,im:1/(r*r),ii:2/(r**4),age:0,above:0};this.wall(b);this.bodies.push(b);return b;}
 remove(b){this.bodies=this.bodies.filter(x=>x!==b);}
 wall(b){const z=F.localShape(b);
 if(b.x+z.left<=this.left+.08){b.x=Math.max(b.x,this.left-z.left);const p=support(z,-1,0);applyWall(b,1,0,p.x,p.y,this.onImpact);}
 if(b.x+z.right>=this.right-.08){b.x=Math.min(b.x,this.right-z.right);const p=support(z,1,0);applyWall(b,-1,0,p.x,p.y,this.onImpact);}
 if(b.y+z.bottom>=this.floor-.08){b.y=Math.min(b.y,this.floor-z.bottom);const p=support(z,0,1);applyWall(b,0,-1,p.x,p.y,this.onImpact);}
 if(b.y+z.top<=4+.08){b.y=Math.max(b.y,4-z.top);const p=support(z,0,-1);applyWall(b,0,1,p.x,p.y,this.onImpact);}
 }
 step(dt=F.STEP){
 const bs=this.bodies;for(const b of bs){b.age+=dt;b.vy=clamp(b.vy+1050*dt,-850,850);b.vx=clamp(b.vx*.999,-650,650);b.w=clamp(b.w*.992,-9,9);b.x+=b.vx*dt;b.y+=b.vy*dt;b.a+=b.w*dt;this.wall(b);}
 const pairs=[],used=new Set();
 for(let it=0;it<10;it++){let touched=false;for(let i=0;i<bs.length;i++){const a=bs[i];if(used.has(a.id))continue;for(let j=i+1;j<bs.length;j++){const b=bs[j];if(used.has(b.id))continue;const hit=F.contact(a,b);if(!hit)continue;touched=true;if(a.type===b.type){used.add(a.id);used.add(b.id);pairs.push([a,b]);break;}
 const {nx,ny,depth}=hit,im=a.im+b.im,correction=Math.max(0,depth-.08)*.8/im;
 const rx=hit.x-a.x,ry=hit.y-a.y,sx=hit.x-b.x,sy=hit.y-b.y;
 a.x-=nx*correction*a.im;a.y-=ny*correction*a.im;b.x+=nx*correction*b.im;b.y+=ny*correction*b.im;
 let rvx=b.vx-b.w*sy-a.vx+a.w*ry,rvy=b.vy+b.w*sx-a.vy-a.w*rx,vn=rvx*nx+rvy*ny;
 if(vn<0){const ra=cross(rx,ry,nx,ny),rb=cross(sx,sy,nx,ny);let impulse=-(1+(vn<-65?.13:0))*vn/(im+ra*ra*a.ii+rb*rb*b.ii);a.vx-=impulse*nx*a.im;a.vy-=impulse*ny*a.im;b.vx+=impulse*nx*b.im;b.vy+=impulse*ny*b.im;a.w-=impulse*ra*a.ii;b.w+=impulse*rb*b.ii;
 const tx=-ny,ty=nx,ta=cross(rx,ry,tx,ty),tb=cross(sx,sy,tx,ty);rvx=b.vx-b.w*sy-a.vx+a.w*ry;rvy=b.vy+b.w*sx-a.vy-a.w*rx;const jt=clamp(-(rvx*tx+rvy*ty)/(im+ta*ta*a.ii+tb*tb*b.ii),-impulse*.42,impulse*.42);a.vx-=jt*tx*a.im;a.vy-=jt*ty*a.im;b.vx+=jt*tx*b.im;b.vy+=jt*ty*b.im;a.w-=jt*ta*a.ii;b.w+=jt*tb*b.ii;if(it===0&&vn<-95)this.onImpact(-vn);}
 }}for(const b of bs)if(!used.has(b.id))this.wall(b);if(!touched)break;}
 if(pairs.length){this.bodies=bs.filter(b=>!used.has(b.id));for(const [a,b] of pairs){const x=(a.x+b.x)/2,y=(a.y+b.y)/2;let n=null;if(a.type<10){n=this.add(a.type+1,x,y,(a.vx+b.vx)*.31,(a.vy+b.vy)*.31);n.a=(a.a+b.a)/2;n.w=(a.w+b.w)*.32;n.above=Math.min(a.above,b.above);}this.onMerge(a.type,x,y,n);}}
 for(const b of this.bodies){b.vx=clamp(b.vx,-650,650);b.vy=clamp(b.vy,-850,850);b.w=clamp(b.w,-9,9);this.wall(b);
 settleFloor(b,this.floor);this.wall(b);}
 }
 canPlace(type,x,y){const a={type,x,y,a:0},z=F.bounds(a);return z.left>=this.left-.01&&z.right<=this.right+.01&&this.bodies.every(b=>!F.contact(a,b));}
 shake(random){for(const b of this.bodies){b.vx=clamp(b.vx+(random()-.5)*140,-230,230);b.vy=clamp(b.vy-40-random()*65,-180,230);b.w+=(random()-.5)*3;}}
 };
})(globalThis.FruitFusion ||= {});
