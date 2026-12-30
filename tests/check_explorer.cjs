// Compare the browser's numeric functions and static assets to Python outputs.
"use strict";
const fs = require("node:fs");
const assert = require("node:assert/strict");
const path = require("node:path");
const {pulseInteraction, meanError, changes} = require("../interaction.js");
const root = path.resolve(__dirname, "..");
const dir = path.resolve(process.argv[2] || path.join(root, "build"));
const source = fs.readFileSync(path.join(dir, "results", "explorer.js"), "utf8");
const data = JSON.parse(source.trim().replace(/^window\.RECORDING=/, "").slice(0, -1));
const html = fs.readFileSync(path.join(dir, "explorer.html"), "utf8");
assert.ok(!html.includes("<script src="));
assert.equal((html.match(/data:image\/png;base64,/g) || []).length, 206);
const page = fs.readFileSync(path.join(root, "index.html"), "utf8");
for (const [, code] of page.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
  new Function(code); // Syntax check of the UI source without a browser.
}
assert.deepEqual(data.pred.map(p => meanError(p, data.y).toFixed(3)), ["0.749", "0.562", "0.545"]);
assert.equal((meanError(data.pred[2], data.y, 160, 40) -
              meanError(data.pred[1], data.y, 160, 40)).toFixed(3), "0.137");
assert.equal(changes(data.delta, 2).filter(x => x === 0).length, 166);
assert.equal(changes(data.delta, 0).filter(x => x === 0).length, 200);
assert.equal(changes(data.delta, 2)[100].toFixed(4), "0.1564");
const csv = fs.readFileSync(path.join(dir, "results", "pulses.csv"), "utf8");
for (const gap of [30, 180]) {
  const rows = csv.trim().split("\n").slice(1).map(row => row.split(",").map(Number));
  const truth = rows.filter(r => r[0] === gap && r[1] >= 0 && r[1] <= 300);
  const trace = pulseInteraction(gap, 0.5);
  assert.equal(truth.length, trace.length);
  trace.forEach((v, i) => assert.ok(Math.abs(v - truth[i].at(-1)) < 1e-11));
  assert.ok(pulseInteraction(gap, 0).every(v => v === 0));
}
console.log("Explorer data, model scores, weight shifts and both simulated curves passed.");

