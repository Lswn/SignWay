# SignWay Old_Version_1.1.1

> 这是历史版本说明，不是当前版本。当前1.x说明见 [README.md](../../README.md)。
> 1.x最终源码快照归档：`legacy/SignWay-1.x-source.zip`。

### 1.1.1：修复传送到远处后原牌被误删

用户反馈“还有第二块牌，但传一次后再想传必须重新进世界”。排查结果不是点击去抖或菜单锁，而是 **把未加载区块的 `getBlock()===undefined` 当成了木牌不存在**：

- Bedrock API `Dimension.getBlock()` 在区块未加载时返回 `undefined`，并不会一定抛异常。`syncDimension()` 旧逻辑是 `if (!block || !isSignBlock(block)) registry.delete(...)`。当玩家刚传送到远处，再打开查看页/聊天列表时，它会遍历本维度登记的所有传送点，把仍在远处、区块尚未加载的起点牌从登记表删除。于是本次会话再也看不到原牌，重进世界后玩家附近的自动扫描又把实体木牌找回来，看起来就像“每块牌只能用一次、要重新进世界”。这不是 Minecraft 的限制，是本脚本的判定错误。
- 修复：`syncDimension()` 和 `syncPendingRefreshes()` 只有在 `block !== undefined` 且确认方块已不是木牌/文字已清空时才删除；`undefined` 表示未知未加载，保留登记，待以后区块加载再校验。`teleportToSign()` 也以 `targetBlock !== undefined` 作为 `chunkLoaded`，目的地未加载不会误删目标，仍可走未加载候选点+`teleport(checkForBlocks:true)`。
- 同维度两块牌即使相距300格也可以连续传送；区块加载后如果牌真的被拆掉/改成空白，仍会被正常清理。已加载方块的旧行为/原版编辑/1.1.0维度隔离都不变。
- 回归实测：在被备份的40多天试验档中，把玩家切到临时 creative 并进入下界，在 `(-100,70,0)` 与 `(-400,70,0)` 放两块有字木牌 NetherA/NetherB。`debugstate` 显示登记4条（原主世界2 + 下界2）；在下界打开菜单列出 NetherB 3格、NetherA 300格 → 选 A 成功后 `/signway:list` 仍列 **2块下界牌**（旧代码会删B）→ 不重进世界再次打开菜单，列 A 1格、B 301格 → 选 B 回到 `(-399,32,0)` 并再次得到成功提示 → `/signway:list`仍是A、B两块。两次跨300格往返均未丢登记。测试用的是 `/signway:menu`打开同一菜单/同一传送路径；未声称自动点击真实木牌。结束后恢复试验档测试前备份，正式安装1.1.1、`DEBUG=false`，测试牌/位置/creative均已回滚。
