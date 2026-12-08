(function audio(F){
 F.Audio=class{constructor(){this.enabled=true;this.lastImpact=0;this.lastWarn=0;}
 unlock(){if(!this.enabled)return;try{const A=globalThis.AudioContext||globalThis.webkitAudioContext;if(!A)return;this.ctx||=new A();if(this.ctx.state==="suspended")this.ctx.resume().catch(()=>{});}catch{}}
 tone(f,d=.12,vol=.065,end=f){if(!this.enabled||!this.ctx||this.ctx.state!=="running")return;const c=this.ctx,now=c.currentTime,o=c.createOscillator(),g=c.createGain();o.type="sine";o.frequency.setValueAtTime(f,now);o.frequency.exponentialRampToValueAtTime(end,now+d);g.gain.setValueAtTime(.001,now);g.gain.exponentialRampToValueAtTime(vol,now+.015);g.gain.exponentialRampToValueAtTime(.001,now+d);o.connect(g);g.connect(c.destination);o.start(now);o.stop(now+d+.02);}
 play(event,detail={}){if(event==="impact"){const now=Date.now();if(now-this.lastImpact<120)return;this.lastImpact=now;this.tone(140,.07,.022,90);}else if(event==="drop")this.tone(420,.09,.04,230);else if(event==="merge")this.tone(440+detail.type*42,.18,.065,650+detail.type*45);else if(event==="power")this.tone(660,.22,.07,310);else if(event==="warning"){const now=Date.now();if(now-this.lastWarn<3000)return;this.lastWarn=now;this.tone(280,.22,.035,200);}else if(event==="won"||event==="record"){this.tone(520,.32,.07,1040);}else if(event==="lost")this.tone(330,.4,.055,130);}
 };
})(globalThis.FruitFusion ||= {});
