"use strict";
const put=(id,v)=>{$(id).textContent=v;};
const html=(id,v)=>{$(id).innerHTML=v;};
const imgAt=i=>R.images?R.images[i]:"data/128img/"+(i+R.first)+".png";
const indices=M.range(200).map(i=>i+R.first);
const baseline=R.pred.map(x=>M.meanError(x,R.y));
let playing=0;
function syncButtons(k){
  for(const b of $(k).querySelectorAll("button"))b.setAttribute("aria-pressed",Number(b.dataset.i)===state[k]);
}
function table(headers,rows){
  return `<table><thead><tr>${headers.map(h=>`<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${rows.map(r=>`<tr><th scope="row">${r[0]}</th>${r.slice(1).map(x=>`<td>${x}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
}
function setVal(id,value,read){$(id).value=value; put(id+"Val",read);$(id).setAttribute("aria-valuetext",read);}
function photoView(){
  $("portrait").hidden=state.pixel;$("original").hidden=!state.pixel;
  $("original").src=imgAt(100);
  put("viewPhoto",state.pixel?t("查看点阵","Intensity map"):t("查看原图","View photo"));
  $("viewPhoto").setAttribute("aria-pressed",state.pixel);
  document.querySelector("figcaption").textContent=(state.pixel?t("原始裁图","Original crop"):t("亮度点阵 · 仅用于展示","Intensity map · illustration"))+"　/　Hu et al. · Dryad";
}
function clip(){
  const {frame,mode,a}=state, j=frame-R.first;
  const result=M.recording(R,mode,a), y=R.y[j], pred=result.pred[j];
  const k=Math.floor(j/40),start=R.first+40*k;
  $("frame").value=frame;
  if($("still").dataset.i!==String(j)){
    $("still").src=imgAt(j);$("still").dataset.i=j;
  }
  $("edge").style.top=((y+.5)*100/128)+"%";
  put("frameTag","F / "+frame);put("frameNo",frame+" / 319");
  $("pairA").setAttribute("aria-pressed",frame===219);
  $("pairB").setAttribute("aria-pressed",frame===220);
  $("prev").disabled=j===0;$("next").disabled=j===199;
  syncButtons("mode");setVal("a",a,fixed(a,1));
  put("obs",fixed(y,3)); put("guess",fixed(pred,3));put("err",fixed(Math.abs(pred-y),3));put("mae",fixed(result.mae,4));
  const selected=mode===2&&a!==0;
  const lines=[series(t('测量','Measured'),R.y,Pine)];
  if(selected)lines.push(series(t("原预测","Unshifted"),R.pred[2],Slate,"thin"));
  lines.push(series(selected?t("扰动后","Shifted"):t("预测","Predicted"),result.pred,Flame,"dash"));
  const axis={x:indices,xt:[120,160,200,240,280,319],mark:frame,xlabel:t("帧号","Frame"),click:jump};
  const lo=Math.min(108,Math.floor(Math.min(...result.pred))),hi=Math.max(121,Math.ceil(Math.max(...result.pred)));
  plot("track",lines,{...axis,title:t("下巴边缘位置（px）","Chin position (px)"),ydom:[lo,hi],
    yt:[lo,112,115,118,hi],h:192,flip:true,band:[start,start+39]});
  plot("change",[series(t("权重扰动造成的偏移","Shift from changing weights"),result.offset,Pine,"bar")],
    {...axis,title:t("三帧模型的预测变化（px）","Change in three-frame prediction (px)"),ydom:[-.4,.4],yt:[-.4,-.2,0,.2,.4],read:4,h:144});
  // Show adjacent measurements together. Never compare two different fit blocks.
  const i=frame===219?99:j===40*k?j:j-1;
  const left=i+R.first,right=left+1;
  const same=S.u[left].every((v,h)=>v===S.u[right][h]);
  const name=[t("当前帧","Current"),t("上一帧","Previous"),t("当前和前两帧","Three frames")][mode];
  const difference=(label,row)=>[label,fixed(row[i],3),fixed(row[i+1],3),sign(row[i+1]-row[i],3)];
  html("pairTable",table([t("位置 / px","Position / px"),t("帧 ","#")+left,t("帧 ","#")+right,t("变化","Change")],
    [difference(t("测量","Measured"),R.y),difference(t("预测","Predicted"),result.pred)]));
  put("pairRead",same&&mode===0?
    t("两帧的五路指令数值相同，模型给出的预测也相同。换成「上一帧」，看看它能否区分这两个位置。","All five commands match, so the current-input model predicts the same value twice. Try Previous to see if it can tell these frames apart."):
    t(`${same?"两帧的当前指令相同。":"两帧的当前指令有变化。"}现在用「${name}」预测。最后一列是后一帧减去前一帧，正值表示向下。`,
      `Current inputs ${same?"match":"differ"}. The ${name} model is selected. Change is the later value minus the earlier one. Positive means down.`));
  const vals=baseline.map(z=>fixed(z,3));
  put("clipRead",t(`两帧不足以判断哪个模型更好。看全部 200 帧，只用当前指令的平均误差是 ${vals[0]} 像素，换用上一帧后降到 ${vals[1]}，用三帧是 ${vals[2]}。图中浅绿色的第 ${start}–${start+39} 帧，按当前设置算出的平均误差是 ${fixed(result.folds[k],3)} 像素。`,
    `Two frames are too few to judge a model. Over 200 frames the original mean errors are ${vals[0]} px (current), ${vals[1]} (previous) and ${vals[2]} (three). With your settings the shaded block, frames ${start}–${start+39}, averages ${fixed(result.folds[k],3)} px.`));
  html("commandTable",table([t("通道","Channel"),t("帧 ","Frame ")+left,t("帧 ","Frame ")+right],
    ["C1","C2","C3","C5","C7"].map((c,i)=>[c,fixed(S.u[left][i],5),fixed(S.u[right][i],5)])));
  html("folds",table([t("帧号","Frames"),t("当前","Now"),t("上一帧","Prior"),t("三帧","Three"),t("所选","Selected")],
    M.range(5).map(i=>[`${120+40*i}–${159+40*i}`,...R.pred.map(p=>fixed(M.meanError(p,R.y,40*i,40),3)),fixed(result.folds[i],3)])));
  const b=S.slopes[k];
  html("weights3",table(["C7",t("当前","Now"),t("前一帧","Lag 1"),t("前两帧","Lag 2")],[
    [t("原系数","Original"),...b.map(v=>fixed(v,2))],
    [t("改动后","Shifted"),...b.map((v,i)=>fixed(v+[a,-2*a,a][i],2))]]));
  $("deltaText").innerHTML=t(`第 ${frame} 帧 · 三帧预测　<b>${fixed(R.pred[2][j],4)} → ${fixed(R.pred[2][j]+result.offset[j],4)} px</b>`,
    `Frame ${frame} · three-input prediction　<b>${fixed(R.pred[2][j],4)} → ${fixed(R.pred[2][j]+result.offset[j],4)} px</b>`);
  put("compareFrame",frame===219?t("切到第 220 帧","See frame 220"):t("切到第 219 帧","See frame 219"));
  put("sensitive",a===0?t("先把 a 设为 2。系数会改变，但 200 帧中有 166 帧的预测保持不变。","Try a = 2. The weights change but 166 of the 200 predictions stay fixed."):
    t(`${result.fixed} / 200 帧不变。第 ${frame} 帧偏移 ${sign(result.offset[j],4)} px。三帧模型整体 MAE 从 ${fixed(baseline[2],4)} 变为 ${fixed(result.mae,4)} px。`,
    `${result.fixed} / 200 unchanged. Frame ${frame} shifts by ${sign(result.offset[j],4)} px. Three-frame MAE changes from ${fixed(baseline[2],4)} to ${fixed(result.mae,4)} px.`));
}
function timing(){
  const {freq,params}=state,[gain,tau,delay]=params;
  const v=M.response(params,freq);
  setVal("freq",freq,q(freq)+" Hz");setVal("tau",tau,q(tau)+" ms");setVal("delay",delay,q(delay)+" ms");setVal("gain",gain,q(gain,5));
  const tx=M.range(241).map(i=>i*2000/(240*freq));
  const angles=tx.map(x=>x*freq*Math.PI/500);
  const scale=Math.max(1,Math.ceil(v.mag*2)/2);
  plot("wave",[series(t("指令","Input"),angles.map(Math.sin),Ink,"dash"),
    series(t("系统响应","Response"),angles.map(a=>v.mag*Math.sin(a-v.phase)),Flame)],
    {title:t("两次往返 · 归一化幅度","Two cycles · normalized amplitude"),xlabel:t("时间（ms）","Time (ms)"),x:tx,xt:tx.filter((_,i)=>i%60===0).map(x=>+fixed(x,1)),ydom:[-scale-.08,scale+.08],yt:[-scale,-scale/2,0,scale/2,scale],h:193});
  put("atten",fixed(v.mag,3));put("phase",fixed(v.deg,1)+"°");put("lag",fixed(v.ms)+" ms");
  put("timingRead",t(`按 ${q(freq)} Hz 的周期折算，输出共落后 ${fixed(v.ms)} ms。其中固定延迟占 ${fixed(delay)} ms，其余 ${fixed(v.ms-delay)} ms 来自响应速度。改变频率再比较。`,
    `At ${q(freq)} Hz, the total apparent lag is ${fixed(v.ms)} ms. Pure delay accounts for ${fixed(delay)} ms. The other ${fixed(v.ms-delay)} ms come from the response rate. Try another frequency.`));
  const f=S.sweep.map(r=>r[0]);
  const xs=[...new Set([...M.range(141).map(i=>.25*40**(i/140)),...f,freq])].sort((a,b)=>a-b);
  const curves=xs.map(x=>M.response(params,x));
  for(const [id,key,i,title] of [["amp","mag",1,t("振幅比","Amplitude ratio")],["phi","deg",2,t("相位滞后（°）","Phase lag (°)")]]){
    plot(id,[series(t("模型","Model"),curves.map(v=>v[key])),series(t("模拟观测","Samples"),S.sweep.map(r=>r[i]),Flame,"dot",f)],
      {title,xlabel:t('频率（Hz）','Frequency (Hz)'),x:xs,log:true,xt:[.25,.5,1,2,5,10],mark:freq,zero:true,h:165,dp:key==="deg"?1:2});
  }
  put("cost",t("当前联合损失 ","Joint loss ")+fixed(M.loss(S.sweep,params))+"　 /　"+t('拟合后 ','Fit ')+fixed(S.fit[0][4]));
  put("resultsFit",t("当前参数","Current parameters")+`　K = ${q(gain,5)}　 τ = ${fixed(tau)} ms　 Tᵈ = ${fixed(delay)} ms`);
  if(v.deg>=360)$("timingRead").textContent+=t(" 这里把落后的整周期也算进去。只看重复波形无法判断少了几整圈。"," The lag includes complete cycles. Repeating waveforms alone cannot reveal the number of whole cycles.");
  if($("failureBox").open)failure();
}
function failure(){
  plot("failure",[series(t("漏掉一个过程","One process omitted"),S.sweep.map(a=>a[6]),Flame),series(t("保留两个过程","Both modeled"),S.sweep.map(a=>a[8]))],
    {title:t("相位残差 / 噪声标准差","Phase residual / noise SD"),xlabel:t("频率（Hz）","Frequency (Hz)"),x:S.sweep.map(a=>a[0]),xt:[.25,.5,1,2,5,10],log:true,h:160});
  put("failureNote",t(`漏掉第二个过程后，模型把固定延迟估为 ${fixed(S.fit[1][2])} ms。用九个新频率复核，补上该过程后，标准化误差从 ${fixed(S.fit[1][5],3)} 降至 ${fixed(S.fit[2][5],3)}。`,
    `Omitting the second process gives a fitted delay of ${fixed(S.fit[1][2])} ms. Across nine new frequencies, adding it back lowers standardized RMSE from ${fixed(S.fit[1][5],3)} to ${fixed(S.fit[2][5],3)}.`));
}
const currentKernel=()=>M.inverse(S,state.method,10**state.loglam,state.rank);
function bins(){
  const [gain,tau,delay]=state.params, r=state.retain;
  setVal("retain",r,r+"%");
  put("paramsNote",`↑ 02　K ${q(gain,4)}　τ ${q(tau)} ms　Tᵈ ${q(delay)} ms`);
  setVal("memoryTau",tau,q(tau)+" ms");
  const {w,n,covered}=M.memoryWindow(state.params,r);
  put("lookback",n+t(" 帧",n===1?" frame":" frames"));
  const prefix=t(`最远看到 ${n-1} 帧前。算上当前帧，合计保留 ${fixed(100*covered,1)}% 的影响。`,
    `Keep the current command and ${n-1} earlier ones to cover ${fixed(100*covered,1)}% of the influence. `);
  put("tailRead",tau===0?
    (n===1?t("没有延迟，只有当前指令起作用。","No delay. Only the current command contributes."):
     t(`只有 ${n-1} 帧前的指令起作用。${n} 帧是要保存的窗口长度，其中只有一个非零权重。`,
       `Only the command ${n-1} frame(s) ago contributes. A ${n}-frame window contains just one nonzero weight.`)):
    (n===1?t(`只保留当前帧，就能算进 ${fixed(100*covered,1)}% 的影响。`,`The current command covers ${fixed(100*covered,1)}% of the influence. `):prefix)+
     t(`最近三项的权重是 ${w.slice(0,3).map(v=>fixed(v,3)).join("、")}。`,`The newest three weights are ${w.slice(0,3).map(v=>fixed(v,3)).join(", ")}.`));
  plot("bins",[series(t("深色为保留项，0 表示当前","Dark bars retained, 0 = now"),w,Pine,"bar")],
    {title:t("每帧的权重","Weight per frame"),xlabel:t("往前数几帧","Lag (frames)"),ydom:[0,Math.max(...w)*1.1],xt:[0,5,10,15,20,w.length-1],fade:n,read:4,h:178,dp:3});
}
function recovery(){
  const {method,rank,loglam}=state;
  const lambda=10**loglam, actual=S.kernel.map(row=>row[1]),w=currentKernel();
  syncButtons("method");
  $("lambdaArea").hidden=method!==1;$("rankArea").hidden=method!==2;
  $("best").hidden=![1,2].includes(method);
  setVal("loglam",loglam,Number(lambda.toPrecision(4)));setVal("rank",rank,rank);
  const explanation=[
   t("普通最小二乘只追求训练误差小，权重可能正负交替。","Least squares minimizes training error. Weights can alternate sharply."),
   t("岭回归限制过大的权重。惩罚太强也会压低真实信号。验证集选择 λ = 1。","Ridge discourages large weights. Too much shrinkage suppresses real signal. Validation chose λ = 1."),
   t("先留住数据最能分辨的方向。保留太多会带回噪声，太少会漏掉细节。验证集选了 10 个。","Keep the most identifiable directions. Too many bring back noise, too few lose detail. Validation chose 10."),
   t("限制相邻权重的弯折程度，让整体曲线更平滑。","Penalize sharp bends between neighboring weights."),
   t("只改变输入，让每一帧独立变化，再用普通拟合。更有差别的指令更容易分清。","Fit with least squares again, this time with independent input changes. Distinct inputs help separate the weights.")];
  put("methodRead",explanation[method]);
  put("relative",fixed(100*M.relativeError(w,actual),1)+"%");
  plot("recovery",[series(t("已知权重","Known"),actual,Ink,"dash"),series(methodLabels()[method],w,Flame)],
    {title:t("恢复出的 24 项权重","Recovered weights"),xlabel:t("往前数几帧","Lag (frames)"),xt:[0,4,8,12,16,20,23],zero:true,read:4,h:222});
  put("recoverRead",t("平滑输入下，普通拟合的权重误差为 66.2%，岭回归（λ = 1）为 11.7%。换成宽带输入后，普通拟合就能达到 1.2%。第五章可以用你选的权重重新预测。","With smooth inputs the weight error is 66.2% for least squares and 11.7% for ridge (λ = 1). Broadband inputs bring least squares to 1.2%. Try your weights in chapter 5."));
  if($("spectrumBox").open)spectrum();
}
function spectrum(){
  plot("spectrum",[series(t("奇异值","Singular value"),S.singular.map(r=>r[1]),Pine,"bar")],{
    title:t("哪些方向的信息最强？","Which directions are strongest?"),x:M.range(24).map(x=>x+1),xt:[1,5,10,15,20,24],xlabel:t("方向编号","Direction"),h:150,ydom:[0,100],fade:state.method===2?state.rank:24});
}

function pulse(){
  const {gap,beta,sync}=state,tau=sync?state.params[1]:60;
  const p=M.pulses(gap,beta,tau), ts=p.t;
  const read=state.readTime, marker={mark:read,click:v=>{state.readTime=clamp(v,0,300);pulse();}};
  setVal("readTime",read,read+" ms");
  const z=M.readPulse(p,read);
  const arithmetic=(title,a,b,diff)=>`<div><span>${title}</span><b>${fixed(diff,5)}</b><small>${fixed(a,5)} − ${fixed(b,5)}</small></div>`;
  html("pulseCalc",arithmetic(t("A 之后，B 多带来的位移","B after A"),z.ab,z.remaining,z.after)
     +arithmetic(t("从静止开始，B 带来的位移","B from rest"),z.alone+z.rest,z.rest,z.alone)
     +arithmetic(t("两者相差多少？","Difference"),z.after,z.alone,z.contrast));
  put("readExplanation",t(`此时，A 单独留下的位移为 ${fixed(z.remaining,5)}。${z.contrast===0?"扣除它后，B 在两种情况下的效果相同。":z.contrast<.000005?"此处的交互小到显示为零，仍可在曲线其他位置检查。":"扣除它后，B 在这两种情况下仍有差别。"}数值分别四舍五入。`,
    `A alone leaves ${fixed(z.remaining,5)}. ${z.contrast===0?"Subtract it and B has the same effect in both trials.":z.contrast<.000005?"The contrast here rounds to zero. Check the rest of the curve.":"Even after subtracting it, B has a different effect."} Values are rounded separately.`));
  syncButtons("sync");setVal("gap",gap,gap+" ms");setVal("beta",beta,fixed(beta));
  plot("actions",[series(t("静止","Rest"),p.zero,"#899a95","thin"),
      series(t("先 A 后 B","A then B"),p.ab,Flame),
      series(t("只有 A","A only"),p.a,Pine,"dash"),series(t("只有 B","B only"),p.b,Slate,"dash")],
    {...marker,title:t("归一化位移","Normalized displacement"),x:ts,xt:[-450,-300,-150,0,150,300],xlabel:t("相对 B 的时间（ms）","Time from B (ms)"),vline:0,band:[-gap-120,-gap],ydom:[-.04,Math.max(1,Math.max(...p.ab)*1.05)],h:184});
  const ref=M.pulses(30,.5,60);
  plot("effect",[series(t("原始对照","Reference"),ref.c.slice(450),Slate,"dash"),series(t("当前设置","Your settings"),p.c.slice(450),Flame)],
    {...marker,title:t("交互信号 C","Interaction C"),xlabel:t("B 开始后（ms）","Time since B (ms)"),xt:[0,75,150,225,300],ydom:[0,Math.max(.04,Math.ceil(p.peak/.02)*.02)],dp:3,read:5,h:168});
  put("peak",fixed(p.peak,5));
  put("pulseScale",t(`当前 τ = ${q(tau)} ms。虚线固定为 τ = 60 ms、间隔 30 ms、β = 0.5。`,`τ = ${q(tau)} ms. Dashed reference uses τ = 60 ms, gap 30 ms and β = 0.5.`));
  put("pulseRead",!beta?t("线性读数下，两次动作的影响完全相加。","With a linear readout the two responses add exactly."):
    tau===0?t("此时没有残留状态，两个脉冲不重叠。","No lingering state. The pulses do not overlap."):
    t(`同样条件下，间隔 30 和 180 ms 的峰值分别为 ${fixed(M.pulses(30,beta,tau).peak,5)} 和 ${fixed(M.pulses(180,beta,tau).peak,5)}。`,
    `At these settings, gaps of 30 and 180 ms give peaks of ${fixed(M.pulses(30,beta,tau).peak,5)} and ${fixed(M.pulses(180,beta,tau).peak,5)}.`));
}
function matrix(){
  const [i,j]=state.ij;
  const c=$("matrix").getContext("2d");
  setVal("row",i,i);setVal("col",j,j);
  const limit=Math.max(...S.q.flat().map(Math.abs));
  S.q.forEach((row,y)=>row.forEach((z,x)=>{
    c.globalAlpha=1;c.fillStyle="#f0f3ed";c.fillRect(12*x,12*y,12,12);
    c.fillStyle=z>0?Pine:Flame;c.globalAlpha=Math.sqrt(Math.abs(z)/limit);
    c.fillRect(12*x,12*y,11,11);
  }));
  c.globalAlpha=1;c.strokeStyle=Ink;c.lineWidth=2;
  for(const [a,b] of [[i,j],[j,i]])c.strokeRect(12*b+1,12*a+1,10,10);
  put("matrixRead",`Q[${i}, ${j}] = ${S.q[i][j].toPrecision(4)}. `+
    (i===j?t("同一帧的平方项只用一次。","The squared term enters once."):
     t("对称的两项共同贡献 ","Symmetric entries contribute ")+(2*S.q[i][j]).toPrecision(4)+" × uᵢuⱼ"));
}
function residual(){
  const {transfer,model,strength,trial}=state;
  for(const key of ["trial","model","transfer"])syncButtons(key);
  for(let i=1;i<=3;i++)$("model").children[i].disabled=Boolean(transfer);
  const w=transfer?currentKernel():null;
  const data=M.evaluate(S,model,strength,trial,w);
  $("strength").disabled=model===0;setVal("strength",strength,model?fixed(100*strength,0)+"%":"—");
  const predicted=model===0?t("物理模型","Physics"):modelLabels()[model];
  const cols=[series(t('模拟观测','Synthetic data'),data.obs,Ink,"thin")];
  if(model&&strength)cols.push(series(t("物理模型","Physics"),data.base,Slate,"dash"));
  cols.push(series(predicted,data.pred,Flame));
  const opt={x:data.t,xt:[transfer?23:0,60,120,180,240,299],xlabel:t("帧号","Frame"),h:179,read:4};
  plot("testTrace",cols,{...opt,title:t("新轨迹上的输出","Held-out output")});
  const residuals=[series(t("模型还没解释的部分","Remaining error"),data.left,Pine)];
  if(model&&strength)residuals.unshift(series(t("修正前","Before correction"),data.res,Slate,"dash"));
  const lim=Math.max(.02,...data.res.map(Math.abs),...data.left.map(Math.abs))*1.08;
  plot("testError",residuals,{...opt,h:145,title:t("残差 · 观测减去预测","Residual · observation minus prediction"),ydom:[-lim,lim],dp:3});
  put("size",data.count);put("pureRmse",fixed(data.baseScore,5));put("score",fixed(data.score,5));
  const key=methodLabels()[state.method]+([""," · λ "+Number((10**state.loglam).toPrecision(4))," · "+state.rank,"",""][state.method]);
  put("transferNote",transfer?
    t(`额外对照 · 采用第三章的${key}。逐条轨迹跳过最初 23 帧，重新计算线性输出和已训练网络的修正。只比较同一批 1,108 帧，网络没有重新训练。`,`Transfer check · ${key} from chapter 3. Skip the first 23 frames in each trial to rebuild the linear state. Compare physics and the frozen network on the same 1,108 frames. No retraining.`):
    t("固定基准 · 线性部分使用生成数据时设定的权重。把修正比例设为 0%，就能看到只用线性模型时的结果。","Reference study · The linear part uses the true simulated weights. The network learns only the gap between the observations and the linear prediction."));
  const improvement=100*(1-data.score/data.baseScore);
  put("scoreRead",Math.abs(improvement)<1e-6?t("当前只用线性预测。选择残差神经网络，把修正比例调到 100%，再比较误差。","Only the linear prediction is active. Choose the residual network and increase the correction to 100% to compare errors."):
    t(`与同批帧上只用物理模型相比，当前误差${improvement>0?"降低":"增加"}了 ${fixed(Math.abs(improvement),1)}%。`,`Compared with physics alone on the same frames, RMSE is ${fixed(Math.abs(improvement),1)}% ${improvement>0?"lower":"higher"}.`));
  $("transferCompare").hidden=!transfer;
  if(transfer){
    const matched=M.evaluate(S,model,strength,trial,S.kernel.map(row=>row[1]));
    put("transferCompare",t(`只换回已知权重，仍用这 1,108 帧和相同修正比例，误差为 ${fixed(matched.score,5)}。你选择的估计核对应 ${fixed(data.score,5)}。`,
      `Using the known weights on the same 1,108 frames at the same correction level gives RMSE ${fixed(matched.score,5)}. Your estimated weights give ${fixed(data.score,5)}.`));
  }
  $("backWeights").hidden=!transfer;
  const names=transfer ? [
    t("已知权重 · 仅物理","Known · physics"),t("已知权重 · 加网络","Known · network"),
    t("估计权重 · 仅物理","Estimated · physics"),t("估计权重 · 加网络","Estimated · network")
  ]:modelLabels();
  const active=transfer?(model===0?2:3):model;
  const scores=M.comparison(S,strength,w);
  const top=Math.max(...scores);
  html("scoreBars",scores.map((v,i)=>`<div class="scoreRow ${active===i?'selected':''}">
    <span>${names[i]}</span><i><u style="width:${100*v/top}%"></u></i><b>${fixed(v,5)}</b></div>`).join(""));
  const pct=fixed(100*strength,0);
  put("barNote",transfer?
    t(`同一批 1,108 帧，网络修正比例 ${pct}%。深色表示当前选择。这里没有重新训练网络。切回「已知核」可以比较多项式。`,
      `Same 1,108 frames. The network applies ${pct}% of its correction without retraining. The darker bar marks your selection. Switch to Known kernel to compare polynomials.`):
    t(`全部 1,200 帧。深色表示当前选择。各修正模型都使用 ${pct}% 的修正量。${strength===1?"三次多项式和神经网络的误差很接近。":""}`,
      `All 1,200 frames. The darker bar marks your selection. Each corrected model applies ${pct}% of its correction. ${strength===1?"The cubic and network score very similarly.":""}`));
  html("ranking",table([t("固定基准","Reference"),t("训练","Train"),t("验证","Validation"),t("测试","Test")],
    S.scores.map((s,k)=>[modelLabels()[k],...s.map(v=>fixed(v,5))])));
  if($("networkBox").open)matrix();
}
function stop(){
  clearInterval(playing);playing=0;
  if($("play"))put("play",t("播放","Play"));
}
function jump(frame){stop();state.frame=clamp(frame,120,319);clip();}
function shift(a){stop();state.a=a;state.mode=2;clip();}
function changeTiming(){
  timing();bins();if(state.sync)pulse();
}
function select(key,i){
  state[key]=i;
  if(key==="mode"){stop();if(i!==2)state.a=0;clip();}
  if(key==="method"){recovery();if(state.transfer)residual();}
  if(key==="figure")showFigure();
  if(key==="sync")pulse();
  if(key==="transfer"&&i===1&&state.model!==0)state.model=4;
  if(["model","trial","transfer"].includes(key))residual();
}
function redraw(){
  clip();timing();bins();recovery();pulse();residual();
}
function position(){
  const nav=document.querySelector("nav");
  const sections=[...document.querySelectorAll("main section")];
  const current=sections.reduce((i,n,j)=>n.getBoundingClientRect().top<innerHeight*.3?j:i,0);
  const links=[...nav.querySelectorAll("a")];
  links.forEach((a,i)=>{
    if(i===current)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');
  });
  const pct=clamp((scrollY-nav.offsetHeight)/(document.documentElement.scrollHeight-innerHeight),0,1);
  $("progress").style.transform="scaleX("+pct+")";
}
function moreSections(){return [...document.querySelectorAll("details.extra")];}
function depthLabel(){
  const full=moreSections().every(el=>el.open);
  const label=full?t("收起深入实验","Collapse labs"):t("展开深入实验","Expand labs");
  put("toggleMore",innerWidth<=520&&zh?(full?"收起实验":"展开实验"):label);
  $("toggleMore").setAttribute("aria-label",label);
  $("toggleMore").setAttribute("aria-expanded",String(full));
}
function reveal(id){
  const target=$(id);
  if(!target)return;
  if(target.matches("details"))target.open=true;
  if(id==="recovery")$("extra3").open=true;
  if(id==="amp")$("extra2").open=true;
  redraw();depthLabel();
  requestAnimationFrame(()=>target.scrollIntoView({block:"start"}));
}
function installDepth(opened){
  const panels=moreSections();
  for(const pane of panels){
    pane.open=opened.includes(pane.id);
    pane.ontoggle=()=>{
      depthLabel();
      if(pane.open) ({extra1:clip,extra2:timing,extra3:recovery,extra4:pulse,extra5:residual})[pane.id]();
      position();
    };
  }
  depthLabel();
  $("toggleMore").onclick=()=>{
    const full=panels.every(pane=>pane.open);
    const inView=[...document.querySelectorAll('main section, #figures, #sources')].filter(el=>el.getBoundingClientRect().top<innerHeight*.3).at(-1);
    const above=inView?.getBoundingClientRect().top;
    for(const pane of panels)pane.open=!full;
    depthLabel();redraw();
    if(inView){
      const desired=Math.min(Math.max(0,-above+82),Math.max(0,inView.offsetHeight-120));
      if(above>0)window.scrollBy({top:inView.getBoundingClientRect().top-above,behavior:"instant"});
      else window.scrollBy({top:inView.getBoundingClientRect().top+desired-82,behavior:"instant"});
    }
    position();
  };
  $("backWeights").onclick=e=>{e.preventDefault();reveal("extra3");};
  $("toExperiment").onclick=e=>{
    e.preventDefault();stop();
    const target=["ch1","ch1","amp","recovery","ch4","ch5"][state.figure];
    reveal(target);
  };
}
function mount(opened=[]){
  stop();charts.clear();
  document.documentElement.lang=zh?"zh-CN":"en";
  document.title=t("机器人面部动力学 · Aikun Wang","Robotic Face Dynamics · Aikun Wang");
  html("lab",layout());
  cover();photoView();showFigure();installDepth(opened);
  const click=(id,f)=>$(id).onclick=f;
  const watch=(id,f)=>$(id).oninput=e=>f(+e.target.value);
  click("lang",()=>{
    const href=new URL(location.href);
    zh=!zh;
    try{
      href.searchParams.set("lang",zh?"zh":"en");
      history.replaceState(null,"",href.href);
    }catch{} // File previews may block changing a local URL.
    mount(moreSections().filter(p=>p.open).map(p=>p.id));$("lang").focus({preventScroll:true});
  });
  click("resetAll",()=>{
    stop();state=defaults();redraw();photoView();showFigure();put("resetAll","✓ "+t("已重置","Reset"));
    setTimeout(()=>put("resetAll","↺　"+t("全部重置","Reset all")),1200);
  });
  click("resetBottom",()=>{$("resetAll").click();put("resetBottom",t("已重置","Reset"));setTimeout(()=>put("resetBottom","↺ "+t("重置五章参数","Reset all chapters")),1400);});
  click("jumpTest",()=>{state.model=4;state.strength=1;select("transfer",1);location.hash="ch5";});
  click("compareFrame",()=>jump(state.frame===219?220:219));
  click("viewPhoto",()=>{state.pixel=!state.pixel;photoView();});
  for(const b of document.querySelectorAll("[data-key]"))b.onclick=()=>select(b.dataset.key,+b.dataset.i);
  click("play",()=>{
    if(playing){stop();return;}
    if(state.frame===319)state.frame=119;
    put("play",t("暂停","Pause"));
    playing=setInterval(()=>{state.frame++;clip();if(state.frame>=319)stop();},125);
  });
  click("prev",()=>jump(state.frame-1));click("next",()=>jump(state.frame+1));
  click("pairA",()=>jump(219));click("pairB",()=>jump(220));
  watch("frame",jump);watch("a",shift);click("exampleA",()=>shift(2));click("zeroA",()=>shift(0));
  watch("freq",v=>{state.freq=v;timing();});
  ["gain","tau","delay"].forEach((id,i)=>watch(id,v=>{state.params[i]=v;changeTiming();}));
  click("fit",()=>{state.params=S.fit[0].slice(0,3);changeTiming();});
  click("restore",()=>{state.params=S.truth.slice();state.freq=2;changeTiming();});
  click("pure",()=>{state.params=[1,0,60];state.freq=2;changeTiming();});
  watch("memoryTau",v=>{state.params[1]=v;changeTiming();});
  watch("readTime",v=>{state.readTime=v;pulse();});
  watch("retain",v=>{state.retain=v;bins();});
  for(const name of ["loglam","rank"])watch(name,v=>{state[name]=v;recovery();if(state.transfer)residual();});
  click("best",()=>{state.loglam=0;state.rank=10;recovery();if(state.transfer)residual();});
  for(const name of ["gap","beta"])watch(name,v=>{state[name]=v;pulse();});
  click("near",()=>{state.gap=30;pulse();});click("far",()=>{state.gap=180;pulse();});
  click("linear",()=>{state.beta=0;pulse();});
  click("originalPulse",()=>{state.readTime=60;state.gap=30;state.beta=.5;state.sync=0;pulse();});
  watch("strength",v=>{state.strength=v;residual();});
  $("matrix").onclick=e=>{
    const box=e.currentTarget.getBoundingClientRect();
    state.ij=[e.clientY-box.top,e.clientX-box.left].map((x,i)=>clamp(Math.floor(x*24/(i?box.width:box.height)),0,23));matrix();
  };
  watch("row",v=>{state.ij[0]=v;matrix();});watch("col",v=>{state.ij[1]=v;matrix();});
  for(const [name,draw] of [["spectrumBox",spectrum],["failureBox",failure],["networkBox",matrix]]){
    $(name).ontoggle=()=>{if($(name).open)draw();};
  }
  redraw();position();
}
window.addEventListener("scroll",position,{passive:true});
document.addEventListener("visibilitychange",()=>{if(document.hidden)stop();});
let previousWidth=innerWidth;
window.addEventListener("resize",()=>{
  if(innerWidth!==previousWidth){
    previousWidth=innerWidth;
    requestAnimationFrame(()=>{redraw();depthLabel();position();});
  }
});
const expanded=new URLSearchParams(location.search).get("view")==="full";
mount(expanded?["extra1","extra2","extra3","extra4","extra5"]:[]);
if(/^#extra[1-5]$/.test(location.hash))reveal(location.hash.slice(1));
if(/^#(ch[1-5]|sources|top|figures)$/.test(location.hash)){
  requestAnimationFrame(()=>$(location.hash.slice(1)).scrollIntoView({behavior:"instant"}));
}

function showFigure(){
  syncButtons("figure");
  const [key,label,explanation]=figureData()[state.figure];
  const title=(state.figure<2?t("公开录像","Recording"):t("模拟","Simulation"))+"  /  "+label;
  const asset=R.plates?R.plates[key]:"figures/"+key+".png";
  $("paperFig").src=asset;$("paperFig").alt=title+" · "+explanation;
  $("fullFig").href=repo+"/blob/main/figures/"+key+".png";
  $("fullFig").setAttribute("aria-label",t("在 GitHub 查看原始图","See figure on GitHub"));
  $("downloadFig").href=asset;$("downloadFig").download=key+".png";
  const step=[1,1,2,3,4,5][state.figure];
  $("toExperiment").href="#ch"+step;
  put("toExperiment",t(`↑ 回到第 ${step} 章动手试`,`↑ Try it in chapter ${step}`));
  put("explainFig",title+"　·　"+explanation);
}
