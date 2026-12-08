(function ads(F){
 // Provider must supply showRewarded(kind) resolving strictly true after confirmed completion.
 let provider=null,busy=false;
 F.Ads={configure(p){provider=p&&typeof p.showRewarded==="function"?p:null;},get available(){return !!provider;},async request(kind){if(!provider||busy)return false;busy=true;try{return await provider.showRewarded(kind)===true;}catch{return false;}finally{busy=false;}}};
})(globalThis.FruitFusion ||= {});