// The checked-in site and the rebuilt single-file edition must obey the same
// numerical contracts, even when a different BLAS selects different coefficients.
const math = require("../interaction.js");
function jsonResult(file, variable) {
  const s = fs.readFileSync(file, "utf8").trim();
  const prefix = "window." + variable + "=";
  assert.ok(s.startsWith(prefix) && s.endsWith(";"));
  return JSON.parse(s.slice(prefix.length, -1));
}
const close = (a,b,eps=1e-7) => assert.ok(Math.abs(a-b)<eps, "expected "+a+" ≈ "+b);
assert.ok(!html.includes('rel="stylesheet"'));
for (const [, source] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Function(source);
for(const folder of [dir,root]) {
  const s=jsonResult(path.join(folder,"results","lab.js"),"STUDIES");
  const r=jsonResult(path.join(folder,"results","explorer.js"),"RECORDING");
  assert.deepEqual(s.u[219],s.u[220]);
  assert.equal(s.slopes.length,5);
  assert.equal(Buffer.from(s.grid,"base64").length,128*128);
  const a=math.recording(r,2,2);
  assert.equal(a.fixed,166);
  close(a.pred[99],r.pred[2][99]);
  close(a.pred[100],118.6932009786);
  close(a.mae,.5433704131);
  close(math.recording(r,0,4).mae,.7486817516);
  const v=math.response(s.truth,2);
  close(v.mag,.8);
  close(v.ms,60);
  close(math.response([1,0,60],2).mag,1);
  close(math.loss(s.sweep,s.fit[0]),s.fit[0][4],1e-5);
  assert.deepEqual(math.weights([1,0,60],5),[0,0,0,1,0]);
  const truth=math.weights(s.truth);
  truth.forEach((v,i)=>close(v,s.kernel[i][1]));
  assert.equal(s.modes.length,24);
  for(let i=0;i<5;i++) {
    const w=math.inverse(s,i,1,10);
    w.forEach((v,k)=>close(v,s.kernel[k][2+i],5e-7));
    close(math.relativeError(w,truth),s.inverse[i][3],5e-7);
    const run=math.evaluate(s,i,1,0);
    close(run.score,s.scores[i][2],1e-7);
    assert.equal(run.count,1200);
    assert.equal(run.pred.length,300);
    const shifted=math.evaluate(s,4,1,3,w);
    assert.equal(shifted.count,1108);
    assert.ok(Number.isFinite(shifted.score));
    close(math.evaluate(s,i,0,0).score,s.scores[0][2],1e-7);
  }
  for (let trial=0;trial<4;trial++) {
    const pred=math.evaluate(s,4,1,trial,truth);
    assert.equal(pred.t[0],23);
    assert.equal(pred.t.at(-1),299);
    pred.pred.forEach((v,k)=>close(v,s.trials[300*trial+23+k][7],2e-7));
  }
  for(const gap of [0,30,180,300]) for(const tau of [0,30,60,150]) for(const beta of [0,.5,1]) {
    const p=math.pulses(gap,beta,tau);
    p.c.forEach((v,i)=>close(v,p.ab[i]-p.a[i]-p.b[i]+p.zero[i],1e-12));
    if(tau===0 || beta===0) assert.equal(p.peak,0);
  }
  const f=s.trials[120], x=f[3], d=f[0];
  const u=math.range(24).map(j=>s.trials[120-j][3]+s.trials[120-j][0]);
  const term=math.sum(s.q.map((row,i)=>u[i]*math.sum(row.map((v,j)=>v*u[j]))));
  close(term,.5*x*d);
}
console.log("Five chapters passed: frame intervention, sweep, SVD, pulses, transferred kernels and Volterra terms.");

// Reading path. Check the quantities that cross a chapter boundary, including
// limiting cases where a long window contains just one contributing sample.
for (const folder of [dir,root]) {
  const s=jsonResult(path.join(folder,"results","lab.js"),"STUDIES");
  const r=jsonResult(path.join(folder,"results","explorer.js"),"RECORDING");
  assert.equal((r.y[100]-r.y[99]).toFixed(3),"0.343");
  close(r.pred[0][100]-r.pred[0][99],0);
  assert.equal((r.pred[1][100]-r.pred[1][99]).toFixed(3),"0.762");
  for(const params of [s.truth,s.fit[0],[1,0,60],[1,0,50],[1,0,0],[.5,.1,0],[1.5,150,65]]){
    for(const percent of [80,95,99]){
      const {n,w,covered}=math.memoryWindow(params,percent);
      assert.ok(covered>=percent/100-1e-10);
      assert.ok(math.sum(w.slice(0,n-1))/params[0]<percent/100);
      if(!params[1])assert.equal(w.filter(x=>x!==0).length,1);
    }
  }
  assert.equal(math.memoryWindow([1,0,60],95).n,4);
  assert.equal(math.memoryWindow(s.truth,95).n,12);
  for(const beta of [0,.5,1]){
    const p=math.pulses(30,beta,60);
    for(const ms of [0,1,60,119,180,300]){
      const v=math.readPulse(p,ms);
      close(v.ab-v.remaining,v.after,1e-12);
      close(v.after-v.alone,v.contrast,1e-12);
      if(ms===60&&beta===0){assert.ok(v.remaining>.08);close(v.contrast,0);}
    }
  }
  const known=s.kernel.map(row=>row[1]);
  for(const amount of [0,.25,1]){
    const all=math.comparison(s,amount);
    assert.equal(all.length,5);
    all.forEach((result,i)=>close(result,math.evaluate(s,i,amount,2).score,1e-11));
    if(amount===1)all.forEach((result,i)=>close(result,s.scores[i][2]));
    for(let i=0;i<5;i++){
      const w=math.inverse(s,i,1,10);
      const bars=math.comparison(s,amount,w);
      assert.equal(bars.length,4);
      bars.forEach((value,k)=>{
        const run=math.evaluate(s,k%2===0?0:4,amount,3,k<2?known:w);
        assert.equal(run.count,1108);
        close(run.score,value,1e-11);
      });
    }
  }
}
console.log("Paired frames, synchronized memory windows, pulse readouts and matched error bars passed.");
