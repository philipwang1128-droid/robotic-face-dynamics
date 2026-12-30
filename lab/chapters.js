function third(){
  return chapter(3,t("模拟　 /　 恢复记忆核","SIMULATION　 /　 MEMORY RECONSTRUCTION"),
    t("要往回看多少帧？","How far back should we look?"),
    t("把每条旧指令对现在的影响排成一行，就得到记忆核。下面沿用第二章的设置，假设每秒发出 60 条指令。试着调大响应时间，看看要保留多少帧，才能算进 95% 的影响。这里的帧率只用于模拟。","Line up the influence of each past command on the present. That sequence is a memory kernel. We keep the settings from chapter 2 and simulate 60 commands per second. Increase the response time. How many frames cover 95% of the influence?"))+
  `<div class="paper">
    <div class="between"><h3>${t("从响应速度算出权重","From timing to weights")}</h3><a class="back" href="#ch2" id="paramsNote"></a></div>
    <div class="split minor">
      <div>
       ${slider('memoryTau',t("响应时间 τ · 与第二章同步","Response time τ · linked to ch. 2"),0,150,.1,state.params[1])}
       ${slider('retain',t('希望保留多少影响？','Influence to retain'),80,99,1)}
       <div id="lookback" class="big"></div><p class="hint" id="tailRead"></p>
      </div>
      ${plotbox("bins")}
    </div>
    ${details(t("为什么最近一帧的权重可能偏小？","Why can the newest weight be small?"),
      t("每条指令保持 Δt = 1/60 秒，在每个间隔末端读数。固定延迟会占掉最新间隔的一部分。把延迟后的指数响应在每个间隔内积分。","Each command is held for Δt = 1/60 s. Read out at the end of the hold. A delay consumes part of the newest interval. Integrate the delayed exponential over each interval.")+
      math("rₖ = max(kΔt − Tᵈ, 0)　　wₖ = K [exp(−rₖ/τ) − exp(−rₖ₊₁/τ)]")+
      t("要把遗漏比例控制在 ε 以内，取满足 pΔt ≥ Tᵈ + τ ln(1/ε) 的最小正整数 p。τ = 0 时直接选择延迟对应的那条指令，边界取前一个保持区间。","To omit at most a fraction ε, take the least positive integer p with pΔt ≥ Tᵈ + τ ln(1/ε). At τ = 0 take the single delayed command, using the earlier hold at a boundary."))}
    <details class="extra" id="extra3"><summary><span><small>${t("深入实验","GO DEEPER")}</small>${t("只看输入和输出，用五种办法找回权重","Recover weights from inputs and outputs in five ways")}</span></summary>
    <div class="inside-text">
    <p>${t("下面固定一个已知的 24 项记忆核，方便公平比较。指令很平滑时，相邻两帧几乎一样，模型就难以判断哪条指令影响更大。先试普通拟合，再试岭回归，最后换成变化更丰富的输入。","This benchmark fixes a known 24-weight kernel for a fair comparison. When adjacent inputs look alike, the model has trouble sharing credit. Try ordinary fitting, then ridge, then change the input itself.")}</p></div>
    <div class="caption">${t("固定对照 · K = 1，τ = 59.68 ms，固定延迟 = 8.79 ms · 不随上方设置变化","Fixed benchmark · K = 1, τ = 59.68 ms, delay = 8.79 ms · independent of the controls above")}</div>
    ${choice("method",t("估计方法","Recovery method"),methodLabels())}
    <div class="split reverse">
      <div>${plotbox("recovery")}</div>
      <div><div id="lambdaArea">${slider("loglam",t("岭回归惩罚 λ","Ridge penalty λ"),-7,4,.05)}</div>
      <div id="rankArea">${slider("rank",t("保留方向数","Directions retained"),1,24,1)}</div>
      <p id="methodRead"></p>
      <div class="big" id="relative"></div>${hint(t("权重相对误差，越小越接近已知答案。","Relative kernel error. Lower means closer to the known weights."))}
      ${action("best",t("恢复验证集选择","Validation setting"))}</div>
    </div>
    <p class="read" id="recoverRead"></p>
    ${action("jumpTest",t("把这组权重带到第五章 ↓","Try these weights in chapter 5 ↓"))}
    ${details(t("岭回归和截断 SVD 如何处理噪声？","How do ridge and truncated SVD handle noise?"),
      t("把输入矩阵拆成一组相互独立的方向。奇异值 s 越小，对应方向的信息越弱。普通最小二乘会把该方向的噪声放大 1/s 倍。岭回归连续减弱它，截断 SVD 则直接舍弃较弱的方向。","Split the input matrix into orthogonal directions. A small singular value s means little evidence along that direction. Ordinary least squares amplifies noise by 1/s. Ridge reduces that amplification gradually. Truncated SVD drops weaker directions.")+
      math("OLS　1/s　　 Ridge　s/(s² + λ)　　 TSVD　1/s "+t("或","or")+" 0")+
      plotbox('spectrum')+hint(t("图中是平滑输入的 24 个方向。惩罚和保留数各自在独立验证数据上选取。宽带对照只改变训练指令的频谱，沿用同一随机源和测量噪声。","These are the 24 directions for smooth training inputs. Independent validation selects the penalty and rank. Broadband training changes input frequencies while keeping the random source and measurement noise."))+dataLink(t("查看权重和误差","Kernel recovery scores"),"results/inverse_scores.csv"),"spectrumBox")}
    </details>
  </div>`+bridge(4,t("线性记忆足以让上一个动作持续一段时间。要检验前一个动作有没有改变下一次响应，需要先扣掉它残留的运动。","Linear memory can keep the first motion going. To test whether it changes the next motion, first subtract what remains of the first."),t("让两个动作先后发生","Send two pulses"));
}
function methodLabels(){return [t('普通拟合','OLS'),t('岭回归','Ridge'),t('截断 SVD','Truncated SVD'),t('平滑权重','Curvature'),t('宽带输入','Broadband OLS')];}
function fourth(){
  return chapter(4,t("模拟　 /　 非线性动力学","SIMULATION　 /　 NONLINEAR DYNAMICS"),
    t("第一个动作会改变第二个吗？","Does the first gesture change the second?"),
    t("我们把短促的指令叫作脉冲。先让 B 单独出现，再让完全相同的 B 跟在 A 后面。比较两次 B 引起的运动。时间零点对齐 B 的开始，浅绿色区域标出 A 的指令时段。点「设为线性」，试试两次动作能不能直接相加。","A pulse is a short command. Compare an identical probe B delivered alone and after a first gesture A. Time zero marks the start of B. The shaded interval marks A. Choose Set linear to see if the two motions simply add."))+
  `<div class="paper">
    <div class="between"><h3>${t('两次动作，四组对照','Two pulses, four trials')}</h3>
    ${choice("sync",t("响应时间来源","Time constant"),[t('固定 60 ms','Fixed 60 ms'),t('采用第二章的 τ','Use τ from ch. 2')])}</div>
    <div class="twins settings">${slider('gap',t('A 结束到 B 开始的间隔','Gap from A ending to B starting'),0,300,5)}${slider('beta',t('非线性强度 β','Nonlinearity β'),0,1,.05)}</div>
    <div class="minirow">${action("near",t("短间隔 30 ms","Short · 30 ms"))}${action("far",t("长间隔 180 ms","Long · 180 ms"))}${action("linear",t("设为线性","Set linear"))}${action("originalPulse",t("还原实验","Reset pulses"))}</div>
    ${plotbox("actions")}
    <div class="inside-text">
      <h3>${t('从组合动作中减去 A，再与 B 比较','Subtract A, then compare with B alone')}</h3>
      <p>${t("先从组合响应中减去 A 单独留下的运动，再减去 B 从静止开始产生的运动。剩下的部分叫作交互信号 C。","Subtract the lingering motion of A from the combined response. Then subtract the motion of B from rest. The remainder is the interaction C.")}</p>
    </div>
    <div class="samplemath">
      ${slider("readTime",t("在 B 开始后的哪一刻比较？","When after B starts should we compare?"),0,300,1)}
      <div id="pulseCalc"></div>
      <p id="readExplanation"></p>
    </div>
    <div class="split reverse">
      ${plotbox("effect")}
      <div><div class="over">${t('交互峰值','PEAK INTERACTION')}</div><div id="peak" class="big"></div>
      <p class="hint" id="pulseScale"></p><p id="pulseRead"></p></div>
    </div>
    <p class="read">${t("即使 A 的运动还没结束，线性系统的 C 仍然为零。测到非零 C 可以提示非线性，但单凭它无法证明材料存在迟滞。即使材料本身没有迟滞，读数时做一次非线性变换也能产生同样的现象。","Even with A still moving, C vanishes in a linear system. A nonzero C can flag nonlinearity. Even a static nonlinear readout can produce it, so it cannot establish material hysteresis on its own.")}</p>
    ${details(`<span><small>${t("深入实验","GO DEEPER")}</small>${t("从两个动作的叠加到 Volterra 级数","From two pulses to a Volterra series")}</span>`,
      math('C = (y<sub>AB</sub> − y<sub>A</sub>) − (y<sub>B</sub> − y<sub>0</sub>)')+
      t("线性滤波产生状态 x。让读数 y = x + βx²，展开平方后，单独出现的项互相抵消，只剩下两次动作的乘积。","A linear filter gives state x. With readout y = x + βx², expanding the square cancels terms from either pulse alone. Only their product remains.")+
      math('C(t) = 2β x<sub>A</sub>(t) x<sub>B</sub>(t)')+
      t("把 x 写成各帧指令的加权和，平方就会产生不同帧之间的乘积。二阶 Volterra 核把每一对帧的系数排成一张表。第五章可以查看另一个系统里的这张表。","Write x as a weighted sum of commands. Its square contains products of commands at different times. A second-order Volterra kernel lists the coefficient for each pair. Chapter 5 shows this matrix for a different system.")+
      hint(t("两次指令都是持续 120 ms 的正弦平方脉冲。以 1 ms 为步长计算，每步先读状态再施加输入。第二章的 K 和固定延迟不带入本实验。","Both commands are 120 ms squared-sine pulses. Read state before each 1 ms input hold. Chapter 2’s gain and pure delay are excluded."))+dataLink(t("四组响应数据","Four-trial data"),"results/pulses.csv"),"extra4")}
  </div>`+bridge(5,t("这里的非线性是我们预先写进模拟里的。如果只把线性部分告诉模型，让它从残差里学习，简单多项式和神经网络谁做得更好？","Here we specified the nonlinearity ourselves. Given only the linear part, can a simple polynomial or a network learn what remains?"),t("比较两种修正方法","Compare corrections"));
}
function modelLabels(){return [t('仅物理模型','Physics only'),t('线性修正','Linear'),t('二次多项式','Quadratic'),t('三次多项式','Cubic'),t('残差神经网络','Residual network')];}
function fifth(){
  return chapter(5,t("模拟　 /　 物理模型与机器学习","SIMULATION　 /　 PHYSICS AND LEARNING"),
    t("物理模型没解释的部分，值得用神经网络学吗？","Does the remaining error need a neural network?"),
    t("换一组模拟动作。先用第三章固定对照中的 24 个权重预测运动。观测减去预测，剩下的差叫残差。让多项式或神经网络学习这部分差值，再用没见过的动作测试。把修正比例从 0 调到 100%，看看还有多少误差。","Try a new simulated motion. First predict it using the 24 weights from the fixed study in chapter 3. The remaining difference between the observation and prediction is a residual. We train a polynomial or a network to predict it. Vary the correction from 0 to 100% on previously unseen motions."))+
  `<div class="paper">
    <div class="between"><h3>${t('选一条未参与训练的轨迹','Inspect a held-out trajectory')}</h3>
    ${choice('trial',t('测试轨迹','Test trajectory'),['01','02','03','04'])}</div>
    <div class="innergap">${choice("model",t("预测模型","Prediction model"),modelLabels())}</div>
    <div class="twins settings">
      <div><p class="cap">${t('线性部分使用的权重','Linear model weights')}</p>${choice('transfer',t("权重来源","Kernel source"),[t("已知核","Known kernel"),t("第三章估计核","Estimate from ch. 3")])}</div>
      ${slider('strength',t('修正比例','Correction applied'),0,1,.05)}
    </div>
    <p class="hint" id="transferNote"></p>
    <a id="backWeights" href="#extra3" hidden>${t("↑ 返回第三章换一种估计方法","↑ Choose another estimate in chapter 3")}</a>
    ${plotbox("testTrace")}${plotbox("testError")}
    ${outputs([['size',t('四条轨迹总帧数','Frames in four trials')],['pureRmse',t('只用物理模型','Physics RMSE')],['score',t('当前设置的误差','Current RMSE')]])}
    <p id="scoreRead" class="read"></p><p id="transferCompare" hidden></p>
    <h3 class="scoresHeading">${t('把四条测试轨迹放在一起看','Compare all four test trajectories')}</h3>
    ${hint(t('把每一帧的误差平方，求平均，再开平方，得到均方根误差（RMSE）。数值越小越好。换轨迹只改变上面的曲线。','Square every error, average the squares, then take the square root. This gives RMSE. Lower is better. The trial selector changes only the plots above.'))}
    <div id="scoreBars"></div><p id="barNote" class="hint"></p>
    <details class="extra" id="extra5"><summary><span><small>${t("深入实验","GO DEEPER")}</small>${t("查看训练、验证和测试误差","Inspect training, validation and test errors")}</span></summary>
    ${hint(t('以下是原始对照结果。已知权重，使用完整修正，测试集共 1,200 帧。下表不受上方设置影响。','Original benchmark with known weights, full correction and 1,200 test frames. This table stays fixed as the controls change.'))}
    <div class="compact" id="ranking"></div>
    <p class="read">${t("三次多项式包含生成数据的规律。这里它和神经网络的误差非常接近，这个例子里，更复杂的模型并没有带来更低的测试误差。","The cubic contains the generating law. Its error is very close to the network’s here, so this simulation offers little reason to prefer a network.")}</p>
    </details>
    ${details(t("模型学了什么？查看两帧之间的交互","What did the models learn? Inspect a pair of lags"),
      t("设 U 为当前和过去 23 条指令，x 是已知线性核的输出，d 是当前指令减去 x。加上标准差 0.010 的独立噪声，就得到模拟观测。","U contains the current command and 23 predecessors. The known linear model gives x. The current command minus x is d. Independent noise with standard deviation 0.010 completes the observation.")+
      math("x = wᵀU　　 d = uₜ − x　　 y = x + 0.5xd − 0.2x³ + ε")+
      t("这里的二次项是 0.5xd，和第四章的 βx² 不同。下图把 0.5xd 写成 UᵀQU，颜色表示帧对的系数。选一格查看数值。","Here the quadratic term is 0.5xd. Chapter 4 used βx². This matrix writes 0.5xd as UᵀQU. Select a cell to see the coefficient for a pair of commands.")+
      `<div class="split matrix"><div><canvas id="matrix" width="288" height="288" role="img" aria-label="${t('24 乘 24 阶对称交互矩阵，行列依次从当前到过去 23 帧。','Symmetric 24 by 24 interaction matrix, current through lag 23.')}"></canvas><p class="caption">${t('行列从 0 到 23，0 指当前帧。橙为负，绿为正','Rows and columns 0–23 · orange −, green +')}</p></div><div>
      ${slider("row",t('行 · 滞后 i','Row · lag i'),0,23,1,state.ij[0])}${slider("col",t('列 · 滞后 j','Column · lag j'),0,23,1,state.ij[1])}<p class="read" id="matrixRead"></p></div></div>`+
      t("网络以 (x, d) 为输入，学习误差 y − x。用 10 条轨迹训练、3 条选择模型、4 条测试。上方改变修正比例或权重均不重新训练。","The network learns y − x from (x, d). Ten trajectories are used for training, three for validation and four for testing. Changing the scale or kernel above does not retrain it.")+
      math("ŷ = x + α g(x,d)")+
      dataLink(t('查看模型选择','Model selection'),"results/network_selection.csv"),"networkBox")}
  </div><div class="bridge">
     <p>${t("这次模拟中，三次多项式和神经网络在新数据上的误差很接近。要判断真实机器人需要哪一种修正，我们还缺哪些测量？","In this simulation the cubic and the network have very similar test errors. What would we have to measure before choosing one for a real robot?")}</p>
     <a href="#sources" class="next"><span>${t("看真机验证方案","Plan the robot test")}</span><span aria-hidden="true">↓</span></a>
  </div>`;
}
function endPage(){
  return `<footer id="sources"><div class="wrap">
   <div class="conclusion"><div><div class="over">${t('下一项实验　 /　 提案','NEXT EXPERIMENT　 /　 PROPOSAL')}</div>
   <h2>${t("回到真实机器人","Back to the robot")}</h2></div>
   <div><p>${t("从一条可控的下唇驱动通道开始。用同一个时钟记录指令、电机位置和相机曝光，先测响应速度，再随机安排四组双脉冲实验。如果电机和图像都出现交互，先检查驱动过程。如果只有图像有差别，再检查轮廓追踪和材料形变。","Start with one lower-lip actuator. Record commands, motor position and camera exposure on one clock. Measure timing, then randomize the four pulse conditions. If interaction appears in both motor and image signals, inspect the drive first. If only the image changes, check tracking and deformation.")}</p>
   <p class="hint">${t("这是待验证的实验方案。本文只分析了一段公开录像，其余结果来自模拟。尚未在实体机器人上进行验证。","This is a proposed hardware study. Only chapter 1 uses a public recording. All other results are simulated. No new robot trials have been conducted.")}</p>
   ${dataLink(t("阅读完整实验方案","Read the proposed protocol"),"docs/protocol.md")}</div></div>
   <div class="sources">
    <div><h3>${t("数据与论文","Data and papers")}</h3>
      ${external("Hu et al. · Dryad","https://doi.org/10.5061/dryad.j6q573nrc")}
      ${external("Hu et al. · Science Robotics","https://doi.org/10.1126/scirobotics.adx3017")}
      ${external(t("双脉冲方法 · Arunajadai","Paired pulses · Arunajadai"),"https://doi.org/10.1016/j.mbs.2009.11.010")}</div>
    <div><h3>${t('方法与复现','Methods and code')}</h3>
      ${dataLink(t('推导和模型假设','Derivations and assumptions'),"docs/methods.md")}
      ${dataLink(t('复现全部实验','Reproduce the experiments'),"docs/reproduction.md")}
      ${external(t("查看代码与结果","Code and results"),repo)}</div>
    <div><h3>Aikun Wang · Emory University</h3>
      <p>${t('独立分析与模拟研究，使用 AI 辅助编程与整理。未使用首形内部数据。网页计算在本地完成。','Independent reanalysis and simulations with AI-assisted coding and editing. No proprietary robot data. Calculations run locally.')}</p>
      <a href="#top">${t('回到开头','Back to top')} ↑</a></div>
   </div>
  </div></footer>`;
}
function layout(){
  return topPage()+'<main class="wrap">'+[first,second,third,fourth,fifth].map((fn,i)=>`<section id="ch${i+1}">${fn()}</section>`).join('')+gallery()+'</main>'+endPage();
}

