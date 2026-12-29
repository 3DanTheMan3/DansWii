// every game on a phone held both ways, with its real controls: contact sheets in /tmp/tpa.jpg, tpb.jpg
const {open}=require('./pw');const {execFileSync}=require('child_process');(async()=>{const o=await open({w:852,h:393,touch:true});await o.cx.close().catch(()=>{});const L=(process.argv[2]||'kart,bowling,tennis,boxing,hoops,golf,swords,soccer,fighter,brawl,rocket,puzzle,traps,ragdoll,shooter').split(',');for(const [w,h] of [[852,393],[393,852]]){const cx=await o.b.newContext({viewport:{width:w,height:h},deviceScaleFactor:1,hasTouch:true,isMobile:true});await cx.route(/googleapis|gstatic|jsdelivr/,r=>r.abort());await cx.addInitScript(()=>{window.PARLOR_NET='tab';window.PARLOR_NOTUT=true});const p=await cx.newPage();p.on('pageerror',e=>console.log('ERR',e.message,e.stack?.slice(0,300)));await p.goto(o.url);await p.evaluate(w=>{Store.dev.quality='low';UI.qual();Store.make({name:'Dan',color:'#3867d6'});Store.dev.appAsk=1;Store.dev.sideTip=1;document.body.classList.add('touch');Local.usedTouch=true;UI.me();UI.home();const D=document.documentElement.style;D.setProperty(w>500?'--sl':'--st','59px');if(w>500)D.setProperty('--sr','59px');D.setProperty('--sb',w>500?'21px':'34px');window.RQ=window.requestAnimationFrame},w);
for(const id of L){try{await p.evaluate(id=>{window.requestAnimationFrame=()=>0;R.off=true;if(UI.playing)UI.quit();UI.play(id,UI.optsFor(id));const g=UI.game;for(let i=0;i<9000;i++){if(i%40===0)for(const q of g.P||[])if(!q.cpu&&q.pad&&i<8200&&['pick','garage','kits','intro','ready','how','card'].includes(g.st))q.pad.hits.A=1;g.step?.(1/120);if(i>900&&!['pick','garage','kits','intro','ready','how','card','count','in'].includes(g.st))break;if(UI.scr!=='game')break}for(const e of document.querySelectorAll('.banner'))e.remove();const D=R.draw;R.draw=()=>{};try{for(let i=0;i<30;i++)UI.game?.draw?.(1/20)}catch(e){}finally{R.draw=D}R.off=false;UI.last=performance.now()-16;UI.frame(performance.now());UI.frame(performance.now()+16)},id);await p.waitForTimeout(250);await p.screenshot({path:`/tmp/tp_${id}_${w}.png`,timeout:90000})}catch(e){console.log(id,w,e.message.slice(0,200))}}await cx.close()}
execFileSync('python3',['-c',`
import cv2,numpy as np
L='${L.join(',')}'.split(',')
def g(n,w):
  x=cv2.imread(f'/tmp/tp_{n}_{w}.png');return x if x is not None else np.zeros((393 if w>500 else 852,w,3),np.uint8)
a=[g(n,852) for n in L]
while len(a)%3: a.append(np.zeros_like(a[0]))
cv2.imwrite('/tmp/tpa.jpg',np.vstack([np.hstack(a[i:i+3]) for i in range(0,len(a),3)]),[1,82])
b=[cv2.resize(g(n,393),(300,650),interpolation=cv2.INTER_AREA) for n in L]
while len(b)%8: b.append(np.zeros_like(b[0]))
cv2.imwrite('/tmp/tpb.jpg',np.vstack([np.hstack(b[i:i+8]) for i in range(0,len(b),8)]),[1,84])`]);process.exit(0)})()
