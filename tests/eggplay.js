// every secret of the games, set off the way a player would as far as a test can. node eggplay.js [game,game]
const {open}=require('./pw');(async()=>{let bad=0;const only=process.argv[2]?.split(',');const o=await open({w:640,h:360});const p=await o.mk();p.on('pageerror',e=>{console.log('ERR',e.message);bad++});p.on('console',m=>{if(/egg /.test(m.text())){console.log('!!',m.text());bad++}});
await p.evaluate(()=>{window.PARLOR_NET=1;Store.make({name:'Dan',color:'#3867d6'});UI.me();UI.home();Store.dev.quality='low';UI.qual();R.off=true;UI.localOn=true;
window.GO=(id,mode,opt,secs=5)=>{UI.play(id,{...UI.optsFor(id),...opt},mode);const g=UI.game;for(let i=0;i<120*secs;i++){for(const h of g.hum||g.humans||[]){const P=h.pad||h.who?.pad;if(!P)continue;if(i%160===40){P.hits.A=1;P.b|=1}if(i%160===60)P.b=0}if(g.ready&&(g.st==='pick'))g.hum.forEach(h=>{if(!h.rdy)g.ready(h)});g.step(1/120)}return g};
/* f(g,t) runs before every step */
window.RUN=(s,f)=>{const g=UI.game;for(let i=0;i<s*120;i++){f?.(g,i/120);g.step(1/120);if(i%8===7){Eggs.draw(8/120);if(i%160===159){while(Face.q.size)Face.shoot();R.begin();g.draw(8/120);R.end()}}}};
window.PAD=()=>{const h=(UI.game.hum||UI.game.humans)[0];return h.pad||h.who?.pad||h.w?.pad}});
const T={
'kart.back':()=>{const g=GO('kart','race',{},7);for(let i=0;i<120*30&&g.st!=='race';i++)g.step(1/120);const r=g.hum[0];RUN(6,()=>{r.v=-4})},
'kart.picnic':()=>{const g=UI.game,r=g.hum[0];r.v=12;RUN(.3,()=>{r.v=12});RUN(9,()=>{r.v=0;r.stall=0})},
'bowling.duck':()=>{const g=GO('bowling',undefined,{},4);RUN(.2);for(let i=0;i<3;i++)AU.play('gutter');RUN(3)},
'bowling.snail':()=>{const g=GO('bowling',undefined,{cpu:0},3);g.shot={a:0,v:4.6,h:0};g.st='walk';g.t=0;RUN(6,()=>{})},
'tennis.moon':()=>{const g=GO('tennis',undefined,{},6);const d=Eggs.draw;RUN(1,()=>{g.st='rally';g.name='Lob';g.hit={...(g.hit||{}),s:g.hum[0].s??0};g.b.p=[0,5,0];g.b.v=[0,0,0];g.t=0})},
'tennis.gold':()=>{const g=UI.game;RUN(.4,()=>{g.rally=12})},
'fighter.truce':()=>{const g=GO('fighter',undefined,{},4);const hp=g.F.map(f=>f.hp);RUN(16,()=>{g.F.forEach((f,i)=>{f.hp=hp[i]});g.time=g.clk=g.tm=60;if(g.st!=='fight')g.st='fight'})},
'fighter.heads':()=>{const g=GO('fighter',undefined,{},4),f=g.F.find(f=>f.w.human);RUN(5,(g,t)=>{g.F.forEach(q=>{if(q!==f)q.st='idle'});f.st=t%.6<.3?'crouch':'idle';f.hp=100})},
'brawl.hang':()=>{const g=GO('brawl',undefined,{},5);const m=g.M.find(m=>m.w.human);RUN(8,()=>{const L=g.L?.[0]||g.ledges?.[0]||m.ledge||{x:4,s:-1,y:0};m.ledge=L;m.st='ledge';m.n=3;PAD().b=0})},
'brawl.high':()=>{const g=GO('brawl',undefined,{},5),m=g.M.find(m=>m.w.human);RUN(.3,()=>{m.y=9;m.x=0;m.gone=0})},
'rocket.roof':()=>{const g=GO('rocket',undefined,{},6);const c=g.hc[0];RUN(.5,()=>{c.p[1]=15;c.p[0]=0;c.p[2]=0;c.v=[0,3,0]})},
'rocket.nap':()=>{const g=UI.game,c=g.hc[0];for(let i=0;i<120*8&&g.st!=='play';i++)g.step(1/120);const at=[...c.p];at[1]=.4;RUN(13,()=>{c.p=[...at];c.v=[0,0,0];if(g.st!=='play')g.st='play'})},
'puzzle.choir':()=>{const g=GO('puzzle',undefined,{},4);RUN(8,()=>{const[a,b]=g.L;if(b){a.on=b;a.in=0;a.x=b.x;a.y=b.y+b.h}})},
'puzzle.nap':()=>{const g=UI.game;PAD().b=0;PAD().x=0;RUN(18)},
'hoops.sky':()=>{const g=GO('hoops',undefined,{},4);const P=PAD();RUN(5,()=>{P.b=1})},
'hoops.miss':()=>{const g=UI.game,h=g.hum[0];for(let k=0;k<5;k++){(g.balls||=[]).push({p:[3,.2,3],v:[0,0,0],q:[0,0,0,1],own:h,why:'x',t:3,dead:1,r:0,w:[0,0,0],step:()=>0});RUN(.2)}},
'golf.duck':()=>{const g=GO('golf',undefined,{},6);RUN(.2);AU.play('splash');AU.play('splash');RUN(1)},
'golf.walk':()=>{const g=UI.game;RUN(33)},
'swords.fish':()=>{const g=GO('swords',undefined,{},5);const f=g.F.find(f=>f.w.human);RUN(8,(g,t)=>{for(const q of g.F){q.x=q===f?-1.6:1.6;q.z=0;q.out=0;q.vx=q.vz=0;q.st=q===f?q.st:0}PAD().b=1<<BTN.indexOf('B');if(!window.zz){window.zz=1}})},
'swords.dive':()=>{for(let i=0;i<3;i++)AU.play('splash');RUN(.3)},
'boxing.paws':()=>{const g=GO('boxing',undefined,{},5);const f=g.F.find(f=>!f.w.cpu);RUN(.4,()=>{f.s1.dod=5;f.s1.th=0})},
'boxing.shell':()=>{const g=UI.game,f=g.F.find(f=>!f.w.cpu);RUN(9,()=>{f.g=1;g.st='fight'})},
'soccer.beach':()=>{const g=GO('soccer','match',{},6);g.T1=-9;g.post();RUN(1)},
'soccer.statue':()=>{PAD().b=0;PAD().x=PAD().y=0;RUN(26)},
'traps.air':()=>{UI.play('traps',{...UI.optsFor('traps'),map:1,cpu:0});const g=UI.game;for(let i=0;i<120*70&&!(g.st==='run'&&g.t>.3);i++){if(i%60===0)Local.pad.hits.A=1;g.step(1/120);if(g.st==='crate'||g.st==='place')g.pieces.length=0}RUN(6,()=>{const r=g.R.find(r=>!r.p.cpu);r.st='run';r.x=g.map.S[0];r.y=9;r.vy=0;r.vx=0})},
'traps.slide':()=>{RUN(5,g=>{const r=g.R.find(r=>!r.p.cpu);g.st='run';r.st='run';r.sl=1})},
'ragdoll.hug':()=>{const g=GO('ragdoll',undefined,{map:0},5);const h=g.hum[0];RUN(7,()=>{h.r.held=()=>({r:g.P.find(p=>p.cpu)?.r||{}})})},
'ragdoll.fly':()=>{const g=UI.game,h=g.hum[0];RUN(.2,()=>{h.r.P[1]=7.5})},
'shooter.heads':()=>{const g=GO('shooter',undefined,{},6);const a=g.A.find(a=>a.p?.human);RUN(5,(g,t)=>{a.cr=t%.6<.3?1:0})},
'shooter.tour':()=>{const g=UI.game,a=g.A.find(a=>a.p?.human);const n=a.fired;RUN(41,()=>{a.fired=n;if(g.st!=='play')g.st='play';a.st='live';a.hp=100;a.sq=Math.max(a.sq||0,61)})},
};
for(const [id,f] of Object.entries(T)){if(only&&!only.includes(id.split('.')[0]))continue;let e='';try{e=await p.evaluate(([f,id])=>{try{(0,eval)('('+f+')')()}catch(x){return x.stack.split('\n').slice(0,3).join(' | ')}return ''},[f.toString(),id])}catch(x){e=x.message.slice(0,200)}const on=await p.evaluate(id=>Eggs.has(id),id);if(!on||e)bad++;console.log(on&&!e?'ok  ':'FAIL',id,e)}
await o.done();console.log(bad?'BAD '+bad:'all good')})()
