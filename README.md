# SignWay 木牌传送

[简体中文](README.md) | [English](README.en.md)

一个给 **Minecraft 基岩版** 用的「木牌传送」行为包：木牌仍然按原版方式写字，**左键单击立在地面/方块顶面的立式木牌**会打开本世界的传送列表，点另一块立式木牌的文字就能传送到它旁边，像《饥荒》里的木牌传送点。适合单人、局域网和多人服务器。

- 当前发布版：**1.2.0**（独立行为包，不需要资源包，不依赖其他 Mod）
- 开发/实测版本：Minecraft for Windows 基岩版 **1.26.71**
- 清单最低版本：`min_engine_version = [1, 26, 70]`
- 脚本依赖：`@minecraft/server 2.8.0`、`@minecraft/server-ui 2.1.0`（均为稳定版，不需要实验玩法）
- 行为包 header UUID：`205547d9-7057-4e9d-958a-196a94597f8c`
- 脚本模块 UUID：`168d728e-5d2f-47e9-96f7-9e474fab780d`
- 发布文件：`dist/SignWay-1.2.0.mcaddon`（12,950 字节，SHA-256 `7df603dc82a545524774e0e31483da3ac584cb5a2d8a57bc0dcdb4480e772ce7`）

> 这是纯行为包/服务端脚本 Mod。多人时只需世界/服务器启用它，其他玩家正常进服即可，不需要每个客户端各装一份。

## 玩家快速下载与安装

