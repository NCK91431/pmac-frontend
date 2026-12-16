# 签约指导次优（50%）曲线 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 自定义 24 点曲线模式下，为每个客户同时生成「最优」与「次优（50%）」两条曲线，并支持按力度切换参与测算。

**Architecture:** 纯函数 `searchHalfCurve` 在基准与最优曲线之间按 `t` 插值搜索最接近「基准 + 50% × 最优增量」的收入目标；store 的 `optimizeCurves` 生成并保存双曲线，`bestCurveOverride` 按 `group.config.bid.curveIntensity` 选择实际生效曲线，因此两个现有计算调用点无需改动；页面只增加力度切换与展示。

**Tech Stack:** Vue 3 + Pinia + Element Plus 2.13 + node:test。

**约束:** 不自动 git commit；不改后端；不改逐月 `std` 优化模式。

---

## 文件结构

- `src/utils/curveOptimizer.js`：新增纯函数 `searchHalfCurve`（插值 + 粗扫 + 细化）。
- `src/store/signingGuidance.js`：
  - 默认配置新增 `bid.curveIntensity`；
  - `bestCurveOverride` 按力度返回实际曲线；
  - `optimizeCurves` custom 分支生成双曲线并写入结果行；
  - 结果汇总新增 `totalHalf`。
- `src/pages/SigningGuidancePage/components/ConfigGroupCard.vue`：
  - 「最优 / 次优（50%）」力度切换；
  - 客户行展示基准 / 次优（达成比例）/ 最优；
  - 曲线图增加次优线并按力度高亮；
  - 旧数据缺次优曲线时提示重新测算。
- `tests/curveOptimizer.test.js`：新增 `searchHalfCurve` 单测。

---

### Task 1: 次优曲线搜索纯函数

**Files:**
- Modify: `src/utils/curveOptimizer.js`（文件末尾追加）
- Test: `tests/curveOptimizer.test.js`

- [ ] **Step 1: 写失败测试**

在 `tests/curveOptimizer.test.js` 顶部的 import 中加入 `searchHalfCurve`：

```js
import {
    normalizeTo24,
    fitToBase,
    buildBaseCurve,
    buildCustomCandidates,
    applyCurvePoint,
    searchHalfCurve,
} from "../src/utils/curveOptimizer.js";
```

在文件末尾追加测试：

