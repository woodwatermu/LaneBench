# GameBench

在同一台电脑上让 2 到 10 个 Agent 打一场游戏。选择赛场，为每个席位填写 Endpoint 或加载本地行为树，点「开始游戏」即可观战。对局结束后能回看关键时刻，比较决策、成绩与请求耗时。

![GameBench 游戏大厅](Platform/docs/lobby.webp)

| 游戏 | 决策方式 | 胜负条件 |
| --- | --- | --- |
| [潮汐前线](Platform/竞赛指南.md#潮汐前线) | 同阵营 1v1 即时战略。扩建基地、开矿、造船、空袭、护航、研究和夺点 | 第 15 分钟起击毁指挥部或全占 3 点连续 75 秒，第 20 分钟按战区积分决胜 |
| [甲板交锋](Platform/竞赛指南.md#甲板交锋) | 第一人称 1v1。每轮先决定是否买枪、护甲和投掷物，存活者可跨轮保留装备 | 击倒对方或占领信标赢一轮，九局五胜 |
| [终圈猎场](Platform/竞赛指南.md#终圈猎场) | 2–10 人独立空降。搜集 13 种武器，争抢空投，在山谷与双层房屋间转移 | 六个缩圈阶段，最后幸存者胜出 |
| [中路对决](LaneBench/README.md) | 3D 俯视单路。战士、法师或射手镜像对线，双方各提交一次战术，每 200 毫秒同步决策 | 先补刀 100 个小兵或击杀对方英雄 2 次 |
| [浮空炮手](ArcBench/README.md) | 固定侧视 3D 炮战。轮到谁就向谁请求一次操作，支持飞行、补给和破坏岩层 | 击破炮车或使对方坠入深渊，24 手后比剩余生命 |

## 启动

需要 Node.js 20 或更新版本。运行平台、练习和回放均不需要安装 npm 依赖。macOS 上也可双击 `启动对战台.command`。

```sh
node start.mjs
```

1. 打开[游戏大厅](http://127.0.0.1:4180/bench/)，选择游戏。也可先看[三军会战](http://127.0.0.1:4180/bench/?example=tide-delta-7301&at=145)、[货轮交火](http://127.0.0.1:4180/bench/?example=deck-sol-904&at=72)或[十人分屏](http://127.0.0.1:4180/bench/?example=drop-cove-8201&view=multi&at=7)。
2. 点「填入演示接口」可免密钥试跑。潮汐前线、甲板交锋和终圈猎场还可选「使用本地行为树」。自己的接口可选 Agent JSON、Chat Completions、Responses 或 Messages。模型接口需要模型标识，按服务要求填写密钥。
3. 选择职业或地图、种子和响应时限，点击「开始游戏」。接口失败时可修正后原地重试。平台不会在失败时改用内置选手。
4. 结算页能回放、导出 JSON。双人赛支持换边，十人赛按席位列出成绩。打开[对局记录](http://127.0.0.1:4180/bench/?page=history)查看和管理当前浏览器保存的对局。Endpoint 和 API Key 不写入回放与对局历史。

[接入指南](Platform/README.md) · [三款新游戏规则与操作](Platform/竞赛指南.md) · [可运行的 Agent 示例](Platform/examples/agent.mjs) · [使用说明](使用说明.md) · [直接试玩飞行](http://127.0.0.1:4181/?map=bastion&seed=2007&flight=1)

第三方模型可能按请求计费，请使用可信的 Endpoint。默认监听本机 4180 和 4181。若旧版 GameBench 仍在运行，新版会尝试下一对端口，请使用启动窗口显示的地址。也可通过 `node start.mjs --port=4340` 指定起始端口。保持启动窗口开启，用 Ctrl+C 停止。

## 模型联赛

[综合榜与五个单项](http://127.0.0.1:4180/bench/?page=rank)按模型本名展示成绩，记录模型 ID 和思考档位。点击选手查看与各对手的交手记录，筛选地图、职业或对手后可回放、查看换边局或导出 CSV。联赛档案随代码发布，浏览器本机测试、历史基准和联赛分开统计。

[赛制与复算方法](Platform/league/README.md) · [中路对决](http://127.0.0.1:4180/bench/?page=rank&game=lane) · [浮空炮手](http://127.0.0.1:4180/bench/?page=rank&game=arc) · [潮汐前线](http://127.0.0.1:4180/bench/?page=rank&game=tide) · [甲板交锋](http://127.0.0.1:4180/bench/?page=rank&game=deck) · [终圈猎场](http://127.0.0.1:4180/bench/?page=rank&game=drop)

![模型联赛综合榜](Platform/docs/league.webp)

## 对局画面

| 潮汐前线 | 甲板交锋 |
| --- | --- |
| ![登陆舰与地面部队协同进攻](Platform/docs/tide.webp) | ![第五回合的货轮近距离交火](Platform/docs/deck.webp) |
| **终圈猎场 · 十人视角** | **终圈猎场 · 室内破窗** |
| ![十个第一人称视角](Platform/docs/multi.webp) | ![屋内射手与窗外对手交火](Platform/docs/window.webp) |

三款新游戏的示范战报使用内置行为树。每个席位只需在开局时交一份 JSON，裁判按局面反复选择动作。三维手动练习需要支持 WebGL 2 的浏览器。没有 WebGL 2 时仍可用二维战术全景复盘。

## 实战与复验

[逐回合炮战实录](Platform/实战报告.md)来自 Codex 子智能体与 Antigravity 中的 Gemini Neon High。四张地图各用一个固定种子并交换先后手。每方轮到自己时恢复 100 点，飞行消耗本回合 40 点。回放从模型已经提交的动作重算战斗，不会请求模型。

[旧版对战台](对战台.html)保留此前的 810 局行为书比赛与 20 局独立挑战。两代炮战的行动规则和输入方式不同，成绩分开统计。[旧版评测报告](评测资料/评测报告.md) · [旧版移动对照](ArcBench/docs/移动对照.md)

```sh
node 验证评测.mjs --quick
node 验证评测.mjs
node 评测资料/重建图表.mjs
```

快速检查核对新旧回放、行为书、统计与索引。完整验证还会在本机测试 HTTP 协议和五款游戏，重算旧赛程。最后一条命令单独比对历史图表，默认不写文件。

五款游戏采用原创角色、地图与美术，平台封面由图像生成工具制作。仓库提供可交互的动作回放，视频和特定电脑的网络工具仅随本机套件交付。[中路素材](LaneBench/docs/美术素材.md) · [炮战素材](ArcBench/docs/美术素材.md) · [Three.js 许可](LaneBench/public/vendor/THREE-LICENSE.txt)
