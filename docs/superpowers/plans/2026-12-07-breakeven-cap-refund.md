# 逐月签约底价叠加「封顶月度返还≈0」实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在「逐月签约底价（保本求解）」中，当保本价触顶时回退到封顶边界价，使当月毛利仍≈0 且封顶月度返还≈0。

**Architecture:** 保留现有毛利二分；新增纯函数 `findCapFreePrice`，在固定价区间内二分找「返还仍为 0 的最大价格」；在 store 的 `solveBreakEven` 中，对触顶月份把价格回退到该边界并校验毛利不变；前端增加回退标记与摘要。

**Tech Stack:** Vue 3 + Pinia + Element Plus；纯函数测试使用 Node 20 内置 `node:test`。

> **重要约束：** 用户明确要求不要执行 `git commit` / `git push`。本计划所有任务都不包含提交步骤，验证通过后直接交付工作区改动。

---

## 文件结构

| 文件 | 职责 |
| --- | --- |
| `src/utils/signingGuidanceEngine.js` | 新增纯函数 `findCapFreePrice`：在单调返还函数上求封顶边界 |
| `src/store/signingGuidance.js` | `solveBreakEven` 接入返还回退；新增容差常量；汇总回退计数 |
| `src/pages/SigningGuidancePage/components/ConfigGroupCard.vue` | 结果表标记、摘要文案、求解过程弹窗说明、样式 |
| `tests/capFreePrice.test.js` | `findCapFreePrice` 单元测试 |

---

### Task 1: 新增封顶边界纯函数与单元测试

**Files:**
- Modify: `src/utils/signingGuidanceEngine.js:231-248`（在 `calcCapZone` 之后追加）
- Test: `tests/capFreePrice.test.js`

- [ ] **Step 1: 写失败的测试**

创建 `tests/capFreePrice.test.js`：

```js
import test from "node:test";
import assert from "node:assert/strict";
import { findCapFreePrice } from "../src/utils/signingGuidanceEngine.js";

const TOL = 0.005;
// 合成返还函数：400 以下不触顶，400 以上线性增加
const refundAt = (price) => Math.max(price - 400, 0);

test("全区间无返还时返回上界", () => {
    assert.equal(findCapFreePrice(refundAt, 300, 390, TOL), 390);
});

test("最低价已触顶时返回 null", () => {
    assert.equal(findCapFreePrice(refundAt, 410, 500, TOL), null);
});

test("部分区间触顶时返回封顶边界", () => {
    const price = findCapFreePrice(refundAt, 300, 500, TOL);
    assert.ok(price !== null);
    assert.ok(price >= 399.99);
    assert.ok(refundAt(price) <= TOL);
    assert.ok(refundAt(price + 0.01) > TOL);
});

test("返还恒为 0 时返回上界", () => {
    assert.equal(findCapFreePrice(() => 0, 100, 200, TOL), 200);
});

test("返还恒为正时返回 null", () => {
    assert.equal(findCapFreePrice(() => 1, 100, 200, TOL), null);
});

test("上界小于下界时返回 null", () => {
    assert.equal(findCapFreePrice(refundAt, 500, 400, TOL), null);
});
```

- [ ] **Step 2: 运行测试确认失败**

Run:

```bash
export PATH="$HOME/.nvm/versions/node/v20.18.2/bin:$PATH" && node --test tests/capFreePrice.test.js
```

Expected: FAIL，报错类似 `The requested module ... does not provide an export named 'findCapFreePrice'`。

- [ ] **Step 3: 实现纯函数**

在 `src/utils/signingGuidanceEngine.js` 的 `calcCapZone` 函数（当前约 231-248 行）之后追加：

