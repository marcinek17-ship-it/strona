/* Provider must resolve true ONLY after confirmed reward/display. No provider = no ads. */
const ADS=(()=>{
  let provider=null,busy=false,rounds=0,last=0;
  async function show(kind){
    if(busy||typeof provider?.[kind]!=='function')return false;
    busy=true;AUDIO.suspendForAd();
    try{const ok=await provider[kind]()===true;if(ok){last=Date.now();rounds=0;}return ok;}
    catch{return false;}finally{busy=false;AUDIO.resumeAfterAd();}
  }
  return {setProvider(p){provider=p||null;},isAdActive:()=>busy,
    available:()=>!busy&&typeof provider?.rewarded==='function',recordRoundEnd:()=>rounds++,
    shouldShowInterstitial:()=>!busy&&typeof provider?.interstitial==='function'&&rounds>=6&&Date.now()-last>=90000,
    showRewarded:()=>show('rewarded'),showInterstitial:()=>show('interstitial')};
})();