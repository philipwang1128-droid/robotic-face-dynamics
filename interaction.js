// Pure functions shared by the page, the offline edition and the regression tests.
"use strict";
const LabMath = (() => {
  const range = n => Array.from({length:n}, (_,i) => i);
  const sum = x => x.reduce((a,b)=>a+b,0);
  function meanError(pred, actual, start=0, n=actual.length) {
    let total=0;
    for(let i=start;i<start+n;i++) total+=Math.abs(pred[i]-actual[i]);
    return total/n;
  }
  function changes(delta, strength) {
    return delta.map(v=>v*strength/2);
  }
  function recording(r, mode, a) {
    const offset=changes(r.delta,mode===2?a:0);
    const pred=r.pred[mode].map((v,i)=>v+offset[i]);
    return {offset,pred,mae:meanError(pred,r.y),
      fixed:offset.filter(v=>Math.abs(v)<1e-10).length,
      folds:range(5).map(i=>meanError(pred,r.y,i*40,40))};
  }
  // Frequencies in Hz, times in milliseconds. Positive lag is unwrapped.
  function response([gain,tau,delay], hz){
    const w=2*Math.PI*hz/1000;
    const phase=Math.atan(w*tau)+w*delay;
    return {mag:gain/Math.hypot(1,w*tau),deg:phase*180/Math.PI,ms:phase/w,phase};
  }
  function loss(sweep,params){
    return sum(sweep.map(([hz,amp,lag])=>{
      const p=response(params,hz);
      return ((amp-p.mag)/0.02)**2+((lag-p.deg)/2)**2;
    }));
  }
  // Area under the delayed exponential over each hold, newest interval first.
  function weights([gain,tau,delay],n=24,fps=60) {
    const tail=i=>tau===0?Number(i*1000/fps<=delay):Math.exp(-Math.max(0,i*1000/fps-delay)/tau);
    return range(n).map(i=>gain*(tail(i)-tail(i+1)));
  }
  // The window includes the current hold. For a pure delay it can contain
  // several zeros and exactly one nonzero coefficient.
  function memoryWindow(params,percent,fps=60){
    const [gain,tau,delay]=params;
    const n=tau===0?Math.floor(delay*fps/1000)+1:
      Math.ceil(fps/1000*(delay-tau*Math.log(1-percent/100)));
    const w=weights(params,Math.max(24,n+2),fps);
    return {w,n,covered:sum(w.slice(0,n))/gain};
  }
  function inverse(s,method,lambda,rank){
    if(method===4 || method===3) return s.kernel.map(r=>r[method+2]);
    const factors=s.singular.map(([j,x])=>method===1?x*x/(x*x+lambda):method===2?Number(j<=rank):1);
    return range(24).map(k=>sum(s.modes.map((m,i)=>m[k]*factors[i])));
  }
  function relativeError(w,v){
    return Math.hypot(...w.map((z,i)=>z-v[i]))/Math.hypot(...v);
  }
  // Pulses end and start at -gap and 0. Record the state BEFORE the next hold.
  function pulses(gap,beta,tau=60){
    const rho=tau===0?0:Math.exp(-1/tau);
    const pulse=t=>t>=0&&t<120?Math.sin(Math.PI*t/120)**2:0;
    const out={t:[],a:[],b:[],ab:[],zero:[],ua:[],ub:[],c:[]};
    const read=x=>x+beta*x*x;
    let a=0,b=0;
    for(let t=-450;t<=300;t++){
      const ua=pulse(t+gap+120),ub=pulse(t);
      out.t.push(t); out.a.push(read(a)); out.b.push(read(b)); out.ab.push(read(a+b));
      out.zero.push(0); out.ua.push(ua); out.ub.push(ub); out.c.push(2*beta*a*b);
      a=rho*a+(1-rho)*ua; b=rho*b+(1-rho)*ub;
    }
    out.peak=Math.max(...out.c);
    return out;
  }
  function readPulse(p,t){
    const i=p.t.indexOf(t);
    if(i<0)throw new RangeError("Time missing from pulse simulation.");
    const after=p.ab[i]-p.a[i];
    const alone=p.b[i]-p.zero[i];
    return {after,alone,contrast:p.c[i],remaining:p.a[i],ab:p.ab[i],rest:p.zero[i]};
  }
  const pulseInteraction=(gap,beta)=>pulses(gap,beta).c.slice(450);
  function network(net,x,d){
    return sum(net.map(([wx,wd,b,v])=>v*(Math.tanh(wx*x+wd*d+b)-Math.tanh(b))));
  }
  // Benchmark uses the archived predictions. The optional transfer check rebuilds
  // x from 24 held-out inputs, skipping 23 frames at EACH trial boundary.
  function evaluate(s,model,scale,trial,w=null) {
    if(w && ![0,4].includes(model)) throw new RangeError('Only physics and the frozen network support transfer.');
    const draw={t:[],obs:[],base:[],pred:[],res:[],left:[],correction:[]};
    let total=0,raw=0,count=0;
    for(let i=0;i<s.trials.length;i++){
      const row=s.trials[i], t=i%300;
      let x=row[3], d=row[0];
      if(w){
        if(t<23)continue;
        const input=x+d;
        x=0;
        for(let j=0;j<24;j++){
          const past=s.trials[i-j];
          x+=w[j]*(past[0]+past[3]);
        }
        d=input-x;
      }
      const correction=model===0?0:scale*(w?network(s.network,x,d):row[3+model]-x);
      const pred=x+correction;
      const err=row[1]-pred;
      total+=err**2; raw+=(row[1]-x)**2; count++;
      if(Math.floor(i/300)===trial){
        draw.t.push(t); draw.obs.push(row[1]); draw.base.push(x); draw.pred.push(pred);
        draw.res.push(row[1]-x); draw.correction.push(correction); draw.left.push(err);
      }
    }
    return {...draw,score:Math.sqrt(total/count),baseScore:Math.sqrt(raw/count),count};
  }
  // Each bar in a comparison uses exactly the same set of held-out samples.
  // Reuse the archived polynomial predictions only for the original benchmark.
  function comparison(s,scale,w=null){
    const trial=0;
    if(!w)return [0,1,2,3,4].map(m=>evaluate(s,m,scale,trial).score);
    const known=s.kernel.map(row=>row[1]);
    const result=[];
    for(const kernel of [known,w]){
      const row=evaluate(s,4,scale,trial,kernel);
      result.push(row.baseScore,row.score);
    }
    return result;
  }
  return {range,sum,meanError,changes,recording,response,loss,weights,inverse,relativeError,
    memoryWindow,readPulse,comparison,
    pulses,pulseInteraction,network,evaluate};
})();
if(typeof module!=="undefined") module.exports=LabMath;