```js
// 封顶返还回退：在 [low, high] 内找最大的、refundAt(price) <= tol 的价格。
// refundAt 需单调不减；区间内最低价已触顶时返回 null。
export function findCapFreePrice(refundAt, low, high, tol = 0.005) {
    if (!Number.isFinite(low) || !Number.isFinite(high) || high < low) return null;
    if (refundAt(low) > tol) return null;
    if (refundAt(high) <= tol) return high;
    let lo = low;
    let hi = high;
    for (let i = 0; i < 60; i += 1) {
        const mid = (lo + hi) / 2;
        if (refundAt(mid) <= tol) lo = mid;
        else hi = mid;
        if (hi - lo <= 1e-6) break;
    }
    return lo;
}
```

- [ ] **Step 4: 运行测试确认通过**

Run:

```bash
export PATH="$HOME/.nvm/versions/node/v20.18.2/bin:$PATH" && node --test tests/capFreePrice.test.js
```

Expected: PASS，6 个测试全部通过。

---

### Task 2: store 接入返还回退

**Files:**
- Modify: `src/store/signingGuidance.js:14-25`（导入）
- Modify: `src/store/signingGuidance.js:119-126`（容差常量）
- Modify: `src/store/signingGuidance.js:1319-1321`（封顶开关）
- Modify: `src/store/signingGuidance.js:1406-1488`（月循环取价与回退）
- Modify: `src/store/signingGuidance.js:1509-1524`（汇总计数）

- [ ] **Step 1: 导入纯函数**

把 `src/store/signingGuidance.js` 顶部的 engine 导入改为：

```js
import {
    calcMonth,
    calcYear,
    calcClientYear,
    aggregateClientYears,
    calcCost,
    calcMargin,
    buildMonthlyMargin,
    resolveBcurve,
    yearSpotAvgFromMonthly,
    annualSettleFromMonthly,
    findCapFreePrice,
} from "@/utils/signingGuidanceEngine";
```

- [ ] **Step 2: 新增容差常量**

在 `mergeFixPrices` 函数（当前约 119-126 行）之后追加：

```js
// 逐月签约底价容差：毛利（元）、返还单价（元/MWh）
const BREAKEVEN_GROSS_TOL = 1;
const BREAKEVEN_REFUND_TOL = 0.005;
```

- [ ] **Step 3: 读取封顶开关**

在 `solveBreakEven` 中，`const results = [];`（当前约 1319 行）之前插入：

```js
            const capEnabled = group.config.bid?.capEnabled !== false;
```

- [ ] **Step 4: 替换月循环取价代码**

把 `src/store/signingGuidance.js` 中**每个月的取价与落库代码**整体替换。替换范围：从 `const atMin = marginAt(fixMin);` 开始，到该月 `prices[month - 1] = price;` 及其后的 `monthRows.push({ ... });` 结束（当前约 1406-1488 行；前面的步骤会插入少量行，行号会下移，以代码锚点为准）。替换为：