```js
const makeBase = () => new Array(24).fill(1);
// 前 12 时点 1.1、后 12 时点 0.9，和仍为 24，且每个点都在基准 ±0.1 内
const makeBest = () => {
    const curve = new Array(24).fill(1);
    for (let h = 0; h < 12; h += 1) curve[h] = 1.1;
    for (let h = 12; h < 24; h += 1) curve[h] = 0.9;
    return curve;
};
const weightFirstHalf = new Array(24).fill(0).map((_, h) => (h < 12 ? 1 : 0));
const linearFee = (curve) =>
    curve.reduce((total, value, h) => total + value * weightFirstHalf[h], 0);

test("searchHalfCurve 单调评估下达成约 50% 增量", () => {
    const base = makeBase();
    const best = makeBest();
    const before = linearFee(base);
    const target = before + 0.5 * (linearFee(best) - before);
    const result = searchHalfCurve(base, best, before, linearFee);
    assert.ok(result);
    assert.ok(Math.abs(result.ratio - 0.5) <= 0.03);
    assert.ok(Math.abs(result.fee - target) <= 0.3);
});

test("searchHalfCurve 返回曲线满足和=24、基准±0.1、两位小数", () => {
    const base = makeBase();
    const best = makeBest();
    const result = searchHalfCurve(base, best, linearFee(base), linearFee);
    assert.ok(result);
    assert.equal(result.curve.length, 24);
    assert.ok(Math.abs(sum(result.curve) - 24) < 0.005);
    result.curve.forEach((v, h) => {
        assert.ok(v >= base[h] - 0.1001);
        assert.ok(v <= base[h] + 0.1001);
        assert.equal(v, round2(v));
    });
});

test("searchHalfCurve 最优无提升时返回基准曲线且比例为 0", () => {
    const base = makeBase();
    const before = linearFee(base);
    const result = searchHalfCurve(base, base, before, linearFee);
    assert.ok(result);
    assert.equal(result.ratio, 0);
    assert.equal(result.t, 0);
    assert.deepEqual(result.curve, base);
});

test("searchHalfCurve 非线性评估下仍收敛到 50% 目标", () => {
    const base = makeBase();
    const best = makeBest();
    const before = linearFee(base);
    const gain = linearFee(best) - before;
    const firstHalfSum = (curve) =>
        curve.slice(0, 12).reduce((total, value) => total + value, 0);
    // 收入随调整幅度平方增长：50% 目标对应 x = √0.5
    const squareFee = (curve) => {
        const x = Math.max(0, Math.min(1, (firstHalfSum(curve) - 12) / 1.2));
        return before + gain * x * x;
    };
    const result = searchHalfCurve(base, best, before, squareFee);
    assert.ok(result);
    assert.ok(Math.abs(result.ratio - 0.5) <= 0.05);
});

test("searchHalfCurve 距离相同时取更小的 t", () => {
    const base = makeBase();
    const best = makeBest();
    const before = linearFee(base);
    const fixed = before + 0.6;
    const result = searchHalfCurve(base, best, before, () => fixed);
    assert.ok(result);
    assert.equal(result.t, 0);
    assert.deepEqual(result.curve, base);
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `PATH=/Users/guansiyu/.nvm/versions/node/v20.19.0/bin:$PATH node --test tests/curveOptimizer.test.js`
Expected: FAIL，报 `searchHalfCurve is not a function`（或 import 报错）。

- [ ] **Step 3: 修正 fitToBase 尾差分摊**

把 `fitToBase` 末尾「四舍五入后尾差」循环改为轮转分摊（原来的 `findIndex` 会把全部尾差压到第一个时点，插值曲线会出现某个时点被拉到边界、其余时点保持高位）：

```js
    out = out.map(round2);
    let diff = round2(24 - curveSum(out));
    let guard = 0;
    let cursor = 0;
    // 四舍五入后的尾差在各时点间轮转分摊，避免把误差全部压到同一个时点
    while (Math.abs(diff) >= 0.005 && guard < 240) {
        const step = diff > 0 ? 0.01 : -0.01;
        let moved = false;
        for (let k = 0; k < out.length; k += 1) {
            const h = (cursor + k) % out.length;
            const canMove =
                diff > 0 ? out[h] < hi[h] - 0.004 : out[h] > lo[h] + 0.004;
            if (!canMove) continue;
            out[h] = round2(out[h] + step);
            diff = round2(24 - curveSum(out));
            cursor = (h + 1) % out.length;
            moved = true;
            break;
        }
        if (!moved) break;
        guard += 1;
    }
    return out;
```

- [ ] **Step 4: 实现纯函数**

在 `src/utils/curveOptimizer.js` 末尾追加：

```js
/**
 * 次优（50%）曲线：在基准与最优曲线之间按 t 插值，搜索收入最接近
 * before + 50% × (best - before) 的可行曲线。
 * - 每条候选都经过 fitToBase（24 点之和 = 24、基准 ±limit、两位小数）；
 * - 粗扫 step（默认 0.05）后在最接近的 t 附近按 fineStep（默认 0.01）细化；
 * - 距离相同时取更小的 t（偏保守）；
 * - 最优相对基准提升不足 0.5 元时返回基准曲线，ratio = 0。
 * evaluate(curve) 返回该曲线的竞价收入（沿用 year.bidFee 口径）。
 */