function figureData(){
  return [
   ["recording",t("录像取样","Frames"),t("从第 210 到 230 帧，下巴边缘向下移了 6.24 像素。绿线给出每张图实际取样的位置。","From frame 210 to 230 the measured chin edge moves down by 6.24 pixels. Green lines mark the sampled contour.")],
   ["blocks",t("预测误差","Errors"),t("三帧模型在全部帧上平均误差较小，但最后一段的误差比只用上一帧高 0.137 像素。换一段录像还需要重新检验。","The three-frame model improves pooled MAE, but trails the previous command by 0.137 px in the last block. A new clip would provide a stronger test.")],
   ["sweep",t("频率响应","Sweep"),t("扫频同时测量幅度和滞后。若漏掉第二个慢过程，模型会把一部分缓慢响应算成固定延迟。","Sweeping the input frequency measures both magnitude and lag. Omitting a second process can make pure delay look too large.")],
   ["kernel",t("权重恢复","Weights"),t("我们用同一组已知权重生成训练数据。相邻指令过于相似时，普通拟合对微小噪声很敏感。","The same known weights underlie every estimate. Smooth training inputs make ordinary least squares sensitive to small amounts of noise.")],
   ["pulses",t("双脉冲","Pulses"),t("将两次动作隔得更远，A 在 B 开始时留下的影响变小，模拟中的交互信号也随之减弱。","With a longer gap, less of A remains as B begins. The simulated interaction shrinks.")],
   ["residual",t("残差学习","Residuals"),t("颜色表示两帧指令之间的交互系数。多项式和神经网络都能在新轨迹上解释一部分线性模型遗漏的变化。","The heat map shows coefficients for pairs of lags. Both a polynomial and a network explain part of the error on unseen trajectories.")]
  ];
}
function gallery(){
  return `<aside id="figures" class="gallery">
    <div class="over">${t("附录　 /　 原始研究图","APPENDIX　 /　 REFERENCE FIGURES")}</div>
    <h2>${t("回看六张研究图","Six figures from the study")}</h2>
    <p>${t("前两张基于同一段录像，后四张是模拟。这里保留原始分析设置，便于和你的调整对照。","The first two figures use the same clip. The last four use simulations. All show the original settings for comparison.")}</p>
    ${choice("figure",t('研究图','Reference figure'),figureData().map(s=>s[1]))}
    <figure class="plates"><figcaption id="explainFig" aria-live="polite"></figcaption><a id="fullFig" target="_blank" rel="noopener noreferrer"><img id="paperFig" loading="lazy"></a></figure>
    <div class="between"><a id="toExperiment" href="#ch1"></a><a id="downloadFig" download>${t("下载原图","Save original figure")} ↓</a>${action("resetBottom","↺ "+t("重置五章参数","Reset all chapters"))}</div>
   </aside>`;
}
