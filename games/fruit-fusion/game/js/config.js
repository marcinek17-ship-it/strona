(function config(F){
 F.W=540;F.H=820;F.LINE=154;F.FLOOR=793;F.STEP=1/120;
 F.fruits=[
 ["Wiśnia","Cherry",12,0,"#ec4568","#a71f49"],["Truskawka","Strawberry",17,3,"#ff6b79","#c02951"],["Winogrono","Grape",23,6,"#a77ae8","#6536aa"],["Cytryna","Lemon",29,10,"#ffde65","#e6a51a"],["Pomarańcza","Orange",36,15,"#ffac49","#ec731d"],["Jabłko","Apple",44,21,"#ef5b51","#b92c37"],["Gruszka","Pear",53,28,"#c4de6a","#7fa33f"],["Brzoskwinia","Peach",63,36,"#ffc5a0","#ef797a"],["Ananas","Pineapple",75,45,"#ffd25a","#c38b28"],["Melon","Melon",89,55,"#a7dca1","#5a9e77"],["Arbuz","Watermelon",106,66,"#71bd65","#24784d"]
 ].map(([pl,en,r,points,color,dark],id)=>({id,pl,en,r,points,color,dark,asset:null}));
 F.challenges=[{kind:"score",target:500},{kind:"fruit",target:8},{kind:"fruit",target:9,limit:150},{kind:"merges",target:30,limit:60},{kind:"score",target:1000,width:.85},{kind:"fruit",target:10,noPowers:true},
 {kind:"score",target:1500},{kind:"count",fruit:8,target:3},{kind:"combo",target:4},{kind:"fruit",target:9,time:120},{kind:"merges",target:50,noPowers:true},{kind:"score",target:750,limit:80},{kind:"fruit",target:10,time:180},{kind:"count",fruit:7,target:5},{kind:"score",target:1500,width:.85},{kind:"fruit",target:10,hideNext:true},{kind:"merges",target:75},{kind:"score",target:2000,noPowers:true},{kind:"count",fruit:10,target:2},{kind:"pairs",target:1}];
 F.legacyChallengeOrder=F.challenges.map((_,i)=>i+1);
 F.challenges.push({kind:"score",target:250},{kind:"count",fruit:5,target:3},{kind:"merges",target:20,time:60},{kind:"count",fruit:6,target:2},{kind:"combo",target:6},{kind:"score",target:2500,hideNext:true},{kind:"score",target:4000,time:120},{kind:"merges",target:150,noPowers:true},{kind:"score",target:5000,width:.85},{kind:"count",fruit:9,target:3,noPowers:true});
 const all=F.challenges;F.challenges=[21,22,1,23,24,9,4,12,11,5,7,2,17,25,15,18,14,26,8,10,3,27,6,28,13,29,16,30,19,20].map((id,index)=>({...all[id-1],id,seed:20261207+(id-1)*7919,tier:Math.floor(index/10),reward:[25,40,60][Math.floor(index/10)]}));
 F.challengeIndex=id=>F.challenges.findIndex(c=>c.id===id);
 F.challengeOpen=(d,index)=>index===0||d.completed.includes(index)||d.completed.includes(index-1);
 F.powers=["hammer","reroll","shake","swap"];
 F.shop={starter:50,pointsPerCoin:50,firstChallenge:25,prices:{hammer:40,reroll:25,shake:35,swap:20},maxExtraPerPower:2,maxStock:99};
 F.clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 F.rng=function(seed){let n=seed>>>0;return ()=>{n=(n+0x6D2B79F5)>>>0;let t=n;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};};
 F.Bag=class{constructor(seed){this.random=F.rng(seed);this.bag=[];this.last=-1;this.run=0;}
 next(){if(!this.bag.length){this.bag=[0,0,0,0,0,0,1,1,1,1,1,2,2,2,2,3,3,3,4,4];for(let i=this.bag.length-1;i>0;i--){let j=Math.floor(this.random()*(i+1));[this.bag[i],this.bag[j]]=[this.bag[j],this.bag[i]];}}let i=this.bag.length-1;if(this.run>=3&&this.bag[i]===this.last){let j=this.bag.findIndex(x=>x!==this.last);if(j<0){let alt=(this.last+1+Math.floor(this.random()*4))%5;this.last=alt;this.run=1;return alt;}i=j;}const v=this.bag.splice(i,1)[0];this.run=v===this.last?this.run+1:1;this.last=v;return v;}
 };
})(globalThis.FruitFusion ||= {});
(function geometry(F){
 F.traceFruit=function(c,id){c.beginPath();if(id===1){c.moveTo(0,-39);c.bezierCurveTo(59,-55,59,-1,22,34);c.quadraticCurveTo(0,58,-22,34);c.bezierCurveTo(-59,-1,-59,-55,0,-39);}else if(id===5){c.moveTo(0,-37);c.bezierCurveTo(42,-62,61,-17,43,20);c.bezierCurveTo(32,49,10,49,0,42);c.bezierCurveTo(-10,49,-32,49,-43,20);c.bezierCurveTo(-61,-17,-42,-62,0,-37);}else if(id===6){c.moveTo(0,-48);c.bezierCurveTo(24,-48,20,-13,36,-2);c.bezierCurveTo(68,29,39,49,0,49);c.bezierCurveTo(-39,49,-68,29,-36,-2);c.bezierCurveTo(-20,-13,-24,-48,0,-48);}else if(id===7){c.moveTo(0,-43);c.bezierCurveTo(28,-57,51,-28,48,1);c.bezierCurveTo(46,27,19,45,0,51);c.bezierCurveTo(-19,45,-46,27,-48,1);c.bezierCurveTo(-51,-28,-28,-57,0,-43);}else if(id===3)c.ellipse(0,0,49,39,-.2,0,Math.PI*2);else if(id===8)c.ellipse(0,4,43,48,0,0,Math.PI*2);else if(id===9)c.ellipse(0,0,43,49,0,0,Math.PI*2);else if(id===10)c.ellipse(0,0,52,44,0,0,Math.PI*2);else c.ellipse(0,0,49,48,0,0,Math.PI*2);c.closePath();};
 const factor=2.16*2.35/256;
 function hull(points){points.sort((a,b)=>a.x-b.x||a.y-b.y);const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);const side=ps=>{const out=[];for(const p of ps){while(out.length>1&&cross(out[out.length-2],out[out.length-1],p)<=1e-8)out.pop();out.push(p);}return out.slice(0,-1);};return [...side(points),...side([...points].reverse())];}
 function sample(id){let pts=[],x=0,y=0;const put=(a,b)=>{pts.push({x:a*factor,y:b*factor});x=a;y=b;};const c={beginPath(){},closePath(){},moveTo:put,bezierCurveTo(a,b,d,e,f,g){let sx=x,sy=y;for(let i=1;i<=5;i++){let t=i/5,u=1-t;put(u*u*u*sx+3*u*u*t*a+3*u*t*t*d+t*t*t*f,u*u*u*sy+3*u*u*t*b+3*u*t*t*e+t*t*t*g);}},quadraticCurveTo(a,b,d,e){let sx=x,sy=y;for(let i=1;i<=5;i++){let t=i/5,u=1-t;put(u*u*sx+2*u*t*a+t*t*d,u*u*sy+2*u*t*b+t*t*e);}},ellipse(cx,cy,rx,ry,angle){let ca=Math.cos(angle),sa=Math.sin(angle);for(let i=0;i<16;i++){let t=i*Math.PI/8,a=rx*Math.cos(t),b=ry*Math.sin(t);put(cx+a*ca-b*sa,cy+a*sa+b*ca);}}};F.traceFruit(c,id);return hull(pts);}
 for(const f of F.fruits){f.hull=sample(f.id);f.bound=Math.max(...f.hull.map(p=>Math.hypot(p.x,p.y)))*f.r;}
 F.localShape=function(b){const a=b.a||0;if(b._shape&&b._angle===a)return b._shape;const f=F.fruits[b.type],ca=Math.cos(a)*f.r,sa=Math.sin(a)*f.r;const vs=f.hull.map(p=>({x:p.x*ca-p.y*sa,y:p.x*sa+p.y*ca}));let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;for(const p of vs){left=Math.min(left,p.x);right=Math.max(right,p.x);top=Math.min(top,p.y);bottom=Math.max(bottom,p.y);}const axes=vs.map((v,i)=>{const w=vs[(i+1)%vs.length],dx=w.x-v.x,dy=w.y-v.y,len=Math.hypot(dx,dy);return {x:-dy/len,y:dx/len};});b._angle=a;return b._shape={vs,axes,left,right,top,bottom};};
 F.shapeAt=(type,x,y,a=0)=>F.localShape({type,a}).vs.map(p=>({x:x+p.x,y:y+p.y}));
 F.bounds=b=>{const z=F.localShape(b);return {left:b.x+z.left,right:b.x+z.right,top:b.y+z.top,bottom:b.y+z.bottom};};
 F.contains=(b,x,y)=>{const p=F.localShape(b).vs;for(let i=0;i<p.length;i++){const a=p[i],n=p[(i+1)%p.length];if((n.x-a.x)*(y-b.y-a.y)-(n.y-a.y)*(x-b.x-a.x)<-1e-6)return false;}return true;};
 F.contact=function(a,b){const dx=b.x-a.x,dy=b.y-a.y,reach=F.fruits[a.type].bound+F.fruits[b.type].bound;if(dx*dx+dy*dy>reach*reach)return null;const A=F.localShape(a),B=F.localShape(b);if(A.right<dx+B.left||A.left>dx+B.right||A.bottom<dy+B.top||A.top>dy+B.bottom)return null;let depth=Infinity,nx=0,ny=0;
 for(const axes of [A.axes,B.axes])for(const axis of axes){let x=axis.x,y=axis.y,amin=Infinity,amax=-Infinity,bmin=Infinity,bmax=-Infinity;for(const p of A.vs){const z=p.x*x+p.y*y;if(z<amin)amin=z;if(z>amax)amax=z;}const offset=dx*x+dy*y;for(const p of B.vs){const z=p.x*x+p.y*y+offset;if(z<bmin)bmin=z;if(z>bmax)bmax=z;}if(amax<bmin||bmax<amin)return null;const forward=amax-bmin,back=bmax-amin;if(back<forward){x=-x;y=-y;}const d=Math.min(forward,back);if(d<depth){depth=d;nx=x;ny=y;}}
 // Contact point from the two facing support features (not the fruit centres).
 const tx=-ny,ty=nx;
 function feature(P,ox,oy,sign){let extreme=-Infinity;for(const p of P){const n=((p.x+ox)*nx+(p.y+oy)*ny)*sign;if(n>extreme)extreme=n;}let lo=Infinity,hi=-Infinity;for(const p of P){const x=p.x+ox,y=p.y+oy,n=(x*nx+y*ny)*sign;if(extreme-n<=.35){const t=x*tx+y*ty;lo=Math.min(lo,t);hi=Math.max(hi,t);}}return {n:extreme*sign,lo,hi};}
 const f=feature(A.vs,0,0,1),g=feature(B.vs,dx,dy,-1);
 const lo=Math.max(f.lo,g.lo),hi=Math.min(f.hi,g.hi);
 const t=lo<=hi?(lo+hi)/2:f.hi<g.lo?(f.hi+g.lo)/2:(g.hi+f.lo)/2;
 const n=(f.n+g.n)/2;
 return {depth,nx,ny,x:a.x+nx*n+tx*t,y:a.y+ny*n+ty*t};};
})(globalThis.FruitFusion);
