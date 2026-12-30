# SignWay Old_Version_1.0.1

> 这是历史版本说明，不是当前版本。当前1.x说明见 [README.md](../../README.md)。
> 1.x最终源码快照归档：`legacy/SignWay-1.x-source.zip`。

### 1.0.1：从“按住”改为真正单击

用户明确要求“左键点一下，不是一直按着”。API 调研后改用 `world.afterEvents.entityHitBlock`：玩家攻击命中木牌的第一次事件就打开列表，不必等破坏进度。

- 同一鼠标按下的连续命中用玩家级 8-tick 门槛去重，菜单关闭后给 5-tick 防回弹。
- 保留 `playerBreakBlock.before` 作为安全网：非潜行一律取消破坏；只有没有收到即时命中事件时才退回旧触发。潜行+左键仍放行拆牌。
- 这一版本验证了原版右键编辑器仍可输入 `TestHome` 并自动进入列表、单击约 0.9 秒内出菜单、木牌完好。
