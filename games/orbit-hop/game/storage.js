const STORAGE=(()=>{
  const integer=v=>typeof v==='number'&&Number.isFinite(v)?Math.max(0,Math.min(Number.MAX_SAFE_INTEGER,Math.floor(v))):0;
  function normalize(raw){
    const r=raw&&typeof raw==='object'?raw:{};
    const unlocked=['viper',...SHIPS.filter(s=>s.id!=='viper'&&Array.isArray(r.unlockedShips)&&r.unlockedShips.includes(s.id)).map(s=>s.id)];
    return {version:3,records:{classic:Math.max(integer(r.bestScore),integer(r.records?.classic)),rush:integer(r.records?.rush),hardcore:integer(r.records?.hardcore)},
      crystals:integer(r.crystals),unlockedShips:unlocked,selectedShip:unlocked.includes(r.selectedShip)?r.selectedShip:'viper',
      mode:Object.hasOwn(MODES,r.mode)?r.mode:'classic',lang:r.lang==='en'?'en':'pl',muted:r.muted===true,seenHelp:r.seenHelp===true};
  }
  function load(){try{return normalize(JSON.parse(localStorage.getItem(CONFIG.storageKey)));}catch{return normalize(null);}}
  function write(data,debug=false){if(!debug)try{localStorage.setItem(CONFIG.storageKey,JSON.stringify(data));}catch{}}
  function select(data,id){const s=SHIPS.find(s=>s.id===id);if(!s)return false;
    if(!data.unlockedShips.includes(id)){if(data.crystals<s.cost)return false;data.crystals-=s.cost;data.unlockedShips.push(id);}
    data.selectedShip=id;return true;}
  function score(data,mode,n){data.records[mode]=Math.max(data.records[mode],integer(n));}
  return {normalize,load,write,select,score};
})();