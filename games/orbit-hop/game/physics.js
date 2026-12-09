/* Shared fixed-step physics, used by the game and trajectory validator. */
const PHYSICS = (() => {
  const TAU=Math.PI*2;
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  function xAt(p,t){return p.baseX+Math.sin(t*p.moveFreq+p.movePhase)*p.moveAmp;}
  function guardAt(p,t){return p.guardPhase+p.guardSpeed*t;}
  function asteroidAt(h,t){return {x:h.x+Math.sin(t*h.frequency+h.phase)*h.amplitude,y:h.y+Math.cos(t*h.frequency+h.phase)*h.drift};}
  function direction(s){return s.planet.orbitDir*(s.planet.type==='reverse'&&Math.floor((s.orbitAge||0)/ORBIT_VARIANTS.reversePeriod)%2?-1:1);}
  function multiplier(s){return s.planet.type==='boost'?1+(ORBIT_VARIANTS.boostMax-1)*Math.min(1,(s.orbitAge||0)/ORBIT_VARIANTS.boostRamp):1;}
  function segment(x,y,nx,ny,cx,cy,r){
    const dx=nx-x,dy=ny-y,fx=x-cx,fy=y-cy,a=dx*dx+dy*dy;
    const c=fx*fx+fy*fy-r*r;if(c<=0)return 0;
    if(a<1e-12)return Infinity;
    const b=2*(fx*dx+fy*dy),d=b*b-4*a*c;
    if(d<0)return Infinity;
    const u=(-b-Math.sqrt(d))/(2*a);return u>=0&&u<=1?u:Infinity;
  }
  function guardHit(x,y,nx,ny,p,t,dt){
    if(!p.hasGuard||p.collapsed)return Infinity;
    const a=guardAt(p,t),b=guardAt(p,t+dt);
    return segment(x-xAt(p,t)-Math.cos(a)*p.orbitRadius,y-p.y-Math.sin(a)*p.orbitRadius,
      nx-xAt(p,t+dt)-Math.cos(b)*p.orbitRadius,ny-p.y-Math.sin(b)*p.orbitRadius,0,0,CONFIG.shipRadius+p.guardRadius-2);
  }
  function place(s,p,angle,t){
    Object.assign(s,{state:'ORBIT',planet:p,angle,x:xAt(p,t)+Math.cos(angle)*p.orbitRadius,y:p.y+Math.sin(angle)*p.orbitRadius,
      vx:0,vy:0,heading:angle+Math.PI/2*p.orbitDir,flightTime:0,orbitAge:0,alive:true});
    return s;
  }
  function launch(s){
    if(s.state!=='ORBIT'||!s.planet)return false;
    s.source=s.planet.id;s.state='FLYING';s.planet=null;
    s.vx=Math.cos(s.heading)*CONFIG.launchSpeed;s.vy=Math.sin(s.heading)*CONFIG.launchSpeed;s.flightTime=0;
    return true;
  }
  function orbit(s,t,dt,protectedShip=false){
    const p=s.planet,ox=s.x,oy=s.y;
    s.orbitAge=(s.orbitAge||0)+dt;
    s.angle+=p.orbitSpeed*direction(s)*multiplier(s)*dt;
    s.x=xAt(p,t+dt)+Math.cos(s.angle)*p.orbitRadius;s.y=p.y+Math.sin(s.angle)*p.orbitRadius;
    s.heading=s.angle+Math.PI/2*direction(s);
    if(p.collapsed||(!protectedShip&&guardHit(ox,oy,s.x,s.y,p,t,dt)!==Infinity))return false;
    return true;
  }
  function fly(s,planets,holes,t,dt,protectedShip=false){
    const x=s.x,y=s.y;
    for(const h of holes){
      if(h.kind==='asteroid')continue;
      const dx=h.x-x,dy=h.y-y,d=Math.hypot(dx,dy);
      if(d<h.pullRadius&&d>1){const f=(1-d/h.pullRadius)*CONFIG.blackHolePullForce;s.vx+=dx/d*f*dt;s.vy+=dy/d*f*dt;}
    }
    const nx=x+s.vx*dt,ny=y+s.vy*dt;
    const wall=CONFIG.maxHorizontalOut-CONFIG.shipRadius;
    // Swept boundary contact: a planet may intercept the ship before the wall.
    let hit=Math.abs(x)>=wall?0:nx>=wall?(wall-x)/(nx-x):nx<=-wall?(-wall-x)/(nx-x):Infinity,land=null,dead=hit!==Infinity;
    if(!protectedShip){
      for(const h of holes){
        let u;
        if(h.kind==='asteroid'){
          const a=asteroidAt(h,t),b=asteroidAt(h,t+dt);
          u=segment(x-a.x,y-a.y,nx-b.x,ny-b.y,0,0,h.radius+CONFIG.shipRadius);
        }else u=segment(x,y,nx,ny,h.x,h.y,h.coreRadius+CONFIG.shipRadius*.65);
        if(u<hit){hit=u;dead=true;}
      }
      for(const p of planets){const u=guardHit(x,y,nx,ny,p,t,dt);if(u<hit){hit=u;dead=true;land=null;}}
    }
    for(const p of planets){
      if(p.collapsed||p.id===s.source)continue;
      const u=segment(x-xAt(p,t),y-p.y,nx-xAt(p,t+dt),ny-p.y,0,0,p.orbitRadius+14);
      if(u<hit){hit=u;land=p;dead=false;}
    }
    const fraction=Math.min(1,hit);s.x=x+(nx-x)*fraction;s.y=y+(ny-y)*fraction;
    s.heading=Math.atan2(s.vy,s.vx);s.flightTime+=dt;
    const travel={x,y,nx:s.x,ny:s.y};
    if(dead)return {dead:true,travel};
    if(land){
      const dx=s.x-xAt(land,t+dt),dy=s.y-land.y,angle=Math.atan2(dy,dx);
      const dir=land.hasGuard?Math.sign(land.guardSpeed)||1:dx*s.vy-dy*s.vx>=0?1:-1;
      // Guard safety also checked at the snapped orbital position.
      const gx=xAt(land,t+dt)+Math.cos(guardAt(land,t+dt))*land.orbitRadius;
      const gy=land.y+Math.sin(guardAt(land,t+dt))*land.orbitRadius;
      if(!protectedShip&&land.hasGuard&&Math.hypot(xAt(land,t+dt)+Math.cos(angle)*land.orbitRadius-gx,land.y+Math.sin(angle)*land.orbitRadius-gy)<CONFIG.shipRadius+land.guardRadius-2)return {dead:true,travel};
      land.orbitDir=dir;place(s,land,angle,t+dt);return {land,travel};
    }
    return {dead:Math.abs(s.x)>CONFIG.maxHorizontalOut-CONFIG.shipRadius||s.flightTime>4||!Number.isFinite(s.x+s.y),travel};
  }
  function validate(from,to,holes,time=0,entry=null,others=[]){
    // Sample actual orbital motion and launch with the same integrator as gameplay.
    const a={...from,collapsed:false},b={...to,collapsed:false};
    const planets=[a,b,...others.filter(p=>p.id!==a.id&&p.id!==b.id).map(p=>({...p}))];
    const duration=a.type==='magma'?Math.max(0,CONFIG.magmaDuration-a.magmaTimer+a.magmaGrace):Math.max((entry?3:1)*TAU/a.orbitSpeed,a.type==='reverse'?ORBIT_VARIANTS.reversePeriod*2:0);
    const starts=entry?[entry.angle]:[0,Math.PI/2,Math.PI,Math.PI*1.5];
    let best=null,successes=0;
    for(const angle of starts){
      const start={};place(start,a,angle,time);if(entry?.orbitAge){start.orbitAge=entry.orbitAge;start.heading=start.angle+Math.PI/2*direction(start);}
      for(let elapsed=0;elapsed<duration;elapsed+=STEP){
        if(elapsed>0&&!orbit(start,time+elapsed-STEP,STEP))break;
        if(elapsed<.15||Math.round(elapsed/STEP)%4!==0)continue;
        const s={...start};launch(s);let mid=null;
        for(let flight=0;flight<1.6;flight+=STEP){
          const result=fly(s,planets,holes,time+elapsed+flight,STEP);
          if(flight>=.12&&!mid)mid={x:s.x,y:s.y};
          if(result.dead)break;
          if(result.land){if(result.land.id===b.id){successes++;if(!best)best={angle:start.angle,wait:elapsed,mid,arrival:s.angle,flight:flight+STEP};}break;}
        }
        if(successes>=2)return {...best,successes};
      }
    }
    return best?{...best,successes}:null;
  }
  return {xAt,guardAt,asteroidAt,direction,multiplier,segment,place,launch,orbit,fly,validate,clamp};
})();