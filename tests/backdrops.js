// the painted back wall of every home screen model: the real place, without its people. node backdrops.js [ids]  -> parlor/art/set_<id>.jpg
const {open}=require('./pw');const {execFileSync}=require('child_process');(async()=>{const only=process.argv[2]?.split(',');const o=await open({w:1152,h:432});const p=await o.mk();await p.addStyleTag({content:'#hud,#ui,#touch,#toasts,#rings{visibility:hidden!important}'});await p.evaluate(()=>{Store.make({name:'Dan',color:'#3867d6'});UI.me();UI.home();Store.dev.quality='high';UI.qual();R.off=true;UI.localOn=true;Store.dev.blur=false});
const S={
kart:{opt:{track:'rise'},s:8,js:'g=>{const T=g.T,i=Math.floor(T.N*.12),s=T.S[i],q=T.S[(i+9)%T.N];return [[s.x,s.y+5,s.z],[q.x,q.y+4.6,q.z],58]}'},
bowling:{s:2,js:'g=>[[-1.9,1.25,-1.2],[4,1.0,-4.6],52]'},
tennis:{opt:{court:'clay'},s:2,js:'g=>[[-4.6,2.3,2],[10,2.6,-1.2],52]'},
fighter:{opt:{stage:'temple'},s:3,js:'g=>[[0,1.35,4.4],[0,1.45,-3],56]'},
brawl:{opt:{arena:'falls'},s:1.5,js:'g=>[[1.5,2.6,7],[1.5,2.9,-6],62]'},
rocket:{s:1,js:'g=>[[4,3.2,30],[-2,5.2,-30],52]'},
puzzle:{opt:{ch:0},s:1,js:'g=>[[8,2.6,7.5],[8,2.5,-6],50]'},
hoops:{opt:{court:'beach'},s:1,js:'g=>[[-3.5,1.8,7.5],[13,2.4,-1],58]'},
golf:{s:4,js:'g=>{const H=g.H,p=H.pin,t=g.pl[0].b,d=V.norm([p[0]-t[0],0,p[2]-t[2]]);return [[p[0]-d[0]*24,p[1]+3.4,p[2]-d[2]*24],[p[0]+d[0]*20,p[1]+4.2,p[2]+d[2]*20],50]}'},
swords:{s:2,js:'g=>[[0,1.5,5.6],[0,2.0,-8],60]'},
boxing:{opt:{place:'beach'},s:2,js:'g=>[[0,1.9,1.4],[0,1.75,-9],64]'},
soccer:{s:2,js:'g=>[[30,2.4,6],[33,4.4,-36],52]'},
ragdoll:{opt:{map:0},s:1,js:'g=>[[0,2.4,5],[0,2.0,-12],62]'},
shooter:{opt:{map:1},s:4.5,js:'g=>{const a=g.A[0].pos;return [[0,2.2,14],[0,3.0,-14],60]}'}};
let n=0;const done=[];for(const id in S){if(only&&!only.includes(id))continue;const c=S[id];await p.evaluate(async([id,c])=>{UI.play(id,{...UI.optsFor(id),...c.opt});const g=UI.game;Eggs.leave();g.hum?.forEach(h=>{if(g.ready&&g.st==='pick')try{g.ready(h)}catch(e){}});for(let i=0;i<120*c.s||id==='kart'&&!(g.T&&g.hum?.[0]?.x!==undefined)&&i<120*40;i++){for(const h of g.hum||g.humans||[]){const P=h.pad||h.who?.pad;if(P&&i%60===20)P.hits.A=1}g.step(1/120)}FX.clear();const D=R.draw,PD=People.draw,BD=typeof Buggy!=='undefined'&&Buggy.draw;let hide=0;R.draw=function(){if(!hide)return D.apply(R,arguments)};People.draw=function(){hide++;try{return PD.apply(People,arguments)}finally{hide--}};if(BD)Buggy.draw=function(){hide++;try{return BD.apply(Buggy,arguments)}finally{hide--}};if(g.worker)g.worker=()=>{};if(g.drawBall)g.drawBall=()=>{};while(Face.q.size)Face.shoot();const cam=(0,eval)('('+c.js+')')(g),v0=R.view;let once=0;R.view=function(o){if(o.small||once)return;once=1;v0.call(R,{...o,x:0,y:0,w:R.w,h:R.h,eye:cam[0],target:cam[1],fov:cam[2]*.62,minH:0,up:undefined,only:undefined,id:undefined,near:.1,focus:undefined})};while(Face.q.size)Face.shoot();const fs0=Face.shoot;Face.shoot=()=>{};const raf=window.requestAnimationFrame;window.requestAnimationFrame=()=>0;R.off=false;for(let i=0;i<3;i++){once=0;FX.clear();UI.last=performance.now()-16;UI.frame(performance.now());await new Promise(r=>setTimeout(r,150))}R.off=true;window.requestAnimationFrame=raf;Face.shoot=fs0;R.view=v0;R.draw=D;People.draw=PD;if(BD)Buggy.draw=BD},[id,c]);await p.waitForTimeout(200);await p.screenshot({path:`/tmp/bd_${id}.png`});done.push(id);await p.evaluate(()=>{UI.quit();UI.home()})}await o.done();
execFileSync('python3',['-c',`
import cv2,numpy as np
a=[]
for i in '${done.join(',')}'.split(','):
    x=cv2.resize(cv2.imread(f'/tmp/bd_{i}.png'),(864,324),interpolation=cv2.INTER_AREA);cv2.imwrite(f'/home/claude/parlor/art/set_{i}.jpg',x,[1,82]);y=x.copy();cv2.putText(y,i,(8,26),0,.8,(0,0,255),2);a.append(y)
while len(a)%2:a.append(np.zeros_like(a[0]))
cv2.imwrite('/tmp/bd.jpg',np.vstack([np.hstack(a[i:i+2]) for i in range(0,len(a),2)]),[1,86])`])})()