**[下载 SignWay 1.2.0（.mcaddon）](https://github.com/Lswn/SignWay/releases/download/v1.2.0/SignWay-1.2.0.mcaddon)** · [查看 Releases](https://github.com/Lswn/SignWay/releases)

1. 下载 `.mcaddon`，用 Minecraft 打开它完成导入（Windows 可双击；手机用“打开方式”选择 Minecraft）。
2. 进入世界 → 设置 → 行为包 → 在“我的包”中找到 SignWay → 激活到世界 → 进入游戏。
3. **不需要资源包或实验玩法**；需要 Minecraft 基岩版 1.26.70 或更高。多人服务器只需服主安装，详细步骤见[安装](#安装)。

## 目录

- [玩家快速下载与安装](#玩家快速下载与安装)
- [玩家使用说明](#玩家使用说明)
- [安装](#安装)
- [历史版本文档与源码快照](#历史版本文档与源码快照)
- [当前版本设计与取舍](#当前版本设计与取舍)
- [实现结构](#实现结构)
- [给其他 AI 的复刻规格](#给其他-ai-的复刻规格)
- [已实测结果与已知限制](#已实测结果与已知限制)
- [许可证](#许可证)
- [常见问题](#常见问题)

## 玩家使用说明

### 写字

对着木牌正常右键/使用，打开的就是 Minecraft 原版木牌编辑器。正面、背面、多行文字、原版染色等都照常可用。SignWay 只用脚本读取立式木牌的文字，不替代原版编辑；右键编辑交互不会被取消。空白牌、墙牌和悬挂牌不会成为目的地。

### 打开传送列表

只对**立着的立式木牌**参与：木牌本身是立在地面/方块顶面的 standing sign（橡木等各类木头的 `*_standing_sign` 以及旧版 `standing_sign`），并且写过至少一面文字。**贴在箱子侧面的墙牌、墙上的 wall sign、悬挂式 hanging sign 都只作原版装饰，不算传送点**。对着墙牌/悬挂牌左键不会打开 SignWay 菜单，按原版规则处理；扫描/右键编辑也不会把它们登记进列表。旧版本若误登记过墙牌/悬挂牌，升级后当该区块可读时会从传送登记清理掉。立在方块顶面的牌本身属于立式牌，与下面垫的是什么方块无关。

对着立式木牌用普通攻击键/PC 左键**轻点一下，不需要长按**。攻击命中时列表立即打开，木牌不会被破坏。列表每页最多 8 项，超过会自动分页，只列**其他**符合条件的有字立式木牌；显示木牌文字、所在世界和距离。

- 只列出玩家**当前维度**的木牌：主世界只列主世界、下界只列下界、末地只列末地。
- 当前被点击的这块木牌不会出现在自己的列表里。
- 从 `/signway:menu` 打开的菜单没有“当前木牌”，因此同世界所有有字立式木牌都可选。
- 正反面都不同文本时一并展示（`正面 ｜ 背面：...`）。
- 全服最多保存 200 条有字立式木牌。

### 传送

点列表中的一项会传送到目标木牌旁有地面支撑、头脚有空位的安全位置，而不是塞进木牌方块里。成功后播放末影人传送音效并显示类似 `已传送到「方块」（主世界）。` 的提示。目标木牌若已被别人拆掉会提示并刷新列表；没有安全落脚点时不会硬传送。

### 拆木牌

对传送立式木牌，**潜行/蹲下 + 左键**才会正常拆除，并从登记表移除；不潜行的左键只打开列表。墙牌、悬挂牌不是锚点，始终按原版方式处理。SignWay 不做额外的爆炸免疫或其他不可破坏设置。

### 可选命令（所有玩家可用）

三条命令均为 `CommandPermissionLevel.Any`、`cheatsRequired:false`，不需要 OP、不需要开作弊。

| 命令 | 作用 |
|---|---|
| `/signway:menu` | 不借助木牌，直接打开当前世界的传送列表 |
| `/signway:scan` | 重新扫描当前世界、玩家周围约 24 格的立式木牌并刷新登记（墙牌/悬挂牌跳过） |
| `/signway:list` | 在聊天里列出当前世界已登记立式木牌的文字与坐标（最多展开 30 条） |

不用命令也能玩，左键立式木牌就是主入口。

### 登记、更新与多人

- 玩家放下立式木牌、用右键打开编辑器时会登记待刷新目标；每 10 tick 轮询，等原版文字保存后读取，所以新牌写完、旧牌改字都会同步。墙牌/悬挂牌不会加入待刷新队列。
- 进入世界时延迟约 1 秒扫描初始玩家周围半径 24 格的木牌；移动约 16 格以上时会增量地扫描沿途半径约 20 格的区域；打开列表时还会刷新当前维度并扫描附近 10 格。
- 登记表存在**世界动态属性** `signway:signs_v1`，全服共享。A 写的牌 B 能看到，改字/拆除所有人同步。
- 每位玩家的菜单忙碌标记、点击去抖、欢迎提示、探索位置都按 `player.id` 独立保存；不同玩家可以同时打开/翻页/选择自己的列表，不会互相锁住。
- 下界、末地、主世界三套可见性严格隔离；其他维度的记录只是隐藏，不是删除，去对应世界后能正常显示。

## 安装

### Windows 本地/自己开多人世界

1. 备份世界并完全退出游戏。
2. 导入 `SignWay-1.2.0.mcaddon`（或把解包的 `SignWay/` 行为包放进世界/共享 `behavior_packs` 目录）。
3. 在世界设置启用 **Sign Way 木牌传送 / SignWay 的 1.2.0 行为包**，重新进世界。
4. 只需要行为包，不需要资源包，不需要开启任何实验性开关。

### Bedrock Dedicated Server / 面板服

1. 停服，备份目标世界和 `world_behavior_packs.json`。
2. 将解包的行为包目录放到 `<SERVER_ROOT>/behavior_packs/signway_110/`（目录名随意，下面应直接是 `manifest.json`）。同 UUID 的旧 SignWay 移出扫描目录，保留其它行为包。
3. 在 `<SERVER_ROOT>/worlds/<level-name>/world_behavior_packs.json` 中保留其它条目，替换同 UUID 条目为：

```json
{"pack_id":"205547d9-7057-4e9d-958a-196a94597f8c","version":[1,2,0]}
```

4. 重启，确认日志无 SignWay 脚本/依赖错误。不需要改 `world_resource_packs.json`。
5. 普通成员的正常交互/建造权限即可；不要把全服玩家设为 OP，也不要为此开作弊。服务端需支持上述脚本 API；旧版请升级到 1.2.0。

A 进服放下并写好一块立式木牌后，B 用同维度普通左键即可看到；多账号实测建议由服主用两个普通非 OP 玩家执行。

## 历史版本文档与源码快照

主 README 只保留当前 1.2.0。更早版本的设计与实测记录移到了 `docs/old/`，每个版本均有中英文：

| 旧版本 | 中文 | English |
|---|---|---|
| 1.0.0 | [Old_Version_1.0.0.md](docs/old/Old_Version_1.0.0.md) | [Old_Version_1.0.0.en.md](docs/old/Old_Version_1.0.0.en.md) |
| 1.0.1 | [Old_Version_1.0.1.md](docs/old/Old_Version_1.0.1.md) | [Old_Version_1.0.1.en.md](docs/old/Old_Version_1.0.1.en.md) |
| 1.1.0 | [Old_Version_1.1.0.md](docs/old/Old_Version_1.1.0.md) | [Old_Version_1.1.0.en.md](docs/old/Old_Version_1.1.0.en.md) |
| 1.1.1 | [Old_Version_1.1.1.md](docs/old/Old_Version_1.1.1.md) | [Old_Version_1.1.1.en.md](docs/old/Old_Version_1.1.1.en.md) |

1.x 当前最终版本为 1.2.0，也是当前发布版。[legacy/SignWay-1.x-source.zip](legacy/SignWay-1.x-source.zip) 是该最终版本的完整源码快照，含双语历史全文，供回退、审计或以后出现 2.x 时保留旧线；校验见 [legacy/SHA256SUMS.txt](legacy/SHA256SUMS.txt)。旧版问题不会回填到当前版。

## 当前版本设计与取舍

### 1.2.0：只让立在地面/方块上的立式木牌参与传送

用户要求“安在箱子上的牌子不要算在传送里面，只算放在方块上的”，并明确不做任何不可破坏/爆炸保护。实现上按**木牌类型/安装姿态**区分：

- 全量 `SIGN_TYPE_LIST` 仍用于识别原版木牌类型；新增 `STANDING_SIGN_TYPES`，只接受旧版 `minecraft:standing_sign` 与各种 `*_standing_sign`。`isRegistryEligibleSign(block)` = 立式类型 + 当前确有 Sign 组件。
- `updateEntryFromBlock()`、`registerRefreshTarget()`、`scanArea()`、待刷新/维度同步、传送目标验证、`openMenuFromAttack()` 与 `playerBreakBlock.before` 全部改用立式资格判定。墙式 `*_wall_sign`（包括挂在箱子侧面的标签牌）与 `*_hanging_sign` 完全不进待刷新队列、不进登记表、不弹菜单、不被当作传送目标。
- 墙牌/悬挂牌仍可正常右键写字，因为它们本来就是原版木牌，只是 SignWay 不把它们当锚点。对墙牌左键按原版处理；潜行拆立式牌照旧移除登记。本版没有 `unbreakable`、爆炸过滤或复原逻辑，TNT等按原版可拆。
- 旧版本的动态属性记录里若含墙牌/悬挂牌，升级后 `syncDimension()` 读到实际方块发现不合格会删除；正常的立式牌记录继续保留。
- 实测（40多天试验备份内）：临时creative到高空搭建石平台；在 `(200,111,200)` 放立式牌并写 `GroundTeleport`；在 `(204,111,200)` 放 chest、紧贴其侧放 `wall_sign` 于 `(205,111,200)` 并写 `ChestLabel`。两条写入都成功，且 `/execute if block 205 111 200 wall_sign` 确认装饰牌真实存在。站在平台执行 `/signway:scan` 返回“附近已登记 1 个有文字的木牌”（只数立式牌）；`/scriptevent signway:debugstate` 为`registry=3`：原主世界「方块」「生物产出」+ 新`GroundTeleport`，**没有** `ChestLabel`。随后恢复试验档测试前备份，正式安装1.2.0 `DEBUG=false`。

### 为什么没有采用更“省事”的方案

- **不覆盖 `setText` 来模拟传送**：那会破坏原版编辑内容与可逆性；传送只读原版文字。
- **不把所有木牌每 tick 全扫**：只用已加载区域 `getBlocks` 扫木牌类型，增量扫描+事件刷新，避免无谓卡服。
- **不做全局单例菜单**：界面和点击状态每人独立，A 的窗口不会阻塞 B。
- **不用命令当主入口**：普通玩家门槛和作弊要求不可控；命令只是可选的兼容入口。

## 实现结构

```text
SignWay/
├── manifest.json            # format_version 2, header/script 版本 1.2.0，依赖 server + server-ui
├── pack_icon.png             # 木牌传送门像素图标
├── scripts/main.js           # 全部逻辑（约 1,000 行，无第三方库）
└── texts/{languages.json,zh_CN.lang,en_US.lang}
```

仓库外层的打包脚本用 Python `zipfile` 将 `SignWay/` 内容压成 `.mcaddon`，并校验 manifest、`const DEBUG=false`、资源清单、重读归档确认与源一致，最后输出 SHA-256。

主要运行数据流：

```text
world.afterEvents.entityHitBlock ──命中木牌──> openMenuFromAttack(player, block)
                                                   │ 玩家级去重
                                                   ▼
                                       ActionFormData.show(player)
                                                   │
                                   选中 entry ──> teleportToSign(player, entry)
                                                   │ 维度校验 → 目标仍是木牌
                                                   │ → 候选安全位置逐个 teleport(checkForBlocks)
                                                   ▼
                                            成功提示/回到游戏
```

- `ensureRegistryLoaded()`：从 `world.getDynamicProperty(REGISTRY_KEY)` 读 `[[dim,x,y,z,front,back],...]`；`persistRegistry()` 反向写回。
- `cleanLabel()`：通用文本展开清洗；`readSignText()` 先 `getText`，空则 `getRawText`。
- `scanArea()`：只枚举当前已加载维度；`updateEntryFromBlock()`只接受`isRegistryEligibleSign`。`syncDimension()`：只在方块实际可读且被确认不是合格立式牌/变空时才清理，`getBlock()===undefined`（未加载）必须保留记录；加载时才更新文字。
- `openSignMenu()` async：分页循环 ActionForm，处理 `UserBusy`、取消、上一页/下一页，扫描+过滤+按同维距离排序；`finally` 清忙碌并设去抖。
- `arrivalCandidatesLoaded/Unloaded`：生成木牌旁的站位候选，再以 `teleport(location,{dimension:player.dimension,checkForBlocks:true,keepVelocity:false})` 尝试。
- `registerDebugTools()` 仅在 `DEBUG=true` 时生效；发布版 `DEBUG=false`，不存在给玩家的调试 scriptevent 行为。

## 给其他 AI 的复刻规格

目标：在一个空的 Add-on 项目中独立重建同样的行为，而不是生成只有外观的假功能。可按下列顺序实现并验收；若只是要安装现成版本，用上一节即可，无需重新编码。

### 输入与约束

- 目标 Minecraft Bedrock **1.26.70+**，实测客户端 1.26.71；用稳定 `@minecraft/server` 2.8.0 与 `@minecraft/server-ui` 2.1.0。不要要求实验开关。
- 行为包与任何其它 Mod 独立；不要修改/删除同一世界中无关的包。新项目请生成自己的 UUID 或使用本清单固定 UUID（若更新现装包必须保持同 UUID，并同步版本）。
- 玩家可见文案用简体中文；代码注释可精简；发布包不能留 DEBUG 命令可用。

### 复刻步骤

1. **脚手架**：写 `manifest.json`（header/script 当前1.2.0，声明 server、server-ui、本行为包），做 256×256 `pack_icon.png`，写 `zh_CN`/`en_US` 的包名描述；确认能被游戏作为行为包识别。
2. **持久登记**：实现维度归一化、木牌类型集合、单独的立式类型判断（只允许standing，wall/hanging全部排除）、sign key、`getText/getRawText` 双通道读正反面、世界动态属性读写。登记、刷新、扫描、目标验证都要用同一资格函数。
3. **发现与同步**：订阅放置后、方块交互前（不取消编辑）、方块破坏后（移除登记）；待刷新队列每 10 tick 处理，文字为空不登记；进服延迟20 tick初始扫描；每100 tick按位移触发探索扫描；打开菜单时同步当前维度+附近扫描。**未加载判定很关键**：`getBlock()`返回`undefined`只代表当前不可读，不等于被拆；同步/待刷新/传送校验都必须保留。只有拿到实际方块并确认非木牌/空文字才清理。
4. **列表**：ActionFormData，每页8，按距离排序；只显示当前维度、排除当前键、过滤空白；显示标签、维度、距离；附翻页。
5. **安全传送**：先确认目标仍是同维度木牌并刷新文本；生成附近实体地面的站立候选；`teleport` 使用 `checkForBlocks:true`；错误/目标消失/无落点给明确提示；加维度双保险校验。
6. **单击交互**：`afterEvents.entityHitBlock` 只对玩家攻击**合格立式牌**触发，速度是“一次点击立即弹出”；同一按下的重复事件短时间去重。保留 `beforeEvents.playerBreakBlock` 取消非潜行破坏作为回退保护；潜行放行。墙牌/悬挂牌在命中前就直接忽略，走原版，不拦截破坏。
7. **可选命令**：`system.beforeEvents.startup` 里通过 customCommandRegistry 注册 scan/list/menu，Any + 不要求作弊；命令回调不能在 before 事件里直接改状态，使用 `system.run`。
8. **多人状态隔离**：任何临时 UI 锁/去抖都按 `player.id`；共享的只有世界登记/待刷新数据；不要用全局单个 `menuOpen` 布尔。
9. **测试**：先在备份的可丢弃世界设 `DEBUG=true` 安装测试副本，按测试矩阵验证后 `DEBUG=false` 构建；用 zip/hash 验证最终包，恢复备份，不把测试牌/测试位置/临时控制选项留给用户。

### 建议的验收测试矩阵

| 测试 | 操作 | 期望 |
|---|---|---|
| 读原版文字 | 给旧牌写 `TestHome` | `/signway:list` 出现 `TestHome` 与正确坐标 |
| 原版编辑保留 | 右键有字牌 | 仍出现原版粉红编辑器，光标/输入正常 |
| 单击 | 不潜行轻点木牌一次（临时手柄/键盘映射可辅助自动化） | 立即弹列表，牌不碎、不掉落 |
| 当前排除 | 对 A 立式牌打开 | 列表没有 A，有同世界其他有字立式牌 |
| 立式/墙式过滤 | 立式牌写`GroundTeleport`；箱侧`wall_sign`写`ChestLabel`，再`/signway:scan`、debugstate/list | 仅立式牌计1并进登记；已写字的箱侧墙牌真实存在但0登记、不能作目的地；打墙牌不弹菜单 |
| 同维传送 | 选「方块」 | 到旁人可站的位置，聊天提示成功 |
| 远距离连续往返 | 同维度一近一远两块牌，传远处后再开列表/菜单、再传回来，全程不重进世界 | 两块一直登记、可多次互传；未加载时列表不消失，加载后确认被拆的牌才清理 |
| 维度隔离 | 三维度各放牌同时登记，查看列表与传送 | 各世界仅见自己，跨维度不可能 |
| 分页 | 超过8个同维有字牌 | 上下页翻页稳定、选择映射正确 |
| 拆除 | 潜行+左键 | 牌消失且列表移除；普通左键不拆 |
| 多人 | 两普通号同时开菜单/一方拆目标 | 各自独立，另一方点失效目标得到安全提示 |

### 复刻时的常见坑

- 把 `playerBreakBlock.before` 当主触发会变成“长按”，必须改 `entityHitBlock`。
- `entityHitBlock` 对同一按住可能多次触发；必须去抖；after 事件中不能直接改方块/实体，用 `system.run`。
- **不要用 `if (!getBlock(...)) registry.delete(...)` 判断木牌消失**：未加载区块返回undefined，会让每次远距离传送把出发牌删掉，只得重进世界才扫描回来。只清理实际已读到的非木牌/空文本方块，并回归测试“A↔B多次往返且不重进”。
- **不要只在显示列表时过滤墙牌**：登记/待刷新/扫描/`entityHitBlock`/`playerBreakBlock.before`/目标验证都要用同一`isRegistryEligibleSign`，否则点击墙牌仍可能弹菜单或旧墙牌记录继续可传。只允许standing类型；`wall_sign`、`hanging_sign`直接走原版。
- 只在菜单显示项目但后端传送不查维度，可能被旧菜单/伪造条目跨维度；后端必须再验。
- `beforeEvents` 回调处于受限执行环境，状态变更排到 `system.run`；不要取消右键交互。
- 如果直接在发布版留下调试 scriptevent、`DEBUG=true` 或测试牌，就是不完整交付。

## 已实测结果与已知限制

开发机（Windows 基岩版1.26.71）在备份/可回滚世界实测：

- 冷启动自动识别原世界「方块」`(-633,64,-347)` 与「生物产出」`(-629,64,-347)` 两块木牌，`/signway:list` 与菜单可见；选「方块」到其旁并提示成功。
- 原版右键编辑器仍可输入 `TestHome` 保存并自动登记；普通左键轻点一次约0.9秒内弹列表，牌未破坏。潜行+左键可拆牌并移除登记。
- 主世界、下界、末地同时有真实测试牌时，各维度菜单/命令列表只显示当前维度条目，实际传送只在本维度成功，不能跨维度。
- 同维远距离：旧未加载误删问题修复后，下界 A/B 相距300格，从B选A成功、列表仍有两块；不重进世界再次打开并选B成功传回，列表仍完整。未加载只保留，实际读到非牌/空文字才清理。
- 1.2.0立式过滤：隔离石平台上放立式牌 `GroundTeleport`，旁边箱子侧面贴有字墙牌 `ChestLabel`。两块真实存在并能正常写字；`/signway:scan` 只登记立式牌，debugstate中登记不含 `ChestLabel`。墙牌不弹菜单、不能作目的地、普通左键走原版。
- 测试后恢复安装后的干净快照，临时牌、位置、游戏模式改动被回滚；正式安装 `DEBUG=false`。

已知边界：

- 安全落点、维度隔离与立式过滤在本地实测，未在生产公网服务器多账号长时间压测。
- 200条是登记设计上限；服务器需允许正常成员放置、破坏和交互。
- 本 Mod 只读木牌文字并自行登记，不提供不可破坏、防爆或恢复逻辑；普通左键不拆牌是交互保护，潜行+左键仍按原版拆除。
- 未加载区块 `getBlock()===undefined` 不等于木牌不存在，必须保留；若某些第三方服务端脚本API行为不同，先在测试世界验证。
- 发布 `DEBUG=false`，不提供玩家可用诊断命令；命令 `signway:scan/list/menu` 是普通操作入口，不要求作弊。

## 许可证

本项目采用 [MIT License](LICENSE) 许可发布。可以自由使用、修改和再分发（包括商业用途），再分发时请保留版权声明和许可证声明。软件按“原样”提供，不附带担保。

## 常见问题

**为什么左键没弹窗？** 确认未潜行，且点的是立在地面/方块顶面的立式木牌；墙牌、悬挂牌、箱子上的标签牌只作装饰。普通左键点一下，不用长按。旧1.0.0是按住触发，请更新到1.2.0并完全重启。

**为什么别的维度木牌不见了？** 这是按维度严格隔离的设计：去对应维度才显示，不能跨维度传送；换维度不会销毁登记数据。

**为什么贴着墙/箱子安装的牌不参与？** 1.2.0只让立式牌作传送点；墙牌和悬挂牌仍可原版写字，但不会进登记、菜单或目标。

**为什么有时列表少一块远牌？** 当前1.2.0保留未加载区块中的登记，只有实际读到方块已不是牌或文字清空才清理。若仍发生，请确认服务端/客户端均为1.2.0并记录坐标与加载状态；旧1.1.0的未加载误删已修复。

**传送会不会卡在墙里？** 会先在目标牌旁按已加载/未加载情况生成候选站位，用 `teleport(...,{checkForBlocks:true})` 逐个尝试；失败会提示没有安全落点，不会把玩家传到异维度。

**多人要不要每个人安装？** 只需世界/服务端的共享行为包启用；其他玩家正常进服即可。每个玩家有独立菜单/去抖状态，登记表由世界共享。普通成员权限即可，无需OP或作弊。
