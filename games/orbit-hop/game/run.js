/* Shared runtime controller; no DOM or storage side effects. */
const RUN=(()=>{
  function create(mode,seed,options={}){
    const rules=MODES[mode],world=WORLD.create(seed,mode,options),ship={};
    const run={mode,rules,world,ship,score:0,crystals:0,time:0,remaining:rules.time,phase:'playing',lastSafe:null,revives:0,shield:0,cooldown:.15,events:[],newRecord:false,immortal:false};
    world.ensureAhead(-1100);
    run.lastSafe=world.getPlanets()[0];PHYSICS.place(ship,run.lastSafe,-Math.PI/2,0);
    function end(reason){if(run.phase!=='playing')return;run.phase='over';run.reason=reason;ship.alive=false;run.events.push({type:'end',reason});}
    function launch(){if(run.phase!=='playing'||run.cooldown>0)return false;if(PHYSICS.launch(ship)){run.events.push({type:'launch',x:ship.x,y:ship.y});return true;}return false;}
    function land(p){run.lastSafe=p;const old=run.score;run.score=Math.max(old,p.index);p.visited=true;
      run.cooldown=.15;run.events.push({type:'land',x:ship.x,y:ship.y,score:run.score});
      world.ensureAhead(p.y-1100);world.cleanupBelow(p.y+720,p.id);
      if(ship.planet===p)world.ensureEscape(ship,run.time);
    }
    function step(dt=STEP){
      if(run.phase!=='playing')return;
      const t=run.time;run.time+=dt;run.cooldown=Math.max(0,run.cooldown-dt);run.shield=Math.max(0,run.shield-dt);
      if(rules.time){run.remaining=Math.max(0,rules.time-run.time);if(run.remaining<1e-8){run.remaining=0;end('time');return;}}
      world.update(dt,run.time,ship.planet?.id);
      if(ship.state==='ORBIT'){
        if(!PHYSICS.orbit(ship,t,dt,run.shield>0||run.immortal)){
          if(run.immortal){world.preparePlanetForRevive(ship.planet,ship.angle);}else end(ship.planet.collapsed?'magma':'guard');
        }
      }else{
        const result=PHYSICS.fly(ship,world.getPlanets(),world.getBlackHoles(),t,dt,run.shield>0||run.immortal);
        const a=result.travel;
        for(const c of world.getCrystals())if(!c.collected&&PHYSICS.segment(a.x,a.y,a.nx,a.ny,c.x,c.y,c.radius+CONFIG.shipRadius+6)!==Infinity){
          c.collected=true;run.crystals++;run.events.push({type:'crystal',x:c.x,y:c.y});
        }
        if(result.dead||ship.y>world.getLowestPlanetY()+CONFIG.maxDropBelowLowest){
          if(run.immortal){PHYSICS.place(ship,run.lastSafe,-Math.PI/2,run.time);world.preparePlanetForRevive(run.lastSafe,ship.angle);}else end('crash');
        }else if(result.land)land(result.land);
        else world.ensureAhead(ship.y-1100);
      }
    }
    function pause(){if(run.phase==='playing')run.phase='paused';}
    function resume(){if(run.phase==='paused')run.phase='playing';}
    function revive(){
      if(run.phase!=='over'||!rules.revive||run.revives>=1||!run.lastSafe)return false;
      run.revives++;const p=run.lastSafe;
      world.preparePlanetForRevive(p,-Math.PI/2);PHYSICS.place(ship,p,-Math.PI/2,run.time);world.ensureEscape(ship,run.time);
      run.phase='playing';run.shield=1.1;run.cooldown=.15;run.events.push({type:'revive',x:ship.x,y:ship.y});return true;
    }
    function jump(index){
      const target=Math.max(0,Math.min(10000,Math.floor(index)||0));
      for(let i=1;i<=target;i++){let p=world.getPlanets().find(p=>p.index===i);if(!p){world.ensureAhead(world.getPlanets().at(-1).y-225);p=world.getPlanets().find(p=>p.index===i);}if(!p)break;
        PHYSICS.place(ship,p,-Math.PI/2,run.time);land(p);}
    }
    return Object.assign(run,{step,launch,pause,resume,revive,jump,land,end});
  }
  return {create};
})();