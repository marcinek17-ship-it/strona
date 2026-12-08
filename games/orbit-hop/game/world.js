/* Seeded procedural world; candidate routes are checked with shared physics. */
const WORLD = (() => {
  function create(seed=1,mode='classic',options={}){
    let state=Number(seed)>>>0,planets=[],crystals=[],blackHoles=[],time=0,attempts=0,retries=0,fallbacks=0,repairs=0,failedRepairs=0,normalStreak=0,holeStreak=0;
    const settings=MODES[mode]||MODES.classic;
    const rand=()=>{state=(state+0x6D2B79F5)>>>0;let t=state;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;};
    const range=(a,b)=>a+(b-a)*rand();
    // Draw once per segment: retries must not bias the mix toward easy planets.
    function chooseType(index,prev){
      if(index===0)return 'normal';
      if(options.nextType)return options.nextType;
      const early=mode==='classic'?1:0;
      if(index<=early+1)return 'normal';
      const progress=Math.min(1,index/(mode==='classic'?20:14));
      const weights={normal:Math.max(.16,.52-progress*.32),magma:.24,moving:.25,guarded:.24};
      if(index<3+early)weights.moving=0;
      if(index<5+early)weights.guarded=0;
      if(index>=5&&normalStreak>=2)weights.normal=0;
      if(prev&&prev.type!=='normal')weights[prev.type]*=.22;
      const entries=Object.entries(weights);let roll=rand()*entries.reduce((a,e)=>a+e[1],0);
      for(const [type,weight] of entries){roll-=weight;if(roll<0)return type;}
      return 'normal';
    }
    function make(index,prev,force){
      const d=Math.min(1,index/35*settings.difficulty),r=index===0?38:range(Math.max(28,38-d*10),42-d*2);
      const type=index===0?'normal':force||'normal';
      let x=prev?range(-165,165):0;
      if(prev&&Math.abs(x-prev.baseX)<55)x=PHYSICS.clamp(x+(x>=prev.baseX?65:-65),-165,165);
      const p={id:index+1,index,x,baseX:x,y:prev?prev.y-range(165,225):0,radius:r,orbitRadius:r+15,type,
        orbitDir:index===0?1:rand()<.5?1:-1,orbitSpeed:Math.min(CONFIG.maxOrbitSpeed,CONFIG.baseOrbitSpeed+d*.85+range(-.15,.2))*settings.speed,
        visited:index===0,magmaTimer:0,magmaGrace:0,collapsed:false,moveAmp:type==='moving'?range(38,76):0,
        moveFreq:type==='moving'?range(.95,1.9):0,movePhase:range(0,6.283),hasGuard:type==='guarded',guardPhase:range(0,6.283),
        guardSpeed:(rand()<.5?1:-1)*range(1.5,2.2),guardRadius:7.5,textureSeed:Math.floor(rand()*100000)};
      if(p.hasGuard){p.guardSpeed=p.orbitDir*p.orbitSpeed*.85;}
      p.guardAngle=p.guardPhase;p.x=PHYSICS.xAt(p,time);return p;
    }
    function append(prev){
      const index=prev.index+1;let p,h,route;
      const preferred=chooseType(index,prev),holeStart=mode==='classic'?4:3;
      const wantHole=!!options.hole||index>=holeStart&&(holeStreak>=3||rand()<Math.min(.70,(.35+Math.min(1,index/18)*.20)*settings.hazards));
      for(let i=0;i<9;i++){
        attempts++;p=make(index,prev,preferred);
        h=(wantHole&&i<7)?{
          x:(prev.baseX+p.baseX)/2+((prev.baseX+p.baseX)>0?-1:1)*range(85,130),
          y:(prev.y+p.y)/2+range(-22,22),coreRadius:CONFIG.blackHoleCoreRadius,pullRadius:CONFIG.blackHolePullRadius}:null;
        const near=blackHoles.filter(o=>Math.abs(o.y-prev.y)<400);
        route=PHYSICS.validate(prev,p,h?[...near,h]:near,time,null,planets.slice(-2));
        if(route&&route.successes>=2)break;
        retries++;route=null;
      }
      if(!route){
        fallbacks++;h=null;p=make(index,prev,'normal');p.baseX=p.x=PHYSICS.clamp(prev.baseX+(prev.baseX>0?-65:65),-165,165);p.y=prev.y-170;
        route=PHYSICS.validate(prev,p,blackHoles.filter(o=>Math.abs(o.y-prev.y)<400),time,null,planets.slice(-2));
        if(!route){
          // Remove conflicting local gravity and retry a compact safe layout.
          blackHoles=blackHoles.filter(o=>Math.abs(o.y-prev.y)>=400);
          p.baseX=p.x=prev.baseX;p.y=prev.y-165;
          route=PHYSICS.validate(prev,p,[],time,null,planets.slice(-2));
          if(!route){for(const offset of [45,-45,90,-90]){p.baseX=p.x=PHYSICS.clamp(prev.baseX+offset,-165,165);route=PHYSICS.validate(prev,p,[],time,null,planets.slice(-2));if(route)break;}}
        }
      }
      p.route=route;planets.push(p);if(h)blackHoles.push(h);
      normalStreak=p.type==='normal'?normalStreak+1:0;holeStreak=h?0:holeStreak+1;
      if(options.crystal||rand()<.55){const mid=route&&route.mid;crystals.push({x:mid?mid.x:(p.baseX+prev.baseX)/2,y:mid?mid.y:(p.y+prev.y)/2,targetIndex:p.index,radius:9,collected:false,bobPhase:range(0,6.283)});}
      delete options.nextType;delete options.hole;delete options.crystal;
      return p;
    }
    planets.push(make(0,null));
    function ensureAhead(y){let top=planets[planets.length-1],n=0;while(top.y>y&&n++<64)top=append(top);}
    function update(dt,t,active){
      time=t;
      for(const p of planets){
        p.x=PHYSICS.xAt(p,t);p.guardAngle=PHYSICS.guardAt(p,t);
        if(p.type==='magma'&&p.id===active&&!p.collapsed){
          if(p.magmaGrace>0)p.magmaGrace=Math.max(0,p.magmaGrace-dt);else p.magmaTimer+=dt;
          if(p.magmaTimer>=CONFIG.magmaDuration)p.collapsed=true;
        }
      }
    }
    function cleanupBelow(y,keep){
      planets=planets.filter(p=>p.y<y||p.id===keep);
      crystals=crystals.filter(c=>!c.collected&&c.y<y);
      blackHoles=blackHoles.filter(h=>h.y<y);
    }
    function ensureEscape(ship,t){
      const from=ship.planet;if(!from||from.collapsed)return null;
      const to=planets.find(p=>p.index===from.index+1&&!p.collapsed);if(!to)return null;
      const entry={angle:ship.angle},check=()=>PHYSICS.validate(from,to,blackHoles,t,entry,planets);
      let route=check();if(route)return route;
      // Preserve current geometry whenever possible. A guarded landing chooses the
      // direction of the asteroid, so relative motion remains readable.
      const saved={...from},target={...to},originalHoles=blackHoles.slice();
      if(from.hasGuard){
        const direction=Math.sign(from.guardSpeed)||1;
        from.orbitDir=direction;
        from.guardSpeed=direction*from.orbitSpeed*.92;
        from.guardPhase=PHYSICS.guardAt(saved,t)-from.guardSpeed*t;
        route=check();
        if(!route){
          // Only an otherwise trapped arrival gets a safe angular gap.
          from.guardPhase=ship.angle+Math.PI-from.guardSpeed*t;route=check();
        }
      }
      if(!route&&from.type==='magma'&&from.magmaTimer>0){from.magmaGrace=Math.max(from.magmaGrace,.45);route=check();}
      if(!route){
        // Move only holes close to the upcoming transfer; never touch past ones.
        blackHoles=blackHoles.map(h=>h.y<from.y&&h.y>to.y?{...h,x:h.x<0?-290:290}:h);
        route=check();
      }
      if(!route){
        // Local emergency layout: the next world segment is made reachable,
        // keeping its index, radius and identity intact.
        for(const offset of [0,45,-45,85,-85]){
          Object.assign(to,{type:'normal',hasGuard:false,moveAmp:0,moveFreq:0,movePhase:0,baseX:PHYSICS.clamp(PHYSICS.xAt(from,t)+offset,-165,165),y:from.y-165});
          to.x=to.baseX;route=check();if(route)break;
        }
      }
      if(route){repairs++;to.route=route;const c=crystals.find(c=>c.targetIndex===to.index&&!c.collected);if(c&&route.mid){c.x=route.mid.x;c.y=route.mid.y;}from.guardAngle=PHYSICS.guardAt(from,t);ship.heading=ship.angle+Math.PI/2*from.orbitDir;return route;}
      Object.assign(from,saved);Object.assign(to,target);blackHoles=originalHoles;failedRepairs++;return null;
    }
    function revive(p,angle){p.collapsed=false;p.magmaTimer=0;p.magmaGrace=.7;if(p.hasGuard){p.guardPhase=angle+Math.PI-p.guardSpeed*time;p.guardAngle=angle+Math.PI;}}
    return {seed,mode,options,ensureAhead,update,cleanupBelow,preparePlanetForRevive:revive,
      ensureEscape,getPlanets:()=>planets,getCrystals:()=>crystals,getBlackHoles:()=>blackHoles,
      getLowestPlanetY:()=>Math.max(...planets.map(p=>p.y)),
      stats:()=>({seed,attempts,retries,fallbacks,repairs,failedRepairs,planets:planets.length,crystals:crystals.length,holes:blackHoles.length})};
  }
  return {create};
})();