export function searchHalfCurve(base, best, before, evaluate, options = {}) {
    if (!Array.isArray(base) || base.length !== 24) return null;
    if (!Array.isArray(best) || best.length !== 24) return null;
    if (typeof evaluate !== "function") return null;

    const beforeFee = Number(before) || 0;
    const limit = Number.isFinite(options.limit) ? options.limit : 0.1001;
    const coarseStep =
        Number(options.step) > 0 ? Number(options.step) : 0.05;
    const fineStep =
        Number(options.fineStep) > 0 ? Number(options.fineStep) : 0.01;
    const baseCurve = base.map((v) => Number(v) || 0);
    const bestCurve = best.map((v) => Number(v) || 0);

    const bestFee = Number(evaluate(bestCurve));
    if (!Number.isFinite(bestFee) || bestFee <= beforeFee + 0.5) {
        return { curve: [...baseCurve], fee: beforeFee, ratio: 0, t: 0 };
    }

    const target = beforeFee + 0.5 * (bestFee - beforeFee);
    const curveAt = (t) =>
        fitToBase(
            baseCurve.map((b, h) => b + t * (bestCurve[h] - b)),
            baseCurve,
            limit
        );

    let pick = null;
    const consider = (t) => {
        const curve = curveAt(t);
        if (!curve) return;
        const fee = Number(evaluate(curve));
        if (!Number.isFinite(fee)) return;
        const distance = Math.abs(fee - target);
        if (
            !pick ||
            distance < pick.distance - 1e-9 ||
            (Math.abs(distance - pick.distance) <= 1e-9 && t < pick.t)
        ) {
            pick = { curve, fee, t, distance };
        }
    };

    const coarseCount = Math.round(1 / coarseStep);
    for (let i = 0; i <= coarseCount; i += 1) {
        consider(i * coarseStep);
    }
    if (!pick) return null;

    const fineStart = Math.max(0, pick.t - coarseStep);
    const fineEnd = Math.min(1, pick.t + coarseStep);
    const fineCount = Math.round((fineEnd - fineStart) / fineStep);
    for (let i = 0; i <= fineCount; i += 1) {
        consider(fineStart + i * fineStep);
    }

    const gain = bestFee - beforeFee;
    const ratio = gain > 0 ? round2((pick.fee - beforeFee) / gain) : 0;
    return { curve: pick.curve, fee: pick.fee, ratio, t: pick.t };
}
```

- [ ] **Step 5: 运行测试确认通过**

Run: `PATH=/Users/guansiyu/.nvm/versions/node/v20.19.0/bin:$PATH node --test tests/curveOptimizer.test.js`
Expected: 全部通过（原有 4 个 + 新增 5 个；另删除已不存在 `buildBaseCurve` 的 2 个过期测试）。

---

### Task 2: store 默认力度与生效曲线选择

**Files:**
- Modify: `src/store/signingGuidance.js`

- [ ] **Step 1: 默认配置增加 curveIntensity**

在 `createDefaultGroupConfig` 的 `bid` 中、`curveSource` 之后加入：

```js
            // 曲线力度：best = 最优曲线；half = 次优（50%）曲线
            curveIntensity: bid.curveIntensity === "half" ? "half" : "best",
```

（`hydrateGroup` 已按默认值合并 `bid`，旧数据自动得到 `"best"`，无需额外迁移。）

- [ ] **Step 2: 按力度返回生效曲线**

把 `bestCurveOverride` 整体替换为：

```js
        // 客户级最优曲线覆盖：只有覆盖的曲线模式与配置组当前选择一致时才生效，
        // 避免切换「标准曲线 / 自定义曲线」后误用另一模式遗留的覆盖。
        // 力度为 half 时返回次优曲线；旧数据缺次优曲线时回退最优曲线，不阻断测算。
        bestCurveOverride(config, customerId) {
            if (config?.bid?.curveSource !== "best") return null;
            const override = config?.customerCurves?.[customerId];
            if (!override) return null;
            const mode = config?.bid?.curveMode === "custom" ? "custom" : "std";
            if (override.curveMode !== mode) return null;
            const bestCurve = Array.isArray(override.customCurveBest)
                ? override.customCurveBest
                : override.customCurve;
            const halfCurve = Array.isArray(override.customCurveHalf)
                ? override.customCurveHalf
                : bestCurve;
            const intensity =
                config?.bid?.curveIntensity === "half" ? "half" : "best";
            const active =
                mode === "custom" && intensity === "half" ? halfCurve : bestCurve;
            return active ? { ...override, customCurve: active } : override;
        },
```

---

### Task 3: optimizeCurves 生成双曲线

**Files:**
- Modify: `src/store/signingGuidance.js`

- [ ] **Step 1: 引入纯函数**

把顶部 import 改为：

```js
import {
    buildCustomCandidates,
    fitToBase,
    normalizeTo24,
    searchHalfCurve,
} from "@/utils/curveOptimizer";
```

- [ ] **Step 2: 固定标平客户的结果行补齐次优字段**

在 `optimizeCurves` 的 `planOf(customer) === "std"` 分支（约 L1114-1131）中，把 custom 的返回字段扩展为：

```js
                        ...(mode === "std"
                            ? { links: [...(bid.fixCurveRefs || new Array(12).fill("cur"))] }
                            : {
                                  customCurve: [...this.baseCurveForOptimize()],
                                  customCurveHalf: [...this.baseCurveForOptimize()],
                                  beforeCurve: [...this.baseCurveForOptimize()],
                                  halfFee: before,
                                  halfRatio: 0,
                              }),