```js
                    const atMin = marginAt(fixMin);
                    const atMax = marginAt(fixMax);
                    const iterations = [];
                    let price = null;
                    let note = "";
                    if (plan === "std") {
                        note = "std";
                    } else if (Math.abs(atMax.gross - atMin.gross) <= BREAKEVEN_GROSS_TOL) {
                        // 固定价不改变收入（自动择优落在标准平价，或竞价已封顶）
                        note = "flat";
                    } else if (atMin.gross > 0) {
                        price = fixMin;
                        note = "min-profit";
                        iterations.push({ price: fixMin, ...atMin });
                    } else if (atMax.gross < 0) {
                        price = fixMax;
                        note = "max-loss";
                        iterations.push({ price: fixMax, ...atMax });
                    } else {
                        let lo = fixMin;
                        let hi = fixMax;
                        let guard = 0;
                        while (hi - lo > 0.01 && guard < 60) {
                            const mid = (lo + hi) / 2;
                            const current = marginAt(mid);
                            iterations.push({
                                price: mid,
                                fee: current.fee,
                                gross: current.gross,
                                cap: current.cap,
                                refundPer: current.refundPer,
                            });
                            if (Math.abs(current.gross) <= BREAKEVEN_GROSS_TOL) {
                                lo = mid;
                                hi = mid;
                                break;
                            }
                            if (current.gross > 0) hi = mid;
                            else lo = mid;
                            guard += 1;
                        }
                        price = Math.round(((lo + hi) / 2) * 100) / 100;
                        note = "solved";
                    }

                    // flat 且毛利≈0：取区间内最低价，便于后续统一做返还回退
                    if (
                        price === null &&
                        capEnabled &&
                        note === "flat" &&
                        Math.abs(atMin.gross) <= BREAKEVEN_GROSS_TOL
                    ) {
                        price = fixMin;
                    }

                    let capAdjusted = false;
                    let capUnavoidable = false;
                    let capRollbackFailed = false;
                    let rollbackFrom = null;

                    if (price === null) {
                        monthRows.push({
                            month,
                            price: null,
                            income: 0,
                            cost: monthCost,
                            gross: 0,
                            cap: atMin.cap,
                            refundPer: atMin.refundPer,
                            iterations,
                            note,
                            curveFactor,
                            capAdjusted,
                            capUnavoidable,
                            capRollbackFailed,
                            rollbackFrom,
                        });
                        continue;
                    }

                    // 触顶月份：回退到封顶边界价，使返还≈0 且毛利不变
                    if (capEnabled) {
                        const atPrice = marginAt(price);
                        if (atPrice.refundPer > BREAKEVEN_REFUND_TOL) {
                            const boundary = findCapFreePrice(
                                (probe) => marginAt(probe).refundPer,
                                fixMin,
                                price,
                                BREAKEVEN_REFUND_TOL
                            );
                            if (boundary === null) {
                                // 区间内最低价已触顶，无法避免返还
                                if (price !== fixMin) {
                                    const atFloor = marginAt(fixMin);
                                    if (
                                        Math.abs(atFloor.gross - atPrice.gross) <=
                                        BREAKEVEN_GROSS_TOL
                                    ) {
                                        rollbackFrom = price;
                                        price = fixMin;
                                    }
                                }
                                capUnavoidable = true;
                            } else {
                                // 向下取整到 0.01，并确保取整后返还仍为 0
                                let cents = Math.floor(boundary * 100);
                                const floorCents = Math.floor(fixMin * 100);
                                let guard = 0;
                                while (
                                    cents > floorCents &&
                                    marginAt(cents / 100).refundPer >
                                        BREAKEVEN_REFUND_TOL &&
                                    guard < 500
                                ) {
                                    cents -= 1;
                                    guard += 1;
                                }
                                const boundaryPrice = cents / 100;
                                const atBoundary = marginAt(boundaryPrice);
                                if (
                                    Math.abs(atBoundary.gross - atPrice.gross) <=
                                    BREAKEVEN_GROSS_TOL
                                ) {
                                    rollbackFrom = price;
                                    price = boundaryPrice;
                                    capAdjusted = true;
                                } else {
                                    capRollbackFailed = true;
                                }
                            }
                        }
                    }

                    const final = marginAt(price);
                    iterations.push({
                        price,
                        fee: final.fee,
                        gross: final.gross,
                        cap: final.cap,
                        refundPer: final.refundPer,
                        final: true,
                        rollback: rollbackFrom !== null,
                    });
                    prices[month - 1] = price;
                    monthRows.push({
                        month,
                        price,
                        income: final.fee,
                        cost: monthCost,
                        gross: final.gross,
                        cap: final.cap,
                        refundPer: final.refundPer,
                        iterations,
                        note,
                        curveFactor,
                        capAdjusted,
                        capUnavoidable,
                        capRollbackFailed,
                        rollbackFrom,
                    });
```

- [ ] **Step 5: 汇总回退计数**

在 `solveBreakEven` 中，`group.config.customerFixPrices = customerFixPrices;`（当前约 1509 行）之前插入：

```js
            const capAdjusted = results.reduce(
                (sumValue, item) =>
                    sumValue + item.months.filter((row) => row.capAdjusted).length,
                0
            );
            const capUnavoidable = results.reduce(
                (sumValue, item) =>
                    sumValue + item.months.filter((row) => row.capUnavoidable).length,
                0
            );
            const capRollbackFailed = results.reduce(
                (sumValue, item) =>
                    sumValue + item.months.filter((row) => row.capRollbackFailed).length,
                0
            );
```

