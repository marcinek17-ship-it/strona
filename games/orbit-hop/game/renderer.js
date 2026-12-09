/**
 * SILNIK RENDEROWANIA FLAT-VECTOR (HTML5 CANVAS 2D)
 */
const RENDERER = (() => {
  function hexToRgb(hex) {
    const clean = hex.replace('#', '');
    const num = parseInt(clean, 16);
    return {
      r: (num >> 16) & 255,
      g: (num >> 8) & 255,
      b: num & 255
    };
  }

  function lerpColor(hexA, hexB, t) {
    const a = hexToRgb(hexA);
    const b = hexToRgb(hexB);
    const r = Math.round(a.r + (b.r - a.r) * t);
    const g = Math.round(a.g + (b.g - a.g) * t);
    const bl = Math.round(a.b + (b.b - a.b) * t);
    return `rgb(${r}, ${g}, ${bl})`;
  }

  function getActivePalette(score) {
    const stage = Math.floor(score / 10);
    const progress = (score % 10) / 10;
    const smoothT = progress * progress * (3 - 2 * progress);

    const current = PALETTES[stage % PALETTES.length];
    const next = PALETTES[(stage + 1) % PALETTES.length];

    return {
      bg: lerpColor(current.bg, next.bg, smoothT),
      planet: lerpColor(current.planet, next.planet, smoothT),
      planetShadow: lerpColor(current.planetShadow, next.planetShadow, smoothT),
      accent: lerpColor(current.accent, next.accent, smoothT),
      danger: current.danger
    };
  }

  function drawBackground(ctx,width,height,camX,camY,palette){
    ctx.fillStyle=palette.bg;ctx.fillRect(0,0,width,height);
    const fog=ctx.createRadialGradient(width*.35,height*.35,0,width*.35,height*.35,Math.max(width,height)*.8);
    fog.addColorStop(0,'rgba(88,130,190,.18)');fog.addColorStop(1,'rgba(3,8,20,.46)');ctx.fillStyle=fog;ctx.fillRect(0,0,width,height);
    for(const layer of [0.13,.32]){
      const grid=layer<.2?94:153,x=camX*layer,y=camY*layer;
      for(let i=Math.floor((x-width/2)/grid);i<=Math.ceil((x+width/2)/grid);i++){
        for(let j=Math.floor((y-height/2)/grid);j<=Math.ceil((y+height/2)/grid);j++){
          const hash=Math.sin(i*127.1+j*311.7+layer)*43758.5453,f=hash-Math.floor(hash);
          if(f<.25)continue;const sx=i*grid+f*grid-x+width/2,sy=j*grid+(f*97%1)*grid-y+height/2;
          ctx.fillStyle=layer<.2?'rgba(181,212,246,.23)':'rgba(220,240,255,.55)';
          ctx.beginPath();ctx.arc(sx,sy,f>.92?1.8:layer<.2?.7:1.05,0,Math.PI*2);ctx.fill();
        }
      }
    }
  }
  function drawPlanet(ctx, planet, palette, isCurrent, ship) {
    if (planet.collapsed) return;

    // Tor ruchu dla planet ruchomych
    if (planet.type === 'moving') {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.moveTo(planet.baseX - planet.moveAmp, planet.y);
      ctx.lineTo(planet.baseX + planet.moveAmp, planet.y);
      ctx.stroke();
      ctx.restore();
    }

    // Linia orbity
    ctx.save();
    ctx.beginPath();
    ctx.arc(planet.x, planet.y, planet.orbitRadius, 0, Math.PI * 2);
    ctx.strokeStyle = isCurrent
      ? 'rgba(255, 255, 255, 0.34)'
      : 'rgba(255, 255, 255, 0.13)';
    ctx.lineWidth = isCurrent ? 2 : 1.5;
    if (!isCurrent) ctx.setLineDash([5, 5]);
    ctx.stroke();
    ctx.restore();

    // Cached procedural planetary textures, independent of collision shape.
    const texture=planetTexture(planet,palette);
    ctx.drawImage(texture,planet.x-planet.radius-4,planet.y-planet.radius-4,planet.radius*2+8,planet.radius*2+8);
    // Icons distinguish the new orbital mechanics even without color.
    if(planet.type==='boost'||planet.type==='reverse'){
      const boost=planet.type==='boost',age=isCurrent?(ship.orbitAge||0):0;
      const warning=!boost&&isCurrent&&ORBIT_VARIANTS.reversePeriod-age%ORBIT_VARIANTS.reversePeriod<=ORBIT_VARIANTS.reverseWarning;
      const color=boost?'#8df2b2':warning?'#fff1c0':'#ffb0dd';
      ctx.save();ctx.translate(planet.x,planet.y);
      ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=2.6;ctx.lineCap='round';ctx.lineJoin='round';
      if(boost){
        for(const y of [-7,5]){ctx.beginPath();ctx.moveTo(-8,y+5);ctx.lineTo(0,y-3);ctx.lineTo(8,y+5);ctx.stroke();}
      }else{
        ctx.beginPath();ctx.moveTo(-10,-5);ctx.lineTo(10,-5);ctx.lineTo(5,-10);ctx.moveTo(10,5);ctx.lineTo(-10,5);ctx.lineTo(-5,10);ctx.stroke();
      }
      if(isCurrent){
        const ratio=boost?Math.min(1,age/ORBIT_VARIANTS.boostRamp):1-age%ORBIT_VARIANTS.reversePeriod/ORBIT_VARIANTS.reversePeriod;
        ctx.beginPath();ctx.arc(0,0,planet.radius+5,-Math.PI/2,-Math.PI/2+Math.PI*2*ratio);ctx.lineWidth=warning?4:2.5;ctx.stroke();
      }
      ctx.restore();
    }
    // Odliczanie na planecie magmowej
    if (planet.type === 'magma') {
      const ratio = Math.max(0, 1 - planet.magmaTimer / CONFIG.magmaDuration);
      ctx.save();
      ctx.beginPath();
      ctx.arc(
        planet.x,
        planet.y,
        planet.radius + 5,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * ratio
      );
      ctx.strokeStyle = palette.danger;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }

    // Strażnik (asteroida na orbicie)
    if (planet.hasGuard) {
      const gx = planet.x + Math.cos(planet.guardAngle) * planet.orbitRadius;
      const gy = planet.y + Math.sin(planet.guardAngle) * planet.orbitRadius;

      ctx.save();
      ctx.translate(gx,gy);ctx.rotate(planet.guardAngle);
      ctx.beginPath();for(let i=0;i<8;i++){const a=i*Math.PI/4,r=planet.guardRadius*(i%2?.78:1.06);if(i===0)ctx.moveTo(Math.cos(a)*r,Math.sin(a)*r);else ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r);}
      ctx.closePath();ctx.fillStyle='#b97870';ctx.fill();ctx.strokeStyle='#ffb3a5';ctx.lineWidth=1.5;ctx.stroke();
      ctx.fillStyle='#693f53';ctx.beginPath();ctx.arc(-2,-1,2.4,0,Math.PI*2);ctx.fill();ctx.restore();
    }
  }

  function drawBlackHole(ctx,bh,palette,time){
    ctx.save();ctx.translate(bh.x,bh.y);
    // Soft gravity field, no rings or orbital guides.
    const field=ctx.createRadialGradient(0,0,bh.coreRadius,0,0,bh.pullRadius);
    field.addColorStop(0,'rgba(134,82,199,.23)');
    field.addColorStop(.28,'rgba(116,73,170,.10)');
    field.addColorStop(1,'rgba(100,60,155,0)');
    ctx.fillStyle=field;ctx.fillRect(-bh.pullRadius,-bh.pullRadius,bh.pullRadius*2,bh.pullRadius*2);
    const r=bh.coreRadius,halo=ctx.createRadialGradient(0,0,r*.65,0,0,r*2.15);
    halo.addColorStop(0,'rgba(7,4,15,0)');halo.addColorStop(.28,'rgba(216,130,255,.55)');halo.addColorStop(.55,'rgba(131,74,201,.24)');halo.addColorStop(1,'rgba(131,74,201,0)');
    ctx.fillStyle=halo;ctx.fillRect(-r*2.2,-r*2.2,r*4.4,r*4.4);
    const core=ctx.createRadialGradient(-r*.25,-r*.25,0,0,0,r);
    core.addColorStop(0,'#000005');core.addColorStop(.82,'#05030b');core.addColorStop(1,'#291438');
    ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fillStyle=core;ctx.fill();
    ctx.restore();
  }
  function drawFlightAsteroid(ctx,h,time){
    const pos=PHYSICS.asteroidAt(h,time),r=h.radius;
    // A restrained dashed track marks the asteroid's travel, not an orbit.
    ctx.save();ctx.strokeStyle='rgba(255,178,132,.35)';ctx.lineWidth=1.2;ctx.setLineDash([4,7]);ctx.beginPath();
    for(let i=0;i<=24;i++){const a=i/24*Math.PI*2,x=h.x+Math.sin(a)*h.amplitude,y=h.y+Math.cos(a)*h.drift;i?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.stroke();ctx.setLineDash([]);
    ctx.translate(pos.x,pos.y);ctx.rotate(time*.7+h.phase);ctx.beginPath();
    for(let i=0;i<9;i++){const a=i/9*Math.PI*2,d=r*(.83+.16*Math.sin(i*9.1+h.phase));i?ctx.lineTo(Math.cos(a)*d,Math.sin(a)*d):ctx.moveTo(Math.cos(a)*d,Math.sin(a)*d);}
    ctx.closePath();const rock=ctx.createRadialGradient(-r*.4,-r*.4,0,0,0,r);rock.addColorStop(0,'#e1ac88');rock.addColorStop(1,'#67444b');
    ctx.fillStyle=rock;ctx.fill();ctx.strokeStyle='#ffc49c';ctx.lineWidth=1.4;ctx.stroke();
    ctx.fillStyle='#705057';ctx.beginPath();ctx.ellipse(-r*.25,-r*.1,r*.28,r*.19,.4,0,Math.PI*2);ctx.fill();ctx.restore();
  }
  function drawCrystal(ctx, crystal, time) {
    if (crystal.collected) return;
    const bobY = crystal.y;
    const r = crystal.radius;

    ctx.save();
    ctx.translate(crystal.x, bobY); ctx.scale(0.85+0.15*Math.sin(time*4+crystal.bobPhase),1);
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.72, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r * 0.72, 0);
    ctx.closePath();
    ctx.fillStyle = '#ffd166';
    ctx.fill();

    // Jasna lewa połówka kryształu
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(0, r);
    ctx.lineTo(-r * 0.72, 0);
    ctx.closePath();
    ctx.fillStyle = '#ffe699';
    ctx.fill();
    ctx.restore();
  }

  function drawShip(ctx, ship, shipSkin, trail, invulnerableTimer, time, guide) {
    // Wstęga śladu za statkiem
    if (trail.length > 1) {
      for (let i = 0; i < trail.length; i++) {
        const pt = trail[i];
        const ratio = (i + 1) / trail.length;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, CONFIG.shipRadius * 0.55 * ratio, 0, Math.PI * 2);
        ctx.fillStyle = shipSkin.trailColor;
        ctx.fill();
      }
    }

    // Migotanie tuż po wskrzeszeniu "Graj dalej"
    if (invulnerableTimer > 0 && Math.floor(time * 16) % 2 === 0) {
      return;
    }

    // Linia kierunkowa wystrzału podczas krążenia na orbicie
    if (ship.state === 'ORBIT' && guide) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(ship.x, ship.y);
      ctx.lineTo(
        ship.x + Math.cos(ship.heading) * 44,
        ship.y + Math.sin(ship.heading) * 44
      );
      ctx.stroke();
      ctx.restore();
    }

    drawHull(ctx,ship.x,ship.y,ship.heading,shipSkin,1,time);
  }
  const hulls={
    viper:[[15,0],[-8,8],[-5,3],[-11,3],[-11,-3],[-5,-3],[-8,-8]],
    swift:[[16,0],[-12,5],[-5,0],[-12,-5]],
    titan:[[12,0],[4,6],[-4,10],[-12,10],[-9,0],[-12,-10],[-4,-10],[4,-6]],
    apex:[[15,0],[-11,11],[-8,4],[-14,0],[-8,-4],[-11,-11]],
    nova:[[16,0],[5,4],[-3,12],[-11,8],[-7,0],[-11,-8],[-3,-12],[5,-4]],
    phantom:[[14,0],[1,3],[-7,12],[-13,12],[-9,3],[-14,0],[-9,-3],[-13,-12],[-7,-12],[1,-3]],
    eclipse:[[14,0],[8,6],[-5,11],[-12,7],[-8,0],[-12,-7],[-5,-11],[8,-6]],
    nebula:[[15,0],[6,5],[2,11],[-9,13],[-13,6],[-7,0],[-13,-6],[-9,-13],[2,-11],[6,-5]]
  };
  function drawHull(ctx,x,y,heading,skin,scale,time){
    ctx.save();ctx.translate(x,y);ctx.rotate(heading);ctx.scale(scale,scale);
    ctx.fillStyle=skin.trailColor;ctx.beginPath();ctx.moveTo(-8,-3);ctx.lineTo(-16-3*Math.sin(time*25),0);ctx.lineTo(-8,3);ctx.fill();
    const shape=hulls[skin.id]||hulls.viper;
    ctx.beginPath();shape.forEach(([a,b],i)=>i?ctx.lineTo(a,b):ctx.moveTo(a,b));ctx.closePath();
    const g=ctx.createLinearGradient(0,-12,0,12);g.addColorStop(0,'#e7f4ff');g.addColorStop(.42,skin.color);g.addColorStop(1,'#334661');ctx.fillStyle=g;ctx.fill();ctx.strokeStyle='#eef7ff';ctx.lineWidth=.65;ctx.stroke();
    ctx.fillStyle='#193450';ctx.beginPath();ctx.ellipse(4,0,4.5,2.5,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#a5eaff';ctx.beginPath();ctx.ellipse(5,-.5,2,1.1,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#344966';ctx.fillRect(-10,-2,4,4);ctx.fillStyle=skin.color;ctx.fillRect(-11,-1,2,2);
    ctx.restore();
  }
  const cache=new Map();
  function planetTexture(p,palette){
    const key=p.type+':'+p.textureSeed+':'+Math.round(p.radius);
    if(cache.has(key))return cache.get(key);
    const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),r=56;
    const cols=p.type==='magma'?['#ffb468','#a73637','#421f32']:p.type==='moving'?['#a6f2e9','#4f9eae','#193c61']:p.type==='guarded'?['#d3a5f0','#8262a9','#342e5a']:p.type==='boost'?['#d5ffc0','#459d77','#163f45']:p.type==='reverse'?['#ffc1e7','#b45e92','#4c294f']:[['#c9e6f4','#658ca9','#243c59'],['#e6d6a5','#aa805e','#564358'],['#bde7d2','#689b91','#345566']][(p.textureSeed||0)%3];
    g.translate(64,64);g.beginPath();g.arc(0,0,r,0,Math.PI*2);const fill=g.createRadialGradient(-23,-24,3,10,12,70);fill.addColorStop(0,cols[0]);fill.addColorStop(.55,cols[1]);fill.addColorStop(1,cols[2]);g.fillStyle=fill;g.fill();g.save();g.clip();
    for(let i=0;i<9;i++){let f=Math.sin((p.textureSeed||0)+i*73.9)*12345;f-=Math.floor(f);const x=(f-.5)*95,y=(Math.sin(i*3.1)*.5)*95;g.fillStyle='rgba(20,30,50,.13)';g.beginPath();g.ellipse(x,y,5+f*10,3+f*4,.3,0,Math.PI*2);g.fill();}
    if(p.type==='magma'){g.strokeStyle='#ffc674';g.lineWidth=2.3;for(let i=0;i<5;i++){g.beginPath();g.moveTo(-62,i*24-48);for(let j=0;j<6;j++)g.lineTo(j*25-60,i*24-48+Math.sin(j*3+i)*8);g.stroke();}}
    else{g.strokeStyle='rgba(240,250,255,.14)';g.lineWidth=5;for(let i=0;i<4;i++){g.beginPath();g.ellipse(0,i*26-38,70,12,-.22,0,Math.PI*2);g.stroke();}}
    g.restore();g.strokeStyle=cols[0];g.lineWidth=1.5;g.beginPath();g.arc(0,0,r+1,0,Math.PI*2);g.stroke();if(cache.size>=80)cache.delete(cache.keys().next().value);cache.set(key,c);return c;
  }
  function drawParticles(ctx, particles) {
    for (const p of particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      if(p.kind==='shard'){
        ctx.translate(p.x,p.y);ctx.rotate(p.angle);ctx.beginPath();ctx.moveTo(p.size*1.5,0);ctx.lineTo(-p.size,p.size*.65);ctx.lineTo(-p.size*.55,-p.size*.85);ctx.closePath();ctx.fill();
      }else if(p.kind==='wave'){
        const progress=1-p.life/p.maxLife;
        ctx.strokeStyle=p.color;ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(p.x,p.y,4+p.size*progress,0,Math.PI*2);ctx.stroke();
      }else{
        ctx.beginPath();ctx.arc(p.x,p.y,p.size,0,Math.PI*2);ctx.fill();
      }
      ctx.restore();
    }
  }

  return {
    preview(ctx,skin,width,height){drawHull(ctx,width/2,height/2,-Math.PI/2,skin,Math.min(width,height)/34,0);},
    render(ctx, width, height, camera, worldData, ship, shipSkin, trail, particles, score, invulnerableTimer, time, guide=true, debug={}) {
      const palette = getActivePalette(score);

      drawBackground(ctx, width, height, camera.x, camera.y, palette);

      ctx.save();
      ctx.translate(width * 0.5, height * 0.5);
      ctx.scale(camera.zoom, camera.zoom);
      ctx.translate(-camera.x, -camera.y);

      const wall=CONFIG.maxHorizontalOut,top=camera.y-height/(2*camera.zoom)-5,bottom=camera.y+height/(2*camera.zoom)+5;
      // The playable strip is fixed horizontally; clip the game to it.
      ctx.save();ctx.beginPath();ctx.rect(-wall,top,wall*2,bottom-top);ctx.clip();
      const visible=(o,pad=160)=>Math.abs(o.x-camera.x)<width/(2*camera.zoom)+pad&&Math.abs(o.y-camera.y)<height/(2*camera.zoom)+pad;
      for (const p of worldData.planets) {
        if(!visible(p))continue;
        drawPlanet(ctx, p, palette, ship.planet && ship.planet.id === p.id,ship);
      }

      for (const bh of worldData.blackHoles) {
        if(!visible(bh,220))continue;
        if(bh.kind==='asteroid')drawFlightAsteroid(ctx,bh,time);else drawBlackHole(ctx,bh,palette,time);
      }

      for (const c of worldData.crystals) {
        if(visible(c))drawCrystal(ctx, c, time);
      }

      if (ship.alive) {
        drawShip(ctx, ship, shipSkin, trail, invulnerableTimer, time, guide||debug.trajectory);
        if(debug.hitboxes){ctx.strokeStyle='#6dff93';ctx.lineWidth=1;for(const p of worldData.planets){ctx.beginPath();ctx.arc(p.x,p.y,p.orbitRadius+14,0,Math.PI*2);ctx.stroke();if(p.hasGuard){ctx.beginPath();ctx.arc(p.x+Math.cos(p.guardAngle)*p.orbitRadius,p.y+Math.sin(p.guardAngle)*p.orbitRadius,p.guardRadius+CONFIG.shipRadius-2,0,Math.PI*2);ctx.stroke();}}for(const h of worldData.blackHoles){const a=h.kind==='asteroid'?PHYSICS.asteroidAt(h,time):h;ctx.beginPath();ctx.arc(a.x,a.y,h.kind==='asteroid'?h.radius+CONFIG.shipRadius:h.coreRadius+CONFIG.shipRadius*.65,0,Math.PI*2);ctx.stroke();}ctx.beginPath();ctx.arc(ship.x,ship.y,CONFIG.shipRadius,0,Math.PI*2);ctx.stroke();}
        if(debug.trajectory){const s={...ship,planet:ship.planet?{...ship.planet}:null};if(s.state==='ORBIT')PHYSICS.launch(s);const ps=worldData.planets.map(p=>({...p}));ctx.strokeStyle='#9af7df';ctx.setLineDash([3,5]);ctx.beginPath();ctx.moveTo(s.x,s.y);for(let i=0;i<120;i++){const hit=PHYSICS.fly(s,ps,worldData.blackHoles,time+i*STEP,STEP);ctx.lineTo(s.x,s.y);if(hit.dead||hit.land)break;}ctx.stroke();ctx.setLineDash([]);}
      }

      drawParticles(ctx, particles);
      ctx.restore();
      // Dim the void and mark the lethal boundary at the exact physics coordinate.
      const outside=width/(2*camera.zoom)+5;
      ctx.fillStyle='rgba(4,8,17,.74)';ctx.fillRect(-outside,top,Math.max(0,outside-wall),bottom-top);ctx.fillRect(wall,top,Math.max(0,outside-wall),bottom-top);
      for(const x of [-wall,wall]){ctx.strokeStyle='rgba(255,132,151,.65)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x,top);ctx.lineTo(x,bottom);ctx.stroke();}
      ctx.restore();
    }
  };
})();
