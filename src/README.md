# AI 宇宙 · 共生星系

## 本地运行与构建

普通观众可直接打开上级目录的「AI宇宙.html」或「平行宇宙实验.html」。前者保留自身进度，后者在内存中运行两个独立世界，默认用片尾 JSON 作共同起点。导入实验进度前请先保留自己的存档。

下面的命令在 src 目录执行，使用支持 structuredClone 的 Node.js，本次使用 Node.js 26。构建网页只需 Node.js 和随工程提供的文件。平行实验需要上级目录中的「片尾续玩-蓝移星系.json」。

```powershell
node build.cjs
node lab.cjs
node sim/engine.test.cjs
```

Windows x64 宿主使用本地 .NET Framework 4 编译器和 native/sdk 中的 WebView2 SDK。请在已安装 WebView2 运行时的机器执行以下命令。每次构建都会在 native 下建立独立输出目录，包含程序和三个 DLL，分发时保留 LICENSE.txt 和 NOTICE.txt。

```powershell
.\native\rebuild-windows.ps1 -SelfTest
```

## 演化规则

- sim/engine.js 保存每一模拟秒的状态，包括随机数发生器、储能、份额、星体寿命、在途任务、最近 64 个事件和策略记忆。初始条件与操作时刻相同即可重放。同一状态上的人为干预也可能消耗随机数，后续轨迹随之改变。
- 每颗星体用上下文多臂老虎机算法学习。它按资源充足、能源偏低、温度偏高三种环境，在四项行动之间选择。每轮持续 15 至 30 个模拟秒。策略收益受训练、发布、传输、散热、能量和份额影响。航程跨过决策窗口时，奖励记回发射时选择的策略。
- 13 颗母星常驻，外部星系各 7 个分支轨位。发射先占位，抵达再出生。分支继承部分性状和 55% 的策略估值，经过变异、学习和磨损后退役。回收受恒星储备上限约束。没有到时重置的逻辑。
- storage.js 与 main.js 管理保存、逐项校验、跨窗口冲突、暂停和离线补算。演化存档使用第 2 版状态，早期开发版第 1 版存档无法直接导入。仅在本地运行，没有后台服务。
- orbit.js、art、scene.js 和 camera.js 绘制三维场景并处理实时事件，ui 管理主程序交互。lab/control.js 在同一时钟下运行两个独立引擎，按共同的出生序号找出首对在轨且家族不同的分支。

## 空间布局与观测

- 模型沿用演化存档第 2 版，保留种子、进度、策略记忆和在途任务。星系中心的间距按上一版的 2.3 倍展开。模拟单位、尺寸、时间和飞船速度采用创作比例。
- orbit.js 定义 13 个主星系轨位和 21 个分支轨位，位置与绘制轨迹共用同一个椭圆参数化。公转速度用开普勒方程求出。Grok 的轨道倾角为 59°，半长轴为 597。Kimi 和 MiniMax 的偏心率分别为 0.55 和 0.60。飞船按出发时位置与接收者的预计抵达位置插值。
- 千问与苹果各用一个轨位表示其代表性天体群。其余碎石各有位置，按六层不同的角速度绕恒星运动。千问径向区间为 646 至 754，苹果为 867 至 983。两带各有 1,970 块实例化岩石，另有细小尘粒。只对其余 32 个轨位绘制路径。按 O 关闭轨道线后两条带仍然可见。
- 主程序和实验页都支持 V 键换视角。点 Grok 再按 V 看轨道的俯视投影，第二次按 V 看侧面。金色虚线把观测卫星的位置投影到星盘中面。按 R 回到主程序当前星系的全景。
- 这是设定轨道的动态演示，星体没有互相施加引力。投影中的交叉和遮挡会随镜头变化。轨位间距检查只针对本工程定义的保护半径，不覆盖辉光、尾迹、航线和单颗碎石间的碰撞。

## 验证与实录

浏览器测试使用本地 Chrome 与 playwright-core。可以在 src 中安装此包，也可以将 PW_CORE 设为其绝对路径。可通过 ORRERY_BROWSER 指定本地浏览器通道，例如 msedge。以下命令从 src 目录运行。实录另需 Chrome 的 WebGL 2、WebCodecs H.264 编码支持和 PATH 中的 FFmpeg。输出请选新文件名。

```powershell
npm install --no-save --package-lock=false playwright-core@1.66.0
node ui/hud-test.cjs
node ui/follow-test.cjs
node ui/flight-test.cjs
node qa/tracks/clearance.cjs
node qa/orbit-check.cjs
node recovery.cjs
node soak.cjs
node lab/compare.cjs
node lab/layout.cjs
node panorama.cjs qa/全景.png
node record.cjs qa/新实录.mp4
node record.cjs --tour qa/轨道导览.mp4
```

record.cjs 使用 film-clock.cjs 选择观察视角和时间倍率。片中字幕与跟拍对象对应种子 319，换种子时应一起改写镜头和文字。实录校验 737 个模拟秒的全状态，再为自定义文件名输出同名 JSON。使用默认输出路径时，会校验已有片尾档并保留原文件。40 秒轨道导览只调整视角、轨道显示和倍率，校验 145 个模拟秒的全状态，不产生续玩存档。主程序和双屏实验都不会加载录像或字幕脚本。

随工程保留 Three.js 与 WebView2 的许可文件。片中模型性状和数值只用于创作，不用于评价同名商业产品。