- [ ] **Step 6: 写入 lastBreakEven**

把 `this.lastBreakEven = { ... };`（当前约 1515-1523 行）改为：

```js
            this.lastBreakEven = {
                groupId,
                at: Date.now(),
                fixMin,
                fixMax,
                results,
                solved,
                unsolved: total - solved,
                capAdjusted,
                capUnavoidable,
                capRollbackFailed,
            };
```

---

### Task 3: 结果表标记、摘要与求解过程提示

**Files:**
- Modify: `src/pages/SigningGuidancePage/components/ConfigGroupCard.vue:1059-1066`（摘要）
- Modify: `src/pages/SigningGuidancePage/components/ConfigGroupCard.vue:1092-1102`（单元格）
- Modify: `src/pages/SigningGuidancePage/components/ConfigGroupCard.vue:1124-1190`（弹窗）
- Modify: `src/pages/SigningGuidancePage/components/ConfigGroupCard.vue:1473-1510`（computed 与提示函数）
- Modify: `src/pages/SigningGuidancePage/components/ConfigGroupCard.vue:3256-3271`（样式）

- [ ] **Step 1: 摘要追加回退文案**

把摘要 `<p v-if="beData" class="be-meta">` 中这一句：

```html
                  {{ beData.solved }} 个「客户-月」，未求解
                  {{ beData.unsolved }} 个；价格区间 {{ beData.fixMin }}~{{
```

改为：

```html
                  {{ beData.solved }} 个「客户-月」，未求解
                  {{ beData.unsolved }} 个{{ beCapText }}；价格区间 {{ beData.fixMin }}~{{
```

- [ ] **Step 2: 单元格增加回退标记类**

把单元格按钮的 `:class` 改为：

```html
                          <button
                            v-if="item.price !== null"
                            type="button"
                            class="be-cell"
                            :class="{
                              warn: item.note !== 'solved',
                              capped: item.capAdjusted,
                              danger: item.capUnavoidable,
                            }"
                            :title="beCellTip(item)"
                            @click="openBeCell(row, item)"
                          >
                            {{ item.price.toFixed(2) }}
                          </button>
```

- [ ] **Step 3: 弹窗增加回退说明**

在 `beCell.curveFactor` 的 `<p>`（当前约 1126-1131 行）之后插入：

```html
                  <p v-if="beCell.capAdjusted" class="be-dialog-note">
                    已回退至封顶边界：原保本价
                    {{ Number(beCell.rollbackFrom).toFixed(2) }} →
                    {{ Number(beCell.price).toFixed(2) }} 元/MWh，返还单价
                    {{ Number(beCell.refundPer || 0).toFixed(2) }} 元/MWh。
                  </p>
                  <p v-else-if="beCell.capUnavoidable" class="be-dialog-note">
                    最低固定价仍触顶，无法同时保本且无返还。
                  </p>
                  <p v-else-if="beCell.capRollbackFailed" class="be-dialog-note">
                    回退后毛利变化超过 1 元，已保留原保本价。
                  </p>
```

- [ ] **Step 4: 新增摘要 computed 并扩展悬停提示**

在 `beTitle` computed 之后（当前约 1486 行）插入：

```js
const beCapText = computed(() => {
  const data = beData.value;
  if (!data) return "";
  const parts = [];
  if (data.capAdjusted) parts.push(`${data.capAdjusted} 个月回退至封顶边界`);
  if (data.capUnavoidable) parts.push(`${data.capUnavoidable} 个月无法避免返还`);
  if (data.capRollbackFailed) {
    parts.push(`${data.capRollbackFailed} 个月回退后毛利超差已保留原价`);
  }
  return parts.length ? `，其中 ${parts.join("，")}` : "";
});
```

把 `beCellTip`（当前约 1505-1510 行）改为：

