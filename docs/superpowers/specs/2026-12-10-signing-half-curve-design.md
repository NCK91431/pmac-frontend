# 签约指导「次优（50%）优化曲线」设计

- 日期：2026-12-10
- 范围：前端签约指导页，`curveMode = "custom"`（自定义 24 点曲线）
- 状态：设计已确认，待评审

## 1. 背景

当前「每家各自最优」在自定义曲线模式下，会在候选曲线中直接选择竞价收入（`bidFee`）最高的一条作为客户曲线。实际使用时，最优曲线的调整幅度可能过大，用户希望在保留最优曲线的同时，增加一条「次优曲线」，只拿到最优增量的一半，降低调曲线过猛的风险。

## 2. 目标与非目标

### 目标

- 自定义 24 点曲线模式下，每个客户同时生成最优曲线与次优曲线。
- 次优曲线收入 = 基准收入 + 50% ×（最优收入 − 基准收入）。
- 两条曲线都保留，页面可切换「最优 / 次优（50%）」，切换后用对应曲线参与测算。
- 展示次优的实际达成比例（可能不是精确 50%）。
- 兼容已有配置与历史数据。

### 非目标

- 不改造逐月「本月 / 上月」优化模式。
- 不做配置组级别的 50% 合计目标。
- 不新增后端接口或数据表，计算全部在前端完成。
- 不改变默认行为：默认力度仍为「最优」。

## 3. 计算口径

以客户为单位：

- `before`：基准曲线下的竞价收入（`bidFee`）。
- `best`：最优曲线下的收入。
- `target = before + 0.5 × (best − before)`。
- `halfRatio = (halfFee − before) / (best − before)`，用于展示实际达成比例。

约定：

- 「收入」沿用现有优化口径 `year.bidFee`，与当前最优曲线选择口径一致。
- 曲线只影响竞价套餐；固定标平客户仍跳过。
- 最优提升 ≤ 0.5 元时视为无可优化空间，次优曲线 = 基准曲线，`halfRatio = 0`。

## 4. 次优曲线生成算法

在基准曲线与最优曲线之间做线性插值，再按收入目标搜索：

```text
输入：base（基准曲线）、best（最优曲线）、before、evaluate(curve) -> bidFee

target = before + 0.5 * (best - before)
if best <= before + 0.5:
    return { curve: [...base], fee: before, ratio: 0 }

candidates = []
for t in 0.00, 0.05, ..., 1.00:
    curve = fitToBase(base + t * (best - base), base, 0.1001)
    if !curve: continue
    fee = evaluate(curve)
    candidates.push({ t, curve, fee })

将 fee 最接近 target 的 t 记为 t0
for t in t0-0.05 ... t0+0.05 step 0.01:
    重复上面的构造与评估

选择 |fee - target| 最小的一条；距离相同时取更小的 t（偏保守）
```

约束与实现要求：

- 每个候选曲线必须经过 `fitToBase`，保证 24 点之和 = 24，且每个时点在基准 ±0.1 内，保留 2 位小数。
- `t = 0` 即基准曲线，一定存在合法解，因此不会出现“找不到次优曲线”的情况。
- 每个客户最多约 21 次粗扫 + 11 次细化评估；客户较多时测算耗时上升，沿用现有 loading 提示。
- 新的搜索逻辑放在 `src/utils/curveOptimizer.js`，以纯函数实现，收入评估通过回调传入，便于单测。

建议接口：

```js
export function searchHalfCurve(base, best, before, evaluate, options = {})
// -> { curve, fee, ratio, t } 或 null（输入非法时）
```

## 5. 数据结构

### 配置组字段

`group.config.bid.curveIntensity`：

- `"best"`：使用最优曲线（默认，保持现有行为）；
- `"half"`：使用次优曲线。

### 客户级曲线覆盖

`group.config.customerCurves[customerId]` 在现有 `{ curveMode, customCurve }` 基础上扩展：

```js
{
  curveMode: "custom",
  customCurve: [...bestCurve],      // 兼容字段：默认存最优曲线
  customCurveBest: [...bestCurve],
  customCurveHalf: [...halfCurve],
  beforeFee: 0,
  bestFee: 0,
  halfFee: 0,
  halfRatio: 0.5
}
```

