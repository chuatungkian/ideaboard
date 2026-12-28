// Deterministic request-count model, not a production stress test. 100 users, 60 seconds, one board.
import {pollDelay,presenceDelay,realtimeEligible} from '../phase9h-sync.js';
const N=100,D=60,room='qa',rows=[];
const count=(period)=>Array.from({length:N},(_,i)=>{let n=0;for(let t=(i+.5)/N*period;t<D;t+=period)n++;return n}).reduce((a,b)=>a+b,0);
const poll=pollDelay({board:true,live:realtimeEligible(N,room),jitter:.5})/1000,presence=presenceDelay({jitter:.5})/1000;
function add(s,b,a){rows.push({scenario:s,baseline:b,optimized:a,reductionPct:Math.round(1000*(1-a/b))/10})}
add('100 guest joins (excludes Auth)',N*43,N*2);
add('Idle board, 60 seconds',count(5)*21+count(3)*3,count(poll)+count(presence));
add('100 posts in 60 seconds, polling and presence',count(5)*21+count(3)*3+N*22,count(poll)+count(presence)+N);
let legacyTextReads=0;for(let u=0;u<N;u++)for(let t=(u+.5)/N*1.5;t<D;t+=1.5)legacyTextReads+=Math.floor(t*20/500)+1;
add('Shared document, 20 writers, 100 viewers (text API only)',legacyTextReads+20*60,count(1.5)+20*60);
console.table(rows);console.log(JSON.stringify({users:N,seconds:D,poll,presence,rows}));
