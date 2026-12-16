# 逐月签约底价叠加「封顶月度返还≈0」设计

- 日期：2026-12-07
- 状态：待评审
- 关联页面：签约指导页 → 配置组卡片 → 固定价方式 → 逐月签约底价（保本求解）
- 关联实现：[signingGuidance.js](../../../src/store/signingGuidance.js)、[signingGuidanceEngine.js](../../../src/utils/signingGuidanceEngine.js)、[ConfigGroupCard.vue](../../../src/pages/SigningGuidancePage/components/ConfigGroupCard.vue)

## 一、背景

「逐月签约底价（保本求解）」目前的做法是：曲线固定，逐客户逐月对固定价二分，使当月毛利（零售收入 − 购电成本）趋近于 0。

现有零售收入已经扣减封顶返还：

```
返还单价_m = max(竞价电能量均价_m + 约定价差 + 批发分摊传导单价 − 当月上限_m, 0)
竞价收入_m = 当月电量_m × (封顶后竞价电能量价_m + 批发分摊 + 约定价差) + 峰谷净额_m
```

因此固定价把竞价价推高到封顶线以上后，收入进入平台期：固定价继续上升，毛利不再变化，但「月度返还」会持续为正。

新需求：在毛利≈0 的基础上，触顶月份还要让封顶月度返还≈0。

## 二、已确认决策

1. 保留现有「毛利≈0」二分，不改变其求解逻辑。
2. 后处理：若求出的保本价触顶，则把固定价回退到「刚好不触顶」的封顶边界价。
3. 未触顶月份只要求毛利≈0，行为不变（此时返还本来就是 0）。
4. 仅当配置组开启封顶（`bid.capEnabled !== false`）时执行返还回退。
5. 区间内无论如何都无法同时满足时，取最接近的边界价，并在结果中标记提示。
6. 界面采用「标记 + 摘要」：单元格标记回退状态，求解摘要显示回退月数与无法避免返还的月数。
7. 不执行 git commit / push。

## 三、计算口径

### 3.1 现有毛利二分

逐客户逐月，`P ∈ [fixMin, fixMax]`：

```
毛利(P) = 零售收入(P) − 当月购电成本
```

- 零售收入按该客户套餐（标准平价 / 竞价配置 / 自动择优）由 `calcMonth` 计算，已含逐月封顶返还。
- 当月购电成本来自 `calcCost`，与固定价无关。
- 现有停止条件：`|毛利| ≤ 1 元`。

### 3.2 返还单调性

`返还单价 R(P)` 随固定价单调不减：固定价升高 → 竞价电能量均价升高 → 封顶比较值升高 → 返还单价只增不减。

因此「不触顶」的价格集合是一个从 `fixMin` 开始的连续区间 `[fixMin, P_cap]`，`P_cap` 即封顶边界价。

### 3.3 回退算法

在 `solveBreakEven` 内，对每个已求出价格的「客户-月」：

1. 取 `R(P) = marginAt(P).refundPer`。
2. 若 `R(P_gross) ≤ REFUND_TOL`：未触顶，保持原价。
3. 否则在 `[fixMin, P_gross]` 上二分，找最大的 `P_cap` 使 `R(P_cap) ≤ REFUND_TOL`。
4. `P_cap` 向下取整到 0.01；若取整后 `R(P_cap) > REFUND_TOL`，以 0.01 为步长继续下调，直到满足或到达 `fixMin`。
5. 校验 `|毛利(P_cap) − 毛利(P_gross)| ≤ 1 元`：
   - 通过：写入 `P_cap`，标记 `capAdjusted = true`，记录 `rollbackFrom = P_gross`；
   - 不通过：保留原价，标记 `capRollbackFailed = true`，并在摘要中提示。
6. 若 `R(fixMin) > REFUND_TOL`：区间内最低价都触顶，返还无法为 0。取 `fixMin` 作为「最接近封顶边界」的价格，校验毛利不劣于原结果，并标记 `capUnavoidable = true`。

### 3.4 容差

| 项目 | 容差 |
| --- | --- |
| 毛利 | ±1 元（沿用现有） |
| 返还单价 | ≤ 0.005 元/MWh（显示为 0.00） |
| 固定价 | 保留两位小数；封顶边界向下取整 |

## 四、各分支处理

| 求解分支 | 处理 |
| --- | --- |
| `solved` | 正常回退到封顶边界 |
| `max-loss`（取 fixMax） | 若触顶，回退到封顶边界；封顶平台期内毛利不变，返还=0 |
| `min-profit`（取 fixMin） | `fixMin` 已触顶则标记 `capUnavoidable`，否则不动 |
| `flat` 且毛利≈0 | 取区间内返还为 0 的最低价；若最低价仍触顶则标记 `capUnavoidable` |
| `flat` 且毛利≠0 | 维持现状（不写入价格） |
| `std` / `no-data` | 维持现状 |

说明：`std` 分支的固定价不进入收入计算，本次不强行取价。

## 五、数据字段