```

- [ ] **Step 3: custom 分支生成次优曲线**

把 custom 分支中 `const improved = ...` 到 `results.push({...})` 的部分替换为：

```js
                    const improved = best > before + 0.5;
                    const half = improved
                        ? searchHalfCurve(
                              baseCurve,
                              bestCurve,
                              before,
                              (curve) =>
                                  this.evalCustomerYear(
                                      group,
                                      customer,
                                      marketMap,
                                      { curveMode: "custom", customCurve: curve }
                                  ).year.bidFee
                          )
                        : null;
                    const halfCurve = half ? half.curve : [...baseCurve];
                    const halfFee = half ? half.fee : before;
                    const halfRatio = half ? half.ratio : 0;
                    if (improved) {
                        customerCurves[customer.id] = {
                            ...(prev || {}),
                            curveMode: "custom",
                            // 兼容字段 customCurve 存最优；同时保留两条曲线
                            customCurve: bestCurve,
                            customCurveBest: bestCurve,
                            customCurveHalf: halfCurve,
                            beforeFee: before,
                            bestFee: best,
                            halfFee,
                            halfRatio,
                        };
                        improvedCount += 1;
                    }
                    results.push({
                        customerId: customer.id,
                        customerName: customer.name,
                        mode: "custom",
                        customCurve: bestCurve,
                        customCurveHalf: halfCurve,
                        beforeCurve: [...baseCurve],
                        hasData: true,
                        before,
                        after: best,
                        halfFee,
                        halfRatio,
                        optimized: true,
                        improved,
                        stdFee,
                        beatsStd: best >= stdFee - 0.005,
                    });
```

- [ ] **Step 4: 结果汇总增加次优合计**

在 `const totalAfter = ...` 之后加入：

```js
            const totalHalf = results.reduce(
                (s, r) => s + (r.optimized ? Number(r.halfFee) || 0 : 0),
                0
            );
```

并在 `data` 对象中、`totalAfter` 之后加入：

```js
                totalHalf,
```

---

### Task 4: 页面力度切换与展示

**Files:**
- Modify: `src/pages/SigningGuidancePage/components/ConfigGroupCard.vue`

- [ ] **Step 1: 力度切换控件**

在 `.best-actions` 内、「重新测算」按钮之后加入：

```html
                  <el-radio-group
                    v-if="group.config.bid.curveMode === 'custom'"
                    v-model="curveIntensity"
                    size="small"
                    :disabled="locked"
                  >
                    <el-radio-button value="best">最优</el-radio-button>
                    <el-radio-button value="half">次优（50%）</el-radio-button>
                  </el-radio-group>
```

在 `.best-actions` 之后加入旧数据提示：

```html
                <p v-if="halfMissingCount" class="fp-hint best-stale">
                  有 {{ halfMissingCount }} 家客户的旧数据未生成次优曲线，当前暂按最优曲线测算；请点击「重新测算」生成。
                </p>
```

- [ ] **Step 2: 汇总区展示次优合计**

在 `best-summary` 中「基准曲线（竞价）」单元格与「最优曲线（竞价）」单元格之间插入：

```html
                    <template v-if="optData.mode === 'custom' && optData.totalHalf != null">
                      <i class="bi bi-arrow-right bs-arrow" />
                      <div class="bs-cell">
                        <span class="bs-label">次优（50%）（竞价）</span>
                        <b class="bs-value">{{ wan(optData.totalHalf) }}</b>
                        <i>万元</i>
                      </div>
                    </template>
