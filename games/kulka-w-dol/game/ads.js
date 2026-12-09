/* Optional future provider; absent by default. */
const DownBallAds=(()=>{
 let provider=null,rounds=0,last=0,busy=false;
 return {setProvider(p){provider=p||null;},end(){rounds++;},available(){return !busy&&typeof provider?.interstitial==='function'&&rounds>=6&&Date.now()-last>=90000;},
 async show(){if(!this.available())return false;busy=true;try{const ok=await provider.interstitial()===true;if(ok){rounds=0;last=Date.now();}return ok;}catch{return false;}finally{busy=false;}}};
})();