```js
const beCellTip = (item) => {
  if (!item) return "";
  const cap = item.cap == null ? "—" : `${Number(item.cap).toFixed(2)} 元/MWh`;
  const refund = `${Number(item.refundPer || 0).toFixed(2)} 元/MWh`;
  const parts = [`套餐上限：${cap}`, `返还单价：${refund}`];
  if (item.capAdjusted) parts.push("已回退至封顶边界，返还≈0");
  if (item.capUnavoidable) parts.push("最低固定价仍触顶，无法同时保本且无返还");
  if (item.capRollbackFailed) parts.push("回退后毛利超差，已保留原保本价");
  return parts.join("；");
};
```

- [ ] **Step 5: 增加回退样式**

在 `.be-cell.warn` 规则（当前约 3265-3268 行）之后插入：

```css
.be-cell.capped {
  box-shadow: inset 0 -2px 0 #0ea5e9;
}
.be-cell.danger {
  background: #fef2f2;
  color: #b91c1c;
}
```

---

### Task 4: 验证与验收

**Files:** 无新增；验证 Task 1-3 的改动。

- [ ] **Step 1: 运行纯函数单测**

Run:

```bash
export PATH="$HOME/.nvm/versions/node/v20.18.2/bin:$PATH" && node --test tests/capFreePrice.test.js
```

Expected: PASS，6 个测试通过。

- [ ] **Step 2: 运行现有前端测试**

Run:

```bash
export PATH="$HOME/.nvm/versions/node/v20.18.2/bin:$PATH" && node --test tests/capFreePrice.test.js tests/bidRatioRules.test.js
```

Expected: PASS，12 个测试全部通过。

> 注意：`tests/curveOptimizer.test.js` 目前存在与本改造无关的既有失败（`src/utils/curveOptimizer.js` 未导出 `buildBaseCurve`），不在本次范围内修复，也不将其结果作为本改造的验收依据。

- [ ] **Step 3: 构建前端**

Run:

```bash
export PATH="$HOME/.nvm/versions/node/v20.18.2/bin:$PATH" && npm run build
```

Expected: 构建成功，输出 `built in ...`，无报错。

- [ ] **Step 4: 本地手测**

1. 后端：在 `/Users/guansiyu/Desktop/backend-code` 运行 `PORT=3001 node app.js`。
2. 前端：在 `/Users/guansiyu/Desktop/frontend-code` 运行 `npm run dev`。
3. 打开签约指导页，选择「逐月签约底价（保本求解）」，点击「立即求解」。
4. 按验收矩阵检查：

| 场景 | 期望 |
| --- | --- |
| 未触顶且可保本 | 价格与改造前一致，返还单价 0.00 |
| 触顶且可保本 | 单元格带回退标记；价格等于封顶边界；毛利仍在 ±1 元内；返还 0.00 |
| 触顶且最高价仍亏损 | 回退到封顶边界，毛利取最大值，返还 0.00 |
| 最低价已触顶 | 单元格标红；摘要出现「无法避免返还」计数 |
| 关闭封顶的配置组 | 行为与改造前完全一致，无回退标记 |
| 标准平价客户 | 维持「—」，不写入价格 |

- [ ] **Step 5: 汇总验证结果**

记录以下结果，交给用户确认：

- 单测通过数量；
- 前端构建是否成功；
- 手测中各场景的实际表现（特别是触顶回退月份的固定价、毛利、返还单价）。

---

## 自检

- **Spec 覆盖：** 设计文档第三、四、五、六节分别对应 Task 2（回退算法、分支处理、数据字段）与 Task 3（UI）；第七节对应 Task 1 与 Task 4。
- **占位符：** 无 TBD/TODO；所有代码步骤均给出完整代码。
- **类型一致性：** `findCapFreePrice(refundAt, low, high, tol)` 在 Task 1 定义，Task 2 按此签名调用；`capAdjusted`、`capUnavoidable`、`capRollbackFailed`、`rollbackFrom` 在 store 与 UI 中命名一致。
- **用户约束：** 不包含 git commit / push 步骤。
