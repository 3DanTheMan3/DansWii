// drives a camera round a track and makes a contact sheet: node ktour.js rise,harbor [n]
const {open}=require('./pw');const {execFileSync}=require('child_process');(async()=>{const L=process.argv[2].split(','),n=+process.argv[3]||12;const o=await open({w:640,h:360});const p=await o.mk();await p.evaluate(()=>{Store.make({name:'Dan',color:'#3867d6'});UI.me();UI.home();Store.dev.quality='mid';UI.qual();R.off=true});
for(const t of L){await p.evaluate(t=>{UI.opts.kart={mode:'race',track:t,cls:'standard',lvl:2,field:1,laps:3,items:0,auto:1,help:1,dir:0,cup:'a',arena:'bowl'};UI.play('kart');const g=UI.game;g.humans[0].rdy=true;for(let i=0;i<2000&&g.st!=='race';i++)g.step(1/60);document.querySelector('#hud').style.display='none'},t);
for(let k=0;k<n;k++){await p.evaluate(f=>{const g=UI.game,r=g.hum[0];r.put(f*g.T.N,0);r.v=0;r.fallT=0;const D=R.draw;R.draw=()=>{};try{for(let i=0;i<40;i++)g.draw(1/20)}finally{R.draw=D}R.off=false;const rq=window.requestAnimationFrame;window.requestAnimationFrame=()=>0;const st=g.step;g.step=()=>{};UI.last=performance.now()-16;UI.frame(performance.now());g.step=st;R.off=true;window.requestAnimationFrame=rq},k/n+.01);await p.waitForTimeout(150);await p.screenshot({path:`/tmp/kt${k}.png`,timeout:90000})}
await p.evaluate(()=>UI.quit());execFileSync('python3',['-c',`
import cv2,numpy as np
a=[cv2.imread(f'/tmp/kt{i}.png') for i in range(${n})]
for i,x in enumerate(a): cv2.putText(x,str(round(i/${n}+.01,2)),(8,350),0,.8,(255,255,255),3)
while len(a)%4: a.append(np.zeros_like(a[0]))
cv2.imwrite('/tmp/kt_${t}.jpg',np.vstack([np.hstack(a[i:i+4]) for i in range(0,len(a),4)]),[1,85])`])}process.exit(0)})()