```

（保留原有的「最优曲线（竞价）」与「优化收益」单元格；只新增一个箭头 + 次优单元格。）

- [ ] **Step 3: 客户行展示三个收入并高亮生效项**

把 `.best-figures` 内原有的「前 → 后」展示替换为：

```html
                        <div class="best-figures">
                          <template v-if="optData.mode === 'custom'">
                            <span class="bf-item">
                              <em>基准</em>{{ wan(row.before) }}
                            </span>
                            <span
                              class="bf-item"
                              :class="{ active: curveIntensity === 'half' }"
                            >
                              <em>次优</em
                              >{{ row.halfFee != null ? wan(row.halfFee) : "—" }}
                              <small v-if="row.halfRatio != null"
                                >{{ Math.round(row.halfRatio * 100) }}%</small
                              >
                            </span>
                            <span
                              class="bf-item"
                              :class="{ active: curveIntensity === 'best' }"
                            >
                              <em>最优</em>{{ wan(row.after) }}
                            </span>
                          </template>
                          <template v-else>
                            <span class="bf-before">{{ wan(row.before) }}</span>
                            <i class="bi bi-arrow-right" />
                            <span class="bf-after">{{ wan(row.after) }}</span>
                          </template>
                          <span
                            class="bf-diff"
                            :class="{ up: row.after - row.before > 0.005 }"
                            >{{ signedWan(row.after - row.before) }}</span
                          >
                          <span class="bf-unit">万元</span>
                          <el-button
                            v-if="optData.mode === 'std'"
                            class="best-copy-btn"
                            link
                            type="primary"
                            size="small"
                            title="复制该客户 12 个月关联曲线，粘贴到 Excel 自动横向展开"
                            @click="copyBestLinks(row)"
                            >复制</el-button
                          >
                        </div>
```

- [ ] **Step 4: 曲线图增加次优线**

图例改为：

```html
                        <div class="bc-legend">
                          <span><i class="lg-before" />优化前（基准）</span>
                          <span><i class="lg-half" />次优（50%）</span>
                          <span><i class="lg-after" />最优</span>
                        </div>
```

在最优曲线的 `polyline` 之前插入次优线，并给最优线加高亮 class：

```html
                            <polyline
                              v-if="row.customCurveHalf"
                              :points="
                                curvePointsText(
                                  row.customCurveHalf,
                                  rowCurveStats(row),
                                )
                              "
                              class="bc-line bc-line-half"
                              :class="
                                curveIntensity === 'half'
                                  ? 'bc-line-active'
                                  : 'bc-line-dim'
                              "
                              vector-effect="non-scaling-stroke"
                            />
                            <polyline
                              :points="
                                curvePointsText(
                                  row.customCurve,
                                  rowCurveStats(row),
                                )
                              "
                              class="bc-line"
                              :class="
                                curveIntensity === 'half'
                                  ? 'bc-line-dim'
                                  : 'bc-line-active'
                              "
                              vector-effect="non-scaling-stroke"
                            />
```

圆点与下方数值改为展示当前生效曲线：

```html
                            <circle
                              v-for="(pt, h) in curvePoints(
                                activeCurveOf(row),
                                rowCurveStats(row),
                              )"
                              :key="h"
                              :cx="pt.x"
                              :cy="pt.y"
                              r="2.2"
                              class="bc-dot"
                            >
```

```html
                          <div
                            v-for="(v, h) in activeCurveOf(row)"
                            :key="h"
                            class="bc-value"
                          >
                            <span class="bv-hour">{{ h }}时</span>
                            <b class="bv-num" :class="{ hot: v >= 1 }">{{
                              Number(v).toFixed(2)
                            }}</b>
                            <span
                              v-if="curveDelta(row, h, activeCurveOf(row))"
                              class="bv-delta"
                              :class="curveDelta(row, h, activeCurveOf(row)).dir"
                              >{{
                                curveDelta(row, h, activeCurveOf(row)).text
                              }}</span
                            >
                          </div>
```

- [ ] **Step 5: 脚本补充计算属性与工具函数**

在 `curveSource` computed 之后加入：

```js
// 曲线力度：在最优与次优（50%）之间切换；只影响测算取哪条曲线，不触发重新优化
const curveIntensity = computed({
  get: () =>
    props.group.config.bid?.curveIntensity === "half" ? "half" : "best",
  set: (value) => {
    props.group.config.bid.curveIntensity = value === "half" ? "half" : "best";
  },
});
// 旧数据缺少次优曲线时的提示数量
const halfMissingCount = computed(() => {
  if (
    props.group.config.bid?.curveMode !== "custom" ||
    props.group.config.bid?.curveSource !== "best"
  ) {
    return 0;
  }
  return Object.values(props.group.config.customerCurves || {}).filter(
    (item) => item?.curveMode === "custom" && !Array.isArray(item.customCurveHalf),
  ).length;
});
```

在 `rowCurveStats` 附近加入：

```js
// 当前力度下实际展示/生效的曲线（缺次优时回退最优）
const activeCurveOf = (row) => {
  if (
    curveIntensity.value === "half" &&
    Array.isArray(row?.customCurveHalf)
  ) {
    return row.customCurveHalf;
  }
  return row?.customCurve || [];
};
```

把 `rowCurveStats` 改为包含次优曲线：

```js
const rowCurveStats = (row) =>
  curveStats([
    ...(row?.beforeCurve || []),
    ...(row?.customCurve || []),
    ...(row?.customCurveHalf || []),
  ]);
