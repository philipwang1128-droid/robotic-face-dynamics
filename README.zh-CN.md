# 机器人面部动力学

[![打开中文交互实验](docs/assets/lab-zh.svg)](https://philipwang1128-droid.github.io/robotic-face-dynamics/) [![Open the English interactive lab](docs/assets/lab-en.svg)](https://philipwang1128-droid.github.io/robotic-face-dynamics/?lang=en)

[中文网站 · 展开全部实验](https://philipwang1128-droid.github.io/robotic-face-dynamics/?view=full)　·　[English lab · all controls](https://philipwang1128-droid.github.io/robotic-face-dynamics/?lang=en&view=full)

Aikun Wang · Emory University　|　[English README](README.md) · [推导与方法](docs/methods.md) · [真机实验方案](docs/protocol.md)

**指令没变，机器人的下巴还会动吗？** 在录像的[第 219 和 220 帧](https://philipwang1128-droid.github.io/robotic-face-dynamics/#ch1)，五路指令的数值完全相同，测得的下巴边缘位置却相差 **0.343 像素**。这个差异可能来自尚未结束的运动，也可能来自测量噪声。

在这段录像的 200 个测试帧上，把模型的输入从当前帧指令换成上一帧指令，平均绝对误差从 **0.749 降到 0.562 像素**。历史指令有助于预测，但录像缺少独立的指令时间戳，单凭这个结果还无法确定机器人延迟了多少毫秒。

![公开录像中第 210、220、230 帧的下巴轮廓及位移曲线](figures/recording.png)

*图片来自 [Hu 等人在 Dryad 发布的数据](https://doi.org/10.5061/dryad.j6q573nrc)。绿色短线标记下巴边缘的取样位置。这项测量记录的是图像中轮廓的位置，不能直接反映嘴唇张开的程度。*

## 在网站里试试这五个问题

第一章用**公开录像**观察现象，后四章用**已知答案的模拟系统**检验解释。第一次看，建议点上方按钮进入网站，沿着同一个页面往下读，这样可以保留前面调过的参数。

1. [**只看指令，能预测到什么程度？**](https://philipwang1128-droid.github.io/robotic-face-dynamics/?view=full#ch1) 对照第 219 和 220 帧，把第七通道的权重改变量设为 2。一帧的预测保持不变，另一帧偏移了 0.1564 像素。
2. [**动作为什么看起来慢了半拍？**](https://philipwang1128-droid.github.io/robotic-face-dynamics/?view=full#ch2) 在 2 Hz 下，两种设置看起来都晚了 60 毫秒。比较它们的振幅，再看十个频率的联合拟合能区分什么。
3. [**过去每一帧各占多少权重？**](https://philipwang1128-droid.github.io/robotic-face-dynamics/?view=full#ch3) 看第二章的参数怎样改变各帧权重。再用一组独立的模拟数据比较普通最小二乘、岭回归和截断 SVD，试试改变输入信号。
4. [**前一个动作会改变下一个动作吗？**](https://philipwang1128-droid.github.io/robotic-face-dynamics/?view=full#ch4) 点「设为线性」。第一个动作仍在继续，但扣掉它单独造成的位移后，第二个动作的响应与从静止开始时相同。
5. [**神经网络还能学到什么？**](https://philipwang1128-droid.github.io/robotic-face-dynamics/?view=full#ch5) 在新轨迹上比较物理模型、加入多项式修正和加入神经网络修正后的误差。还可以带入第三章估出的权重，在相同的 1,108 帧上做额外对照。

[查看六张研究图](https://philipwang1128-droid.github.io/robotic-face-dynamics/#figures) · [各章之间如何共享数据](docs/explorer.md)

**想离线阅读？** 下载并解压整个项目，用浏览器打开根目录下的 `index.html`。在 GitHub 文件列表里点击这个文件会看到源代码。

## 公开录像分析

用 320 帧图像和 5 个不同的指令通道预测下巴纵坐标。每轮用较早的数据训练，中间跳过 10 帧，再测 40 帧。下表单位为像素，指标为平均绝对误差。

| 模型输入 | 120–159 | 160–199 | 200–239 | 240–279 | 280–319 | 全部 200 帧 |
|---|---:|---:|---:|---:|---:|---:|
| 当前帧 | 0.766 | 0.988 | 0.924 | 0.617 | 0.448 | 0.749 |
| 上一帧 | 0.666 | 0.629 | 0.652 | 0.475 | **0.387** | 0.562 |
| 当前和前两帧 | **0.575** | **0.577** | **0.639** | **0.410** | 0.524 | **0.545** |

岭回归惩罚系数取 1 时，上一帧指令在五段测试中的预测误差都低于当前帧指令，总体误差降低 **25.0%**。三帧模型又降低约 2.9%，但最后一段的误差高出 0.137 像素。将岭回归惩罚系数从 1 降到 0.1 后，两种历史模型的平均误差保留三位小数均为 0.557。

![五段测试的预测误差，以及改变权重对预测的影响](figures/blocks.png)

**预测准，能不能说明权重也准？** 如果连续三帧的指令等幅递增或递减，前后两帧之和就等于中间一帧的两倍。对第七通道的三个原始尺度系数加上 $(2,-4,2)$，200 帧中有 166 帧的预测不变。其余 34 帧仍能区分这两组参数。缺少独立的指令时间戳，也无法把一帧偏移直接解释成机器人的物理延迟。

[逐帧预测](results/predictions.csv) · [正则化敏感性](results/pilot_mae.csv) · [三帧权重](results/chin_coefficients.csv) · [七种模型对比](results/model_scores.csv)

## 模拟研究

以下各项使用参数已知的模拟系统，均未在首形的机器人上验证。

| 研究问题 | 方法和结果 |
|---|---|
| 如何分离时间常数与固定延迟？ | [扫频联合拟合](figures/sweep.png)同时使用振幅和相位。真值为 59.68、8.79 ms，估计值为 61.29、8.63 ms。 |
| 一阶模型什么时候不够用？ | 给模拟系统增加一个时间常数为 30 ms 的极点。新频率上的标准化误差从 1.847 降至 1.118。 |
| 相邻帧太相似怎么办？ | [记忆核恢复](figures/kernel.png)中，相邻输入相关系数为 0.988。核的相对误差从普通最小二乘的 66.2% 降至岭回归的 11.7%。改用宽频激励后，普通最小二乘也达到 1.2%。 |
| 神经网络有额外收益吗？ | [残差学习](figures/residual.png)中，三次多项式和小型网络在四条新轨迹上的 RMSE 分别为 0.00990 和 0.00992，均接近模拟噪声标准差 0.010。 |

## 拟议的真机实验

我在软物质实验中会先减去局部平均流动，再看液滴如何偏离周围的运动。这里也可以先扣除前一个动作留下的响应，再看后一个动作是否发生变化。

![双脉冲的四组输入和模拟响应](figures/pulses.png)

分别记录静止、单独 A、单独 B、先 A 后 B，按 B 的预定起点对齐。计算

$$
C(t)=[y_{AB}(t)-y_A(t)]-[y_B(t)-y_0(t)].
$$

在初始状态一致时，线性系统的响应会抵消。线性滤波接一个静态非线性映射也能产生非零的 $C(t)$。因此还要同步记录执行器实际位置，才能进一步缩小解释范围。这里没有真机实验结果。

## 在本地复现实验

在解压后的项目根目录中打开终端，使用 Python 3.11 或 3.12。Windows 命令提示符（CMD）下可以这样新建并激活虚拟环境。

```bat
python -m venv .venv
.venv\Scripts\activate.bat
```

macOS 或 Linux 下可运行以下两行。

```bash
python3 -m venv .venv
source .venv/bin/activate
```

激活后，各平台都运行以下三行。

```bash
python -m pip install -r requirements.txt
python -m face_dynamics
python -m unittest discover -s tests -v
```

使用 Spyder 时，在它当前的 Python 环境中安装依赖，打开根目录的 `reproduce.py`，运行整个文件。输出保存在 `build/` 下。生成的 `build/explorer.html` 可以单独复制给别人。

如果保留着原始压缩包，可运行 `python -m face_dynamics pilot --archive "/完整路径/real_data.zip"`，程序会核对所用文件的校验值。项目已包含需要的 320 张小图和指令表，无需再次下载。

[数据来源](data/README.md) · [运行与结果索引](docs/reproduction.md) · [参考文献](docs/references.md)
