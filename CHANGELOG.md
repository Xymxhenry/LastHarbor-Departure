# Last Harbor: Departure · 更新记录 / Release notes

[在线试玩 / Play online](https://lastharbor.zhuiguang.tech/) · [中文指南](README.zh-CN.md) · [English guide](README.md)

## 1.1.4 · 2026-12-12

### 自 1.1.1 以来的变化

- **第五章**　感染者、机械猎狗和清场人员能绕过货柜，追到七号泊位的围栏和码头边缘。追兵会沿路寻找最后一次发现你的位置。机械猎狗遇到过窄的通道会接近入口。
- **第三章**　六号泊位主路的两座高台相互错开，西侧绕行路线保留了大部分遮挡。狙击手失去目标后保持最后的朝向。
- **补给与动作**　弹药补给点和第二章岗亭会补满已持有枪械的弹匣和备弹。普通清场人员停步时自然站立，受击时不再僵直。
- **性能**　简化远处角色的模型，错开远处角色的动画更新，减少每帧的计算量。

### Changes since 1.1.1

- **Chapter 5**　Infected, hounds and clearance personnel can follow you around containers to the fences and quay at Berth 7. They investigate your last known position even when the detour takes time. Hounds approach the entrance to gaps too narrow for them.
- **Chapter 3**　Two raised platforms overlook different stretches of the main route at Berth 6. Most of the western detour remains sheltered. Snipers keep their last facing direction when they lose sight of you.
- **Supplies and movement**　Ammo pickups and Chapter 2 guard booths refill magazines and reserves for the firearms you carry. Regular clearance personnel come to a standing stop and keep moving when hit.
- **Performance**　Distant characters use simpler meshes and staggered animation updates to reduce work per frame.

## 1.1.1 · 2026-12-12

- 封住第二章入口左侧货柜间和对侧箱尾的空隙，维护门仍可正常折返。
- 加载页和标题页右上角直接切换简体中文与英语，和设置共用语言偏好。
- 首页直接打开完整游戏，保留开始、继续和设置。旧书签自动跳转，章节回看保留在暂停菜单中。

- Sealed two gaps beside the Chapter 2 entrance. The service gate still allows backtracking.
- Switch languages while loading or from the title. Settings shares the same preference.
- The home page opens the campaign directly. Old bookmarks redirect home. The title keeps New game, Continue when available and Settings. Replays remain in the pause menu.

## 1.1.0 · 2026-12-12

### 简体中文

- **探索与存档**　按 M 打开港区地图和任务记录。地图标出目的地、已发现的设施与补给，路线由玩家选择。退出后可从最近的章节入口继续。存档保存在当前浏览器中。
- **黑箱堆场**　进入第一条货道前可以折返补给。三座带绿色十字的岗亭可选，进入后感染者会散开。绕过岗亭也能触发后续遭遇。
- **追逐**　感染者会根据脚步、落地声和视线更新目标位置。站在箱子上时，它们会接近能到达的边缘。七号泊位的感染者能沿货柜与仓库楼梯上下追赶，也能从桥下绕到楼梯口。
- **交战节奏**　清场人员和感染者受到非致命伤害时仍可完成攻击。第五章的机械猎狗和无人机受击后能继续交战。第三章的狙击手会转身观察不同方向。无人机被摧毁后，残骸不再造成延迟伤害。
- **语言与画面**　加入中英文切换、三档地图引导、鼠标模式和自动画质。调整首章资源加载和画质切换时机。按 F3 查看本地性能数据。

### English

- **Exploration and saves**　Press M to see objectives, discovered facilities and supplies. Choose your own route. Continue restores the latest chapter entrance in the same browser.
- **Blackbox Yard**　You have time to return for supplies before entering the first lane. The three marked guard booths break pursuit. All encounters can still trigger if you bypass the booths.
- **Pursuit**　Infected follow sight, footsteps and landings. They can approach the edge of a crate, take either stairway at Berth 7 and find the stairs from beneath the bridge.
- **Encounters**　Clearance personnel and infected can finish an attack after taking a nonlethal hit. In Chapter 5, hounds and drones can stay engaged when hit. The Chapter 3 sniper scans multiple approaches. Destroyed drones no longer deal delayed crash damage.
- **Language and graphics**　Switch between English and Simplified Chinese, choose from three guidance levels and adjust mouse look or adaptive quality. Chapter 1 loads assets in stages. Press F3 for local performance data.

[导航 / Map](docs/NAVIGATION.md) · [感染者 / Infected](docs/INFECTED-AI.md) · [交战 / Combat](docs/COMBAT.md) · [画面与性能 / Graphics](docs/GRAPHICS.md)