```

把 `curveDelta` 改为接收生效曲线：

```js
const curveDelta = (row, hour, curve = row?.customCurve) => {
  const before = Number(row?.beforeCurve?.[hour]);
  const after = Number(curve?.[hour]);
  if (!Number.isFinite(before) || !Number.isFinite(after)) return null;
  const diff = Math.round((after - before) * 100) / 100;
  if (Math.abs(diff) < 0.005) return null;
  return {
    dir: diff > 0 ? "up" : "down",
    text: `${diff > 0 ? "↑" : "↓"}${Math.abs(diff).toFixed(2)}`,
  };
};
```

- [ ] **Step 6: 切换力度不再标记结果过期**

把现有的 `watch(() => props.group.config.bid, ..., { deep: true })` 替换为忽略 `curveIntensity` 的签名监听：

```js
// 竞价参数变化后标记结果过期；力度切换只换曲线，不算参数变化
const bidSignature = computed(() => {
  const { curveIntensity: _intensity, ...rest } = props.group.config.bid || {};
  return JSON.stringify(rest);
});
watch(bidSignature, () => {
  if (optData.value) bestStale.value = true;
});
```

- [ ] **Step 7: 补充样式**

在 `.bc-legend .lg-after` 附近加入：

```css
.bc-legend .lg-half {
  border-top-style: solid;
  border-top-color: #ea580c;
}
```

在 `.bc-line-before` 之后加入：

```css
.bc-line-half {
  stroke: #ea580c;
}
.bc-line-active {
  opacity: 1;
}
.bc-line-dim {
  opacity: 0.35;
}
```

在 `.best-figures` 相关样式后加入：

```css
.best-figures .bf-item {
  display: inline-flex;
  align-items: baseline;
  gap: 3px;
  padding: 1px 6px;
  border-radius: 6px;
  font-size: 12px;
  color: #475569;
  font-variant-numeric: tabular-nums;
}
.best-figures .bf-item em {
  font-style: normal;
  font-size: 10px;
  color: #94a3b8;
}
.best-figures .bf-item small {
  font-size: 10px;
  color: #0f766e;
}
.best-figures .bf-item.active {
  background: #ecfdf5;
  color: #0f172a;
  font-weight: 700;
}
```

- [ ] **Step 8: 更新图注文案**

把「每家各自最优」区域的说明改为：

```html
                  <p class="opt-tip best-hint">
                    按竞价口径比较：基准曲线 → 最优曲线；次优曲线目标为最优增量的一半。曲线只影响竞价套餐。标平更优的客户即使曲线有收益，实际仍按标平计费；收益为
                    0 表示在基准 ±0.1 约束内没有找到更优曲线。折线图灰色虚线为基准曲线，绿色实线为最优曲线，橙色实线为次优（50%）曲线，共用同一纵轴；水平虚线为均值
                    1.0。下方数值为当前力度生效曲线的 24 点原值。
                  </p>
```

---

### Task 5: 验证

- [ ] **Step 1: 单元测试**

Run: `PATH=/Users/guansiyu/.nvm/versions/node/v20.19.0/bin:$PATH node --test tests/curveOptimizer.test.js`
Expected: 全部通过。

- [ ] **Step 2: 前端构建**

Run: `PATH=/Users/guansiyu/.nvm/versions/node/v20.19.0/bin:$PATH npm run build`
Expected: 构建成功，无语法/模板编译错误。

- [ ] **Step 3: 手工检查（浏览器）**

1. 自定义曲线模式下重新测算，客户行出现「基准 / 次优 xx% / 最优」三个收入。
2. 切换「最优 / 次优（50%）」：曲线图高亮对应线，下方 24 点数值跟随切换，不出现「参数已变化」提示。
3. 刷新页面后 `curveIntensity` 与两条曲线仍在（localStorage）。
4. 锁定组只读，力度切换不可用。
5. 逐月「标准曲线」模式不显示力度切换。
