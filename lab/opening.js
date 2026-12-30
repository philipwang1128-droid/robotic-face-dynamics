"use strict";
const repo="https://github.com/philipwang1128-droid/robotic-face-dynamics";
let zh=new URLSearchParams(location.search).get("lang")!=="en";
const t=(cn,en)=>zh?cn:en;
const defaults=()=>({frame:220,mode:0,a:0,freq:2,params:S.truth.slice(),method:1,loglam:0,rank:10,
  retain:95,readTime:60,gap:30,beta:.5,sync:0,model:4,strength:1,trial:0,transfer:0,ij:[0,1],pixel:false,figure:0});
let state=defaults();
const headings=()=>[t("观察运动","Observe"),t("分离延迟","Timing"),t("恢复记忆核","Memory"),t("检验交互","Interaction"),t("学习残差","Residuals")];
const external=(label,url)=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${label} <span aria-hidden="true">↗</span></a>`;
const dataLink=(label,name)=>external(label,repo+"/blob/main/"+name);
const math=x=>`<div class="math" dir="ltr">${x}</div>`;
const details=(label,body,id="")=>`<details ${id.startsWith("extra")?'class="extra"':""} ${id?'id="'+id+'"':""}><summary>${label}</summary><div class="inside">${body}</div></details>`;
const hint=x=>`<p class="hint">${x}</p>`;
const plotbox=id=>`<div class="plot" id="${id}"></div>`;
const outputs=spec=>`<div class="stats">${spec.map(([id,label])=>`<div><span>${label}</span><strong id="${id}"></strong></div>`).join("")}</div>`;
const action=(id,name,attr="")=>`<button type="button" id="${id}" ${attr}>${name}</button>`;
function choice(id,title,labels){
  return `<div class="seg" role="group" aria-label="${title}" id="${id}">${labels.map((s,i)=>
    `<button type="button" data-key="${id}" data-i="${i}" aria-pressed="${state[id]===i}">${s}</button>`).join("")}</div>`;
}
function slider(id,label,lo,hi,step,value=state[id]){
  return `<div class="slider"><div><label for="${id}">${label}</label><output id="${id}Val" for="${id}"></output></div><input type="range" id="${id}" min="${lo}" max="${hi}" step="${step}" value="${value}"></div>`;
}
function chapter(i,kicker,title,text){
  return `<div class="intro"><div class="over"><span class="num">0${i}</span><span>${kicker}</span></div>
    <h2>${title}</h2><p>${text}</p></div>`;
}
function bridge(i,text,label){
  return `<div class="bridge"><p>${text}</p><a class="next" href="#ch${i}"><span>0${i}　${label}</span><span aria-hidden="true">↓</span></a></div>`;
}
function topPage(){
  const brand=`<svg aria-hidden="true" viewBox="0 0 42 34" width="39" height="32" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><path d="M2 23C12 23 8 5 16 5s6 24 14 24c6 0 5-12 10-12"/><path d="M2 28C12 28 13 12 18 12s5 11 12 11c6 0 5-12 10-12" opacity=".56"/><circle cx="16" cy="5" r="2.7" fill="currentColor"/></svg>`;
  return `<a class="skip" href="#ch1">${t('跳到第一章','Skip to chapter 1')}</a>
   <header id="top">
    <div class="wrap mast"><a class="brand" href="#top">${brand}Robotic Face Dynamics</a>
      <div class="utilities"><a href="#sources">${t('方法与数据','Sources')}</a>${external('GitHub',repo)}${action('lang',t('EN','中文'),'aria-label="'+t('Switch to English','切换到中文')+'"')}</div>
    </div>
    <div class="wrap hero">
      <div class="hero-copy">
        <div class="over"><i></i>${t("机器人面部动力学　 /　 录像与模拟","ROBOTICS  /  RECORDING & SIMULATIONS")}</div>
        <h1>${t('指令没变，<br><em>下巴为什么还在动？</em>','Same command.<br><em>Why did the chin move?</em>')}</h1>
        <p>${t("公开录像里，连续两帧的五路指令数值完全相同，测得的下巴边缘位置却相差约 0.34 像素。是上个动作还没结束，还是测量本身有波动？","In two consecutive frames, all five command values stayed the same. The measured chin edge shifted by 0.34 pixels. Was the previous motion still playing out, or was this measurement noise?")}</p>
        <div class="byline"><a class="primary" href="#ch1">${t("从录像开始","Start with the clip")} <span>↓</span></a><span>Aikun Wang<small>Emory University</small></span></div>
      </div>
      <figure class="cover">
       <div class="scope"><div class="gridlines"></div>
         <div class="specimen"><canvas id="portrait" width="896" height="896" role="img" aria-label="${t('第 220 帧下半张脸的亮度点阵','Intensity samples from frame 220 of the lower face')}"></canvas><img id="original" alt="${t('第 220 帧原始裁图','Original crop, frame 220')}" hidden>
         <svg class="pointer" aria-hidden="true" viewBox="0 0 128 128"><path d="M44 118 H61" stroke="currentColor" stroke-width="1.4"/><path d="M53 118 H81 L103 98 H140" stroke="currentColor" stroke-width=".45" fill="none"/><circle cx="53" cy="118" r="1.25" fill="currentColor"/></svg>
         <div class="measure">${t("下巴边缘","CHIN EDGE")}<b>117.44 px</b></div></div>
         <span class="tick">+</span><span class="tick">+</span><span class="corner-index">F / 220</span>
         ${action('viewPhoto',t("查看原图","View photo"),'aria-pressed="false"')}
       </div>
       <figcaption></figcaption>
      </figure>
    </div>
  </header>
  <nav aria-label="${t('章节导航','Chapters')}"><div class="wrap nav">
    ${headings().map((s,k)=>`<a href="#ch${k+1}"><span>0${k+1}</span><b>${s}</b><b class="tiny">${t(["观察","延迟","记忆","交互","残差"][k],["Motion","Lag","Memory","Pulses","Errors"][k])}</b></a>`).join("")}
    <div class="tools">${action("toggleMore",t('展开实验','Expand'),'aria-expanded="false"')}${action("resetAll","↺　"+t('全部重置','Reset all'))}</div></div><div id="progress"></div>
  </nav>`;
}
function first(){
  return chapter(1,t('公开录像　 /　 观察运动','RECORDING　 /　 OBSERVATION'),
    t('只看当前指令，能预测下巴的位置吗？','Can one command predict chin position?'),
    t('把每一帧想成一张照片。我们让模型只读发给机器人的指令，猜照片里下巴边缘的高度。先看第 219、220 帧，再切换到「上一帧」，比较两种预测。','Think of each frame as one photo. The model sees only commands sent to the robot. It predicts where the chin edge will appear. Compare frames 219 and 220, then switch to Previous.'))+
    `<div class="paper">
      <div class="between"><h3>${t('模型可以看到哪些指令？','Which commands can the model see?')}</h3>
      ${choice("mode",t('模型输入','Model inputs'),[t('当前帧','Current'),t('上一帧','Previous'),t('当前和前两帧','Current + two prior')])}</div>
      <div class="record">
        <div><div class="photo"><img id="still" alt="${t('机器人下巴的原始图像和绿色测量标记','Recorded robot chin and green measurement marker')}"><b id="frameTag"></b><i id="edge"></i></div>
        <div class="jump">${action("pairA",t("第 219 帧","Frame 219"))}${action("pairB",t("第 220 帧","Frame 220"))}</div></div>
        <div>${plotbox("track")}
        <div class="playline">${action('play',t('播放','Play'))}${action('prev','‹','aria-label="'+t('上一帧图像','Previous image')+'"')}<input type="range" min="120" max="319" step="1" value="${state.frame}" id="frame" aria-label="${t('图像帧','Image frame')}">${action('next','›','aria-label="'+t('下一帧图像','Next image')+'"')}<output id="frameNo" for="frame"></output></div>
        ${outputs([["obs",t("下巴位置","Measured")],["guess",t("模型预测","Prediction")],["err",t("本帧绝对误差","Frame error")],["mae",t("200 帧平均绝对误差","200-frame MAE")]])}
        </div>
      </div>
      <div class="pairing">
        <div><h3>${t("放大看两帧","A closer look at two frames")}</h3><p id="pairRead"></p></div>
        <div id="pairTable"></div>
      </div>
      <p class="read" id="clipRead"></p>
      ${hint(t('绿线标出固定取样区的下巴边缘。纵坐标向下增大，单位为像素（px）。把每帧预测和测量相差的像素数加起来，除以 200，就得到平均绝对误差（MAE）。数值越小越好。播放仅用于浏览。','The green line marks the measured edge. Image coordinates increase downward in pixels (px). Average the absolute gap between prediction and measurement over 200 frames to get MAE. Lower is better. Playback is for inspection only.'))}
      ${details(t("查看五路指令和分段误差","Inspect the five commands and block errors"),
        `<div id="commandTable"></div><div id="folds"></div>`+hint(t('320 帧来自同一段录像。只用更早的帧训练，留空 10 帧，再预测后面 40 帧，共五段。七路指令中两路重复，保留五路。模型没有读入过去的图像位置。','One 320-frame clip. Fit on earlier frames, skip ten and test on the next 40, in five blocks. Two duplicate inputs leave five distinct channels. No model uses past image positions.'))+dataLink(t("查看逐帧结果","Frame data"),"results/predictions.csv"))}
      <details class="extra" id="extra1"><summary><span><small>${t("深入实验","GO DEEPER")}</small>${t("调整三帧权重，观察哪些预测会变","Change three weights and find which predictions move")}</span></summary>
      <div class="inside-text">
      <p>${t("权重决定一条指令对预测的影响。拖动滑块，模型会自动切到三帧。观察上方预测线，再看下图哪几帧真的发生了变化。","Weights say how strongly each input contributes. Dragging switches to the three-command model. Watch the prediction above and see which frames actually change below.")}</p></div>
      <div class="split minor"><div>
        ${slider("a",t("第 7 通道的权重改变量 a","Channel 7 weight shift a"),-4,4,.1)}
        <div class="minirow">${action("exampleA",t("试试 a = 2","Try a = 2"))}${action("zeroA",t("还原权重","Undo shift"))}</div>
        <div id="weights3" class="compact"></div>
      </div>${plotbox('change')}</div>
      <div id="localDelta"><span id="deltaText"></span>${action("compareFrame",t("切到第 219 帧","See frame 219"))}</div>
      <p class="read" id="sensitive"></p>
      ${details(t("为什么许多预测完全不变？","Why do so many predictions stay fixed?"),
        t("只改第 7 通道（C7）当前、前一帧、前两帧的三个系数，分别加上 a、−2a、a。系数可以是负数，它们表示指令对像素位置的影响。其他系数不变。若指令每次变化量相同，括号里的两次变化恰好抵消。","Add a, −2a and a to the three C7 slopes, newest first. Hold everything else fixed. Equal steps in the command cancel inside the brackets.")+
        math("Δŷ = a (uₜ − 2uₜ₋₁ + uₜ₋₂)")+
        t("第 219 帧的指令仍在匀速变化，第 220 帧突然停住。扰动只是对已训练模型的检查。用测试帧挑 a 会让误差估计偏乐观。","At frame 219 the command is still on a straight ramp. At 220 it levels off. This is a sensitivity check on a fitted model. Tuning a on the test frames would bias the evaluation."))}
      </details>
    </div>`+bridge(2,t("上一帧指令比当前指令的平均误差低 25%。缺少独立的指令时间戳，我们还无法把这一帧换算成机器人的物理延迟。","Using the previous command cuts mean error by 25%. Without an independent command clock, this offset cannot tell us the robot’s physical delay."),t("分清两种滞后","Separate two kinds of lag"));
}
function second(){
  return chapter(2,t("模拟　 /　 系统辨识","SIMULATION　 /　 SYSTEM IDENTIFICATION"),
    t("是晚一点才动，还是动得慢？","Does it start late or move slowly?"),
    t("从这里起，我们用已知答案的模拟系统来做实验。想象让下巴反复上下摆动。固定延迟让整个动作往后移，缓慢响应还会让快速动作的幅度变小。试着只改一个参数。","From here on we use simulations with known answers. Imagine moving the chin up and down. A pure delay shifts the motion in time. A sluggish response also shrinks fast movements. Change one setting at a time."))+
  `<div class="paper">
    <div class="split">
      <div>
        <h3>${t('让指令来回摆动','Drive a repeating motion')}</h3>
        ${slider("freq",t('往返频率 f（每秒次数）','Cycles per second f'),.25,10,.25)}
        ${slider("tau",t('响应时间常数 τ','Response time τ'),0,150,.1,state.params[1])}
        ${slider("delay",t('固定延迟 Tᵈ','Pure delay Tᵈ'),0,65,.1,state.params[2])}
        ${slider("gain",t('慢速时的增益 K','Low-speed gain K'),.5,1.5,.01,state.params[0])}
        <div class="minirow">${action("pure",t("只留固定延迟","Delay only"))}${action("restore",t("回到设定值","Original system"))}</div>
      </div><div>${plotbox("wave")}${outputs([["atten",t("输出 / 输入振幅","Amplitude ratio")],["phase",t("落后角度（相位）","Phase lag")],["lag",t("等效滞后","Apparent lag")]])}</div>
    </div>
    <p class="read" id="timingRead"></p>
    ${hint(t("试试“只留固定延迟”，再点“回到设定值”。两种设置在 2 Hz 时看起来都晚了 60 毫秒，但摆动幅度不同。τ 是响应走完目标变化量约 63% 所需的时间（从动作开始算）。τ 越大，动作越慢。K 决定慢速时动作被放大多少。","Compare Delay only and Original system. At 2 Hz both appear 60 ms late, yet their amplitudes differ. After motion starts, a step takes time τ to reach 63% of its final change. A larger τ means slower motion. K scales slow movements."))}
    <details class="extra" id="extra2"><summary><span><small>${t("深入实验","GO DEEPER")}</small>${t("用十个频率一起拟合，检查模型遗漏了什么","Fit ten frequencies and test what the model missed")}</span></summary>
    <div class="inside-text">
    <p>${t("圆点是带噪声的模拟观测，曲线是你的模型。两张图合起来叫频率响应图。点击联合拟合，查看程序同时匹配振幅和相位的结果。","Dots are noisy synthetic observations. The lines are your model. Together these are frequency response plots. Load the joint fit to see the parameters that best match amplitude and phase together.")}</p></div>
    <div class="twins">${plotbox("amp")}${plotbox("phi")}</div>
    <div class="between"><div class="number" id="cost"></div>${action('fit',t('载入十频联合拟合','Load joint fit'),'class="solid"')}</div>
    <p id="resultsFit"></p>
    ${hint(t('损失越小，整体越贴近这些点。改变频率滑块只移动读图位置，拟合始终使用全部十个频率。','Lower loss means a closer joint match. The frequency slider moves the marker. Fitting uses all ten frequencies.'))}
    ${details(t('振幅、相位和联合损失怎么算？','Amplitude, phase and the joint loss'),
       t('时间换成秒，角频率 ω = 2πf。振幅比 M 表示摆幅还剩多少，相位 φ 表示落后了一个周期的多少。这里采用正的、连续展开的滞后角。','Use seconds and ω = 2πf. M is the amplitude ratio. Phase measures how far the response trails within a cycle. Here lag is positive and unwrapped.')+
       math("M = K / √(1 + (ωτ)²)　　φ = arctan(ωτ) + ωTᵈ")+
       t('将振幅偏差除以 0.02、相位偏差除以 2°，平方后按十个频率求和。每项都用各自的噪声标准差换算到相同尺度。拟合在 Python 中预先完成，网页实时计算当前损失。','Divide each amplitude error by 0.02 and each phase error by 2°. Sum the squares across ten frequencies. The noise standard deviations put both on the same scale. The optimizer ran in Python. This page recomputes loss for your settings.')+
       math('L = Σ [(ΔM / 0.02)² + (Δφ / 2°)²]')+
       t('在这一模型和高斯噪声假设下，τ 的近似 95% 轮廓似然区间为 58.16–64.54 ms。','Under this model and Gaussian noise assumption, the approximate 95% profile interval for τ is 58.16–64.54 ms.'))}
    ${details(t('模型失效时，误差里会留下什么？','What does a missing process leave behind?'),
      t('残差就是观测减去预测。另做一次模拟，让系统多一个 30 ms 的慢过程。下面比较少算一个过程和把它补回来后的相位残差。','A residual is the observation minus its prediction. In a separate simulation we add a second, 30 ms process. Compare phase residuals when the model omits or includes it.')+
      plotbox('failure')+`<p id="failureNote"></p>`+
      hint(t('另一组 2 Hz 实验里，两个拟合的 R² 都大于 0.997。加入微弱的三次谐波后，残差在 6 Hz 的幅度仍从 0.00090 增到 0.02059。高拟合度也会漏掉规律。','In a separate 2 Hz test both R² values exceed 0.997. Adding a weak third harmonic raises the residual amplitude at 6 Hz from 0.00090 to 0.02059. A good fit can miss structure.'))+dataLink(t("查看扫频数据","Sweep data"),"results/sweep.csv"),'failureBox')}
    </details>
  </div>`+bridge(3,t("下一章会沿用这里的设置。假设每秒发 60 条指令，刚才的响应速度意味着我们得记住几条旧指令？","The next chapter uses these settings. At 60 commands per second, how many old commands must we keep?"),t("计算每一帧的权重","Weigh each frame"));
}
