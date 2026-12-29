// pictures of every place without buttons or scores: node gallery.js [game,game] -> /tmp/g_<game>.jpg
const {open}=require('./pw');const fs=require('fs');const {execFileSync}=require('child_process');
const only=process.argv[2]?.split(',');const BR='g.hum.forEach(h=>g.ready&&g.ready(h))',FT='g.H.forEach(h=>{h.rdy=1})';
const P={
 kart:{k:'track',o:{mode:'race',cls:'standard',lvl:2,field:7,laps:3,items:1,auto:1,help:1,dir:0},title:'Kart Racing'},
 bowling:{k:'alley',o:{mode:'classic'},s:200,title:'Bowling'},
 tennis:{k:'court',o:{mode:'single'},s:500,title:'Tennis'},
 golf:{title:'Golf'},
 hoops:{k:'court',o:{mode:'shoot'},s:200,title:'Basketball'},
 brawl:{k:'arena',o:{mode:'brawl',field:4},js:BR,s:560,skip:['any'],title:'Platform Brawl'},
 fighter:{k:'stage',o:{mode:'versus'},js:FT,s:900,title:'Death Match'},
 swords:{k:'stage',o:{mode:'duel'},s:330,title:'Sword Fighting'},
 boxing:{k:'place',o:{mode:'versus'},s:500,title:'Boxing'},
 rocket:{k:'dome',o:{mode:'match'},s:900,title:'Rocket Soccer'},
 soccer:{k:'ground',o:{mode:'pens'},s:300,skip:['own'],title:'Soccer'},
 ragdoll:{k:'map',o:{mode:'ffa'},s:260,skip:['any'],title:'Ragdoll Brawl'},
 shooter:{title:'Arena Shooter'},
 traps:{k:'map',o:{mode:'match'},skip:['any'],title:'Trap Builder'},
 puzzle:{k:'ch',o:{mode:'story'},s:120,title:'Co-op Puzzle'},
};
(async()=>{const o=await open({w:960,h:600});const p=await o.mk();await p.addStyleTag({content:'#hud,#ui,#touch,#toasts,#rings,.tags{visibility:hidden!important}#hud *{visibility:hidden!important}#hud canvas.tb-cv{visibility:visible!important}'});
await p.evaluate(()=>{Store.make({name:'Dan',color:'#3867d6',look:{v:2,skin:1,hair:6,hc:2,body:2,ht:2,top:1,bot:0,es:0,ec:1}});UI.me();UI.home();Store.dev.quality='high';UI.qual();R.off=true;UI.localOn=true;R.blur=0;UI.speed=()=>{R.blur=0};window.SNAP=(cam,n=40)=>{const g=UI.game,D=R.draw;R.draw=()=>{};try{for(let i=0;i<n;i++)g.draw(1/20)}finally{R.draw=D}while(Face.q.size)Face.shoot();const V0=R.view;let d=0;if(cam)R.view=v=>{if(d)return;d=1;return V0.call(R,{...v,x:0,y:0,w:R.w,h:R.h,eye:cam[0],target:cam[1],fov:cam[2]||46,minH:0,id:99,focus:cam[1],far:900})};const st=g.step;g.step=()=>{};R.off=false;const rq=window.requestAnimationFrame;window.requestAnimationFrame=()=>0;UI.last=performance.now()-16;try{UI.frame(performance.now())}finally{R.view=V0;R.off=true;g.step=st;window.requestAnimationFrame=rq}}});
const list=[];for(const id in P){if(only&&!only.includes(id))continue;const c=P[id],T=[];const shot=async(name)=>{await p.waitForTimeout(150);const f=`/tmp/g_${id}_${T.length}.png`;await p.screenshot({path:f,timeout:120000});T.push([f,name])};
 if(id==='golf'){for(let h=0;h<9;h++){const nm=await p.evaluate(h=>{if(UI.playing)UI.quit();UI.play('golf',{...UI.optsFor('golf'),mode:'stroke',holes:h<3?'a':h<6?'b':'c',field:0,wind:1});const g=UI.game;while(g.list[g.hi]!==h){g.hi=g.list.indexOf(h)-1;g.nextHole()}if(!g.H.land)g.H.mesh();const H=g.H,q=g.pl[0];g.st='play';g.t=9;q.st='aim';const at=s=>{const i=H.S.findIndex(x=>x>=s);return H.L[Math.max(0,i)]},b=[0,0];g.put(q,[b[0],0,b[1]]);g.redef(q);g.pn[0].cm=null;SNAP(null,30);return HOLES[h].name||HOLES[h].n||HOLES[h][0]},h);await shot(nm)}}
 else if(id==='shooter'){for(let m=0;m<6;m++)for(const v of [0,3]){const nm=await p.evaluate(([m,v])=>{if(UI.playing)UI.quit();UI.play('shooter',{...UI.optsFor('shooter'),mode:'ffa',map:m});const g=UI.game;g.hum.forEach(h=>h.a.ok=1);for(let i=0;i<900&&g.st!=='play';i++)g.step(1/60);for(let i=0;i<200;i++)g.step(1/60);const [X,Z]=g.map.size.map(q=>q/2),S=g.map.spawn;SNAP(v?[[X*.6,Z*1.35,Z*1.6],[0,0,1],52]:[[S[0][0][0]+.6,S[0][0][1]+1.65,S[0][2][2]+.6],[S[0][0][0]+12,1.4,S[0][2][2]-3],62],10);return g.map.name+(v?', from above':'')},[m,v]);await shot(nm)}}
 else{const V=await p.evaluate(([id,k])=>GAMES[id].opts.find(o=>o.id===k).values,[id,c.k]);for(const [v,nm] of V){if(c.skip?.includes(v))continue;await p.evaluate(async([id,c,v])=>{if(UI.playing)UI.quit();UI.play(id,{...UI.optsFor(id),...c.o,[c.k]:v});const g=UI.game;if(id==='kart'){g.humans[0].rdy=true;for(let i=0;i<2000&&g.st!=='race';i++)g.step(1/60);const r=g.hum[0],F={rise:.3,harbor:.3,library:.3,orchard:.3,copper:.3,green:.3,quarry:.3,clock:.3};const N=g.T.N;(g.R||g.K||[]).forEach?.(()=>{});r.put(F[v]*N,0);r.v=0;SNAP(null,40);return}if(id==='traps'){for(let i=0;i<120*60&&!(g.st==='run'&&g.t>.9);i++){for(const h of g.hum){if(i%90===0)h.pad.hits.A=1;h.pad.x=g.st==='run'?1:Math.sin(i/90);h.pad.y=Math.cos(i/70)}g.step(1/120)}SNAP(null,2);return}if(c.js)new Function('g',c.js)(g);for(let i=0;i<c.s;i++){g.step(1/120);if(i%2)FX.step(1/60)}SNAP(null,60)},[id,c,v]);await shot(nm)}}
 await p.evaluate(()=>UI.playing&&UI.quit());fs.writeFileSync('/tmp/g_'+id+'.json',JSON.stringify({title:c.title,T}));console.log(id,T.length);list.push(id)}
process.exit(0)})()
