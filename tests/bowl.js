const {BowlSim,bowlScore,bowlBest}=require('./load')(['engine.js','bowling.js'],'{BowlSim,bowlScore,bowlBest}');
const eq=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b)){console.log('FAIL',m,a,b);process.exitCode=1}else console.log('ok',m)};
eq(bowlScore([...Array(9).fill([10]),[10,10,10]]).pop(),300,'perfect game');
eq(bowlScore([...Array(9).fill([5,5]),[5,5,5]]).pop(),150,'all spares');
eq(bowlScore(Array(10).fill([9,0])).pop(),90,'open game');
eq(bowlScore([[10],[7,3],[9,0],[10],[0,8],[8,2],[0,6],[10],[10],[10,8,1]]).pop(),167,'mixed game');
eq(bowlScore([[10],[10]]),[],'strikes wait for bonus');eq(bowlBest([]),300,'best possible at start');eq(bowlBest([[9,0]]),279,'best after open');
const t0=Date.now();let grid={};
for(const sp of [6.5,8,9.5])for(const [nm,hk] of [['straight',0],['hook',-.6]]){const h=Array(11).fill(0);let n=0,row='';for(let x=-.3;x<=.301;x+=.03){const s=new BowlSim();const d=s.run(hk?x+.25:x,hk?.012:0,sp,hk);h[d]++;n++;row+=d===10?'X':d;}console.log(sp,nm,row,'avg',(h.reduce((a,b,i)=>a+b*i,0)/n).toFixed(1));}
console.log('ms per throw',(Date.now()-t0)/126);
{const s=new BowlSim();s.throw(0,0,8,0);let n=0;while(!s.done&&n++<2600)s.step(1/120);console.log('centre: t',s.t.toFixed(2),'first',s.first.toFixed(2),'standing',s.standing().join())}
{const s=new BowlSim();s.pins.forEach(p=>p.awake=true);for(let i=0;i<360;i++)s.step(1/120);console.log('idle pins stay',s.standing().length,'asleep',s.pins.filter(p=>!p.awake).length)}