### 5.1 `monthRows` 新增字段

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `capAdjusted` | Boolean | 是否因触顶回退到封顶边界 |
| `capUnavoidable` | Boolean | 最低固定价仍触顶，无法同时保本且无返还 |
| `capRollbackFailed` | Boolean | 回退后毛利偏差超过容差，已保留原价 |
| `rollbackFrom` | Number \| null | 回退前的保本价，仅 `capAdjusted` 时有值 |

### 5.2 `lastBreakEven` 汇总新增

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `capAdjusted` | Number | 回退到封顶边界的「客户-月」数量 |
| `capUnavoidable` | Number | 无法避免返还的「客户-月」数量 |
| `capRollbackFailed` | Number | 回退后毛利偏差超容差的「客户-月」数量 |

## 六、改动清单

### 6.1 计算引擎 `src/utils/signingGuidanceEngine.js`

新增纯函数：

```js
// 在 [low, high] 内找最大的、refundAt(price) <= tol 的价格
// 若 refundAt(low) > tol，返回 null；否则返回边界价
export function findCapFreePrice(refundAt, low, high, tol) {}
```

- 使用二分，假设 `refundAt` 单调不减；
- 不依赖 Pinia、不依赖 UI，便于单测。

### 6.2 状态 `src/store/signingGuidance.js` → `solveBreakEven(groupId)`

1. 保留现有毛利二分与 `marginAt`。
2. 在每月确定 `price` 后，若 `capEnabled !== false` 且 `price !== null`，执行第三节的回退逻辑。
3. 将回退后的价格写入 `prices[month - 1]` 与 `monthRows`。
4. 更新 `iterations`：追加一条回退后的最终试算记录（可带 `rollback: true`）。
5. 汇总 `capAdjusted`、`capUnavoidable`、`capRollbackFailed` 到 `lastBreakEven`。

### 6.3 界面 `src/pages/SigningGuidancePage/components/ConfigGroupCard.vue`

1. 底价表格单元格：
   - `capAdjusted`：加标记样式；悬停提示追加「已回退至封顶边界，返还=0」；
   - `capUnavoidable`：标红；提示「最低固定价仍触顶，无法同时保本且无返还」。
2. 求解摘要 `be-meta` 追加：
   `，其中 N 个月回退至封顶边界，M 个月无法避免返还`；若存在回退失败，再追加 `，K 个月回退后毛利超差已保留原价`；数量为 0 时省略。
3. 求解过程弹窗：
   - 当 `capAdjusted` 时，显示「原保本价 X → 封顶边界 Y」；
   - 当 `capRollbackFailed` 时，显示「回退后毛利变化超过 1 元，已保留原价」；
   - 最终返还单价已有展示，保持 0.00。
4. 不改动结果区其他统计与其它固定价方式。

## 七、测试与验收

### 7.1 单元测试

新增 `tests/capFreePrice.test.js`，覆盖 `findCapFreePrice`：

1. 全区间无返还：返回 `high`。
2. 最低价已触顶：返回 `null`。
3. 部分区间触顶：返回边界价，且该价返还 ≤ 容差、再高 0.01 即超容差。
4. 返还恒为 0：返回 `high`。
5. 返还恒为正：返回 `null`。

运行：`node --test tests/capFreePrice.test.js`。

### 7.2 构建与手测

1. `npm run build` 通过。
2. 本地签约指导页手测：
   - 未触顶月份：求解价格与返还结果与改造前一致；
   - 触顶月份：求解价格回退到封顶边界，弹窗显示返还单价 0.00，毛利仍在 ±1 元内；
   - 最低价即触顶的月份：结果标红，摘要计数正确；
   - 关闭封顶的配置组：行为与改造前完全一致。

### 7.3 验收矩阵

| 场景 | 期望 |
| --- | --- |
| 未触顶且可保本 | 价格不变，返还 0 |
| 触顶且可保本 | 回退到封顶边界，毛利≈0，返还 0 |
| 触顶且最高价仍亏损 | 回退到封顶边界，毛利取最大值，返还 0 |
| 最低价已触顶 | 保留原价，标记无法避免返还 |
| 关闭封顶 | 不执行回退，行为不变 |
| 标准平价客户 | 不取价，行为不变 |

## 八、不在本次范围

- 不修改封顶上限公式、政策口径与手动上限配置。
- 不修改「逐月固定价」「批量价·日前标幺」两种固定价方式。
- 不修改数据库结构。
- 不修改成本测算、峰谷调节与结果区汇总口径。
- 不新增后端接口。

## 九、风险与注意点

1. **封顶平台期并非绝对水平**：若自动择优在边界附近发生标准平价/竞价切换，回退后毛利可能变化；通过第 3.3 节第 5 步的毛利差异校验兜底。
2. **煤电联动与固定价截断**：固定价先加煤电联动再按 `fixMin~fixMax` 截断，价格与竞价价不是严格线性；回退统一用 `marginAt` 的实际返还值二分，不解析反推。
3. **价格取整**：边界价向下取整后需再次校验返还，避免 0.01 的显示误差导致返还显示为 0.01。
4. **`flat` 分支**：只有毛利≈0 的 `flat` 月份才取最低无返还价，避免改变原本「固定价不影响收入」的展示语义。