- 历史数据没有 `customCurveBest / customCurveHalf` 时：
  - `customCurveBest` 回退到 `customCurve`；
  - `customCurveHalf` 视为未生成，界面提示「重新测算后生成次优曲线」，切换次优时回退使用 `customCurve`，不阻断测算。

### 生效路径

`bestCurveOverride(config, customerId)` 统一负责选择实际生效的客户曲线：

```js
const intensity = config?.bid?.curveIntensity === "half" ? "half" : "best";
const curve = intensity === "half" ? override.customCurveHalf : override.customCurveBest;
return { ...override, customCurve: curve || override.customCurve };
```

该 getter 的现有两个调用点（`evalCustomerYear`、结果计算）都通过它取曲线，因此无需改动其他计算路径。

## 6. 界面变更

位置：签约指导页配置组卡片 →「每家各自最优」区域。

1. 力度切换
   - 仅在 `curveSource = "best"` 且 `curveMode = "custom"` 时显示；
   - 选项：`最优`、`次优（50%）`，绑定 `group.config.bid.curveIntensity`；
   - 锁定组只读。

2. 结果表
   - 每个客户展示：基准收入、次优收入（附实际达成比例）、最优收入；
   - 高亮当前生效的一条；
   - 未生成次优的旧数据显示「—」。

3. 曲线图
   - 三条线：基准（灰色虚线）、最优（实线）、次优（另一实线，带图例）；
   - 切换力度时高亮对应曲线；
   - 保留现有「基准 ±0.1」说明。

4. 交互
   - 切换力度只切换参与测算的曲线，不重新执行优化搜索；
   - 重新点击「重新测算」时才会重新生成最优与次优两条曲线。

## 7. 边界情况

| 场景 | 处理 |
| --- | --- |
| 最优提升 ≤ 0.5 元 | 次优 = 基准，达成比例 0，结果表标注「无可优化空间」 |
| 无合法插值曲线 | `fitToBase` 返回 null 的 t 跳过；至少 t=0 有效 |
| 旧数据无次优曲线 | 提示重新测算；切换次优时暂时回退最优曲线 |
| 客户为固定标平 | 与现有逻辑一致，跳过曲线优化 |
| 客户缺 24 点分时电量 | 与现有逻辑一致，跳过并提示 |
| 锁定组 | 只读展示，不允许切换力度写配置 |
| 组内客户多 | 测算时间增加，按钮保持 loading 状态 |

## 8. 影响文件

- `src/utils/curveOptimizer.js`：新增次优曲线搜索纯函数。
- `src/store/signingGuidance.js`：
  - 默认配置增加 `curveIntensity: "best"`；
  - `optimizeCurves` 的 custom 分支生成并保存两条曲线；
  - `bestCurveOverride` 按力度选择生效曲线；
  - 历史数据兼容。
- `src/pages/SigningGuidancePage/components/ConfigGroupCard.vue`：
  - 力度切换控件；
  - 结果表增加次优收入与达成比例；
  - 曲线图增加次优曲线。
- `tests/curveOptimizer.test.js`：新增搜索逻辑单测。

## 9. 测试与验收

### 单元测试

- 单调评估函数：次优收入落在 `before + 50% × (best − before)` 附近。
- 阶梯/封顶评估函数：返回最接近目标的可行曲线。
- 最优 = 基准（无提升）：次优等于基准，比例为 0。
- 插值曲线满足：24 点之和 = 24、每点在基准 ±0.1 内、两位小数。
- 距离相同时选择更小的 t。

### 手工验证

1. 自定义曲线模式下重新测算，每个客户同时生成最优、次优两条曲线。
2. 结果表显示基准 / 次优（达成比例）/ 最优三个收入。
3. 切换「最优 / 次优（50%）」后，测算结果随之变化，无需重新测算。
4. 刷新页面后两条曲线与当前力度仍保留。
5. 锁定组只读；逐月「本月 / 上月」模式不受影响。

### 验收标准

- 次优曲线达成比例与 50% 的偏差仅由离散插值产生，并明确展示。
- 两条曲线均满足现有曲线约束。
- 切换力度不会触发重新优化。
- 历史配置可正常加载，不报错。
