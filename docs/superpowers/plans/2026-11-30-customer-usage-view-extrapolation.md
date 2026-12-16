# 客户用电数据表年份/月份视图与外推展示 · 实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**目标：** 客户用电数据表支持年份下拉 + 12 个月按钮；签约基准年 11/12 月负荷在只读接口中外推并标注来源；外推年份由参数配置统一控制。

**架构：** 后端 `retailUsageView` 只读服务复用 `signingUsageFill` 的「最近 3 个同类型真实日」逻辑生成 11/12 月外推，不写库；客户表格接口与签约指导 `buildOverview` 共用同一结果；前端 `UsageTable` 一次加载一年数据、按月切换、去掉分页。

**技术栈：** Vue 3 + Element Plus；Node/Express + MySQL。

**设计文档：** `docs/superpowers/specs/2026-11-30-customer-usage-view-extrapolation-design.md`

---

## 任务 1：扩展补全函数，支持整月外推

**文件：**
- 修改：`backend-code/services/signingUsageFill.js`

- [ ] **Step 1：增加参数说明**

在 `fillCustomerTimeline` 的 JSDoc 中补充：

```js
 *        - extendMonths：需要整月补全的月份数组，默认 []，如 [11, 12]
 *        - growthDays：计算 12 月增长系数的上一年 11/12 月真实日，默认 null
```

- [ ] **Step 2：读取新参数**

在 `const applyDecemberGrowth = ...` 下方增加：

```js
    const extendMonths = Array.isArray(options.extendMonths)
        ? options.extendMonths.map(Number).filter((m) => m >= 1 && m <= 12)
        : [];
    const growthDays = Array.isArray(options.growthDays) ? options.growthDays : null;
```

- [ ] **Step 3：增长系数优先使用 growthDays**

把：

```js
        : computeDecemberGrowth(originalDays, { targetYear, growthYear });
```

改为：

```js
        : computeDecemberGrowth(growthDays && growthDays.length ? growthDays : originalDays, {
              targetYear,
              growthYear,
          });
```

- [ ] **Step 4：把 extendMonths 的日期加入补全目标**

在「已有月份内缺失的日历日」循环之后、`const filledDates = []` 之前增加：

```js
    for (const monthNumber of extendMonths) {
        const total = daysInMonth(targetYear, monthNumber);
        for (let day = 1; day <= total; day += 1) {
            const date = `${targetYear}-${pad2(monthNumber)}-${pad2(day)}`;
            if (!dayMap.has(date)) targets.add(date);
        }
    }
```

说明：只加入 `inputDays` 中不存在的日期；已有真实日不会被覆盖。

- [ ] **Step 5：语法检查**

运行：

```bash
cd backend-code && node --check services/signingUsageFill.js
```

期望：无输出、退出码 0。

- [ ] **Step 6：行为自测**

运行：

```bash
cd backend-code && node -e "
const { fillCustomerTimeline } = require('./services/signingUsageFill');
const days = [];
for (let m = 1; m <= 10; m += 1) {
  const total = new Date(2026, m, 0).getDate();
  for (let d = 1; d <= total; d += 1) {
    days.push({ date: '2026-' + String(m).padStart(2,'0') + '-' + String(d).padStart(2,'0'), values: Array(24).fill(10) });
  }
}
const out = fillCustomerTimeline(days, { targetYear: 2026, extendMonths: [11, 12] });
const nov = out.filledDates.filter((d) => d.startsWith('2026-11'));
const dec = out.filledDates.filter((d) => d.startsWith('2026-12'));
console.log('filled', out.filledDates.length, 'nov', nov.length, 'dec', dec.length);
console.log('sources', out.days.find((d) => d.date === '2026-11-01').fillSources);
"
```

期望：`filled 61 nov 30 dec 31`，来源日期均为 2026-10 的日期。

---

## 任务 2：新建只读视图服务 `retailUsageView`

**文件：**
- 新建：`backend-code/services/retailUsageView.js`

- [ ] **Step 1：创建文件**

```js
/* 客户用电只读视图：真实日 + 签约基准年 11/12 月外推，不写库 */
const db = require("../config/db");
const { fillCustomerTimeline } = require("./signingUsageFill");

const HOURS = 24;

function round(value, digits = 2) {
    const p = 10 ** digits;
    return Math.round((Number(value) || 0) * p) / p;
}

function toDateText(value) {
    if (!value) return "";
    if (typeof value === "string") return value.slice(0, 10);
    return new Date(value).toISOString().slice(0, 10);
}

function daysInMonth(year, month) {
    return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

async function getUsageYears(customerId) {
    const [rows] = await db.query(
        `SELECT DISTINCT YEAR(usage_date) AS year
         FROM retail_customer_usage_hourly
         WHERE customer_id = ?
         ORDER BY year`,
        [customerId]
    );
    return rows.map((row) => Number(row.year)).filter((year) => year > 0);
}

async function loadRows(customerId, startDate, endDate) {
    const [rows] = await db.query(
        `SELECT usage_date, hour_index, usage_mwh, data_source, created_at
         FROM retail_customer_usage_hourly
         WHERE customer_id = ? AND usage_date BETWEEN ? AND ?
         ORDER BY usage_date, hour_index`,
        [customerId, startDate, endDate]
    );
    const map = new Map();
    for (const row of rows) {
        const date = toDateText(row.usage_date);
        if (!date) continue;
        const current = map.get(date) || {
            date,
            values: new Array(HOURS).fill(null),
            dataSource: row.data_source || null,
            createdAt: row.created_at || null,
        };
        const hour = Number(row.hour_index);
        if (hour >= 0 && hour < HOURS) current.values[hour] = Number(row.usage_mwh);
        map.set(date, current);
    }
    return [...map.values()];
}

async function loadYearDays(customerId, year) {
    return loadRows(customerId, `${year}-01-01`, `${year}-12-31`);
}

async function loadGrowthDays(customerId, year) {
    const growthYear = Number(year) - 1;
    return loadRows(customerId, `${growthYear}-11-01`, `${growthYear}-12-31`);
}

async function loadDaysBatch(customerIds, startDate, endDate) {
    const ids = (customerIds || []).map(Number).filter((id) => id > 0);
    const map = new Map();
    if (!ids.length) return map;
    const placeholders = ids.map(() => "?").join(",");
    const [rows] = await db.query(
        `SELECT customer_id, usage_date, hour_index, usage_mwh
         FROM retail_customer_usage_hourly
         WHERE customer_id IN (${placeholders}) AND usage_date BETWEEN ? AND ?
         ORDER BY customer_id, usage_date, hour_index`,
        [...ids, startDate, endDate]
    );
    for (const row of rows) {
        const customerId = Number(row.customer_id);
        const date = toDateText(row.usage_date);
        const list = map.get(customerId) || [];
        let day = list[list.length - 1];
        if (!day || day.date !== date) {
            day = { date, values: new Array(HOURS).fill(null) };
            list.push(day);
        }
        const hour = Number(row.hour_index);
        if (hour >= 0 && hour < HOURS) day.values[hour] = Number(row.usage_mwh);
        map.set(customerId, list);
    }
    return map;
}

async function loadYearDaysBatch(customerIds, year) {
    return loadDaysBatch(customerIds, `${year}-01-01`, `${year}-12-31`);
}

async function loadGrowthDaysBatch(customerIds, year) {
    const growthYear = Number(year) - 1;
    return loadDaysBatch(customerIds, `${growthYear}-11-01`, `${growthYear}-12-31`);
}
```

- [ ] **Step 2：实现 `buildYearView`**

```js
async function buildYearView(customerId, year, targetYear) {
    const years = await getUsageYears(customerId);
    const selectedYear = Number(year) || years[years.length - 1] || 0;
    if (!selectedYear) {
        return {
            years,
            year: 0,
            default_month: 0,
            months: [],
            summary: { uploaded_days: 0, uploaded_mwh: 0, extrapolated_days: 0, extrapolated_mwh: 0 },
            warning: null,
            items: [],
        };
    }

    const realDays = await loadYearDays(customerId, selectedYear);
    const realDateSet = new Set(realDays.map((day) => day.date));
    const extendMonths = Number(selectedYear) === Number(targetYear) ? [11, 12] : [];
    const growthDays = extendMonths.length ? await loadGrowthDays(customerId, selectedYear) : [];
    const filled = extendMonths.length
        ? fillCustomerTimeline(realDays, {
              targetYear: Number(targetYear),
              extendMonths,
              growthDays,
          })
        : {
              days: realDays.map((day) => ({ ...day, filled: false, fillSources: [] })),
              filledDates: [],
              skippedDates: [],
          };
    const filledDateSet = new Set(filled.filledDates);
    const realMeta = new Map(realDays.map((day) => [day.date, day]));

    const items = [];
    const monthStats = new Map();
    let uploadedDays = 0;
    let uploadedMwh = 0;
    let extrapolatedDays = 0;
    let extrapolatedMwh = 0;

    for (const day of filled.days) {
        if (!day.date.startsWith(`${selectedYear}-`)) continue;
        const month = Number(day.date.slice(5, 7));
        // 1—10 月只展示真实日，不展示补全日；11/12 月才展示外推行。
        if (month < 11 && !realDateSet.has(day.date)) continue;
        if (!monthStats.has(month)) {
            monthStats.set(month, { real: 0, extrapolated: 0, mwh: 0 });
        }
        const stat = monthStats.get(month);
        const isExtrapolated = filledDateSet.has(day.date);
        const meta = realMeta.get(day.date) || {};
        const values = day.values || [];
        const completeHours = values.filter((value) => value !== null).length;
        const total = round(values.reduce((sum, value) => sum + (Number(value) || 0), 0), 2);
        if (isExtrapolated) {
            extrapolatedDays += 1;
            extrapolatedMwh += total;
            stat.extrapolated += 1;
        } else {
            uploadedDays += 1;
            uploadedMwh += total;
            stat.real += 1;
        }
        stat.mwh += total;
        items.push({
            usage_date: day.date,
            hours: values.map((value) => (value === null ? null : round(value, 4))),
            hour_complete: completeHours,
            day_total_mwh: total,
            data_source: isExtrapolated ? null : meta.dataSource || null,
            created_at: isExtrapolated ? null : meta.createdAt || null,
            is_extrapolated: isExtrapolated,
            source_dates: isExtrapolated ? day.fillSources || [] : [],
        });
    }

    const months = [];
    let defaultMonth = 0;
    for (let month = 1; month <= 12; month += 1) {
        const expected = daysInMonth(selectedYear, month);
        const stat = monthStats.get(month) || { real: 0, extrapolated: 0 };
        const available = stat.real + stat.extrapolated > 0;
        if (stat.real > 0) defaultMonth = month;
        months.push({
            month,
            expected_days: expected,
            real_days: stat.real,
            extrapolated_days: stat.extrapolated,
            available,
            extrapolated: stat.extrapolated > 0,
        });
    }
    if (!defaultMonth) {
        const first = months.find((item) => item.available);
        defaultMonth = first ? first.month : 0;
    }

    const skipped = filled.skippedDates.filter((date) => date.startsWith(`${selectedYear}-11`) || date.startsWith(`${selectedYear}-12`));
    return {
        years,
        year: selectedYear,
        default_month: defaultMonth,
        months,
        summary: {
            uploaded_days: uploadedDays,
            uploaded_mwh: round(uploadedMwh, 2),
            extrapolated_days: extrapolatedDays,
            extrapolated_mwh: round(extrapolatedMwh, 2),
        },
        warning: skipped.length ? `有 ${skipped.length} 天缺少同类型真实日，未能外推` : null,
        items: items.sort((a, b) => a.usage_date.localeCompare(b.usage_date)),
    };
}
```

- [ ] **Step 3：实现 `buildExtrapolatedMonths`**

```js
function buildExtrapolatedMonths(days, growthDays, targetYear) {
    const filled = fillCustomerTimeline(days || [], {
        targetYear: Number(targetYear),
        extendMonths: [11, 12],
        growthDays: growthDays || [],
    });
    const filledSet = new Set(filled.filledDates);
    const result = new Map();
    for (const month of [11, 12]) {
        const key = `${targetYear}-${String(month).padStart(2, "0")}`;
        const list = filled.days.filter((day) => day.date.startsWith(key));
        if (!list.length) continue;
        const hours = new Array(HOURS).fill(0);
        let q = 0;
        for (const day of list) {
            q += (day.values || []).reduce((sum, value) => sum + (Number(value) || 0), 0);
            for (let h = 0; h < HOURS; h += 1) hours[h] += Number(day.values?.[h] || 0);
        }
        result.set(month, {
            q_mwh: round(q, 3),
            hours: hours.map((value) => round(value, 4)),
            days: list.length,
            hour_rows: list.length * HOURS,
            complete: list.length === daysInMonth(targetYear, month),
            extrapolated: list.some((day) => filledSet.has(day.date)),
            extrapolated_days: list.filter((day) => filledSet.has(day.date)).length,
        });
    }
    return result;
}
```

- [ ] **Step 4：导出**

```js
module.exports = {
    getUsageYears,
    loadYearDays,
    loadGrowthDays,
    loadYearDaysBatch,
    loadGrowthDaysBatch,
    buildYearView,
    buildExtrapolatedMonths,
};
```

- [ ] **Step 5：语法检查**

```bash
cd backend-code && node --check services/retailUsageView.js
```

期望：退出码 0。

---

## 任务 3：新增客户用电视图接口

**文件：**
- 修改：`backend-code/controllers/retailCustomerUsage.js`
- 修改：`backend-code/routes/retailCustomer.js`

- [ ] **Step 1：控制器增加 `getUsageView`**

在 `controllers/retailCustomerUsage.js` 顶部增加：

```js
const RetailUsageView = require("../services/retailUsageView");
const SigningGuidanceConfig = require("../models/SigningGuidanceConfig");
```

在 `class` 内增加：

```js
    static async getUsageView(req, res, next) {
        try {
            const customerId = Number(req.params.id);
            if (!Number.isInteger(customerId) || customerId <= 0) {
                return res.status(400).json({ success: false, message: "客户 ID 不合法" });
            }
            const year = req.query.year ? Number(req.query.year) : 0;
            if (req.query.year && (!Number.isInteger(year) || year < 2000 || year > 2100)) {
                return res.status(400).json({ success: false, message: "年份不合法" });
            }
            const params = await SigningGuidanceConfig.getSigningParams();
            const targetYear = Number(params?.data?.baseYear) || 2026;
            const data = await RetailUsageView.buildYearView(customerId, year, targetYear);
            return res.json({ success: true, data });
        } catch (error) {
            return next(error);
        }
    }
```

- [ ] **Step 2：注册路由**

在 `routes/retailCustomer.js` 的 `router.get("/:id/usage", ...)` 之前增加：

```js
router.get("/:id/usage/view", UsageController.getUsageView);
```

- [ ] **Step 3：语法检查**

```bash
cd backend-code && node --check controllers/retailCustomerUsage.js && node --check routes/retailCustomer.js
```

期望：退出码 0。

---

## 任务 4：签约指导客户数据复用同一外推

**文件：**
- 修改：`backend-code/services/marketDataService.js`
- 修改：`frontend-code/src/store/signingGuidance.js`

- [ ] **Step 1：`usageByMonth` 增加外推合并**

在文件顶部增加：

```js
const SigningGuidanceConfig = require("../models/SigningGuidanceConfig");
const RetailUsageView = require("./retailUsageView");
```

在 `usageByMonth(year)` 内，`customers.map(...)` 之后、`return customers.map(...)` 之前，先构建客户月份结果，然后执行：

```js
    const params = await SigningGuidanceConfig.getSigningParams();
    const targetYear = Number(params?.data?.baseYear) || 2026;
    if (Number(year) === targetYear) {
        const needIds = result
            .filter((customer) => {
                const nov = customer.months.find((m) => m.month === 11);
                const dec = customer.months.find((m) => m.month === 12);
                return (nov?.days || 0) < 30 || (dec?.days || 0) < 31;
            })
            .map((customer) => customer.id);
        if (needIds.length) {
            const [yearDaysMap, growthDaysMap] = await Promise.all([
                RetailUsageView.loadYearDaysBatch(needIds, year),
                RetailUsageView.loadGrowthDaysBatch(needIds, year),
            ]);
            for (const customer of result) {
                if (!needIds.includes(customer.id)) continue;
                const extrapolated = RetailUsageView.buildExtrapolatedMonths(
                    yearDaysMap.get(customer.id) || [],
                    growthDaysMap.get(customer.id) || [],
                    targetYear
                );
                for (const month of [11, 12]) {
                    const hit = extrapolated.get(month);
                    if (!hit) continue;
                    const old = customer.months.find((m) => m.month === month);
                    if (!old) continue;
                    Object.assign(old, {
                        q_mwh: hit.q_mwh,
                        hours: hit.hours,
                        days: hit.days,
                        hour_rows: hit.hour_rows,
                        complete: hit.complete,
                        extrapolated: hit.extrapolated,
                    });
                }
                customer.annual_q = Number(
                    customer.months.reduce((sum, m) => sum + (Number(m.q_mwh) || 0), 0).toFixed(3)
                );
            }
        }
    }
```

注意：把原来的 `return customers.map(...)` 改为先赋值给 `const result = customers.map(...)`，再执行上述逻辑，最后 `return result;`。

- [ ] **Step 2：前端 store 保留标记**

在 `src/store/signingGuidance.js` 的 `resolveCustomerMonths` 中，把月份映射改为：

```js
.map((m) => ({ ...m, extrapolated: Boolean(m.extrapolated) }))
```

仅当 11/12 月仍无数据时，保留现有 `extrapolateMonth` 兜底。

- [ ] **Step 3：语法检查**

```bash
cd backend-code && node --check services/marketDataService.js
cd frontend-code && PATH=/Users/guansiyu/.nvm/versions/node/v20.19.0/bin:$PATH npx vite build
```

期望：后端无错误；前端构建成功。

---

## 任务 5：价格外推年份统一读取配置

**文件：**
- 修改：`backend-code/services/monthlyPriceSource.js`
- 修改：`backend-code/services/signingSpotSource.js`
- 修改：`backend-code/services/signingPeakValleySummary.js`
- 修改：`backend-code/routes/signingGuidance.js`
- 修改：`backend-code/services/signingDataImport.js`

- [ ] **Step 1：月度电价只对外推年外推**

`monthlyPriceSource.js`：

- `buildMonthlyPriceView(actualMonths, targetYear)`。
- 年份循环前增加：

```js
    const target = Number(targetYear);
    const onlyTarget = Number.isFinite(target) && target > 0;
```

- 年份循环改为：

```js
    for (const year of years) {
        if (onlyTarget && year !== target) continue;
```

- `getMonthlyPriceRange(startText, endText, targetYear)`，内部调用 `buildMonthlyPriceView(actual, targetYear)`。

- [ ] **Step 2：日前电价读取配置年份**

`signingSpotSource.js` 顶部增加：

```js
const SigningGuidanceConfig = require("../models/SigningGuidanceConfig");
```

在 `getSpotRange` 中 `const years = ...` 之后增加：

```js
    const params = await SigningGuidanceConfig.getSigningParams();
    const targetYear = Number(params?.data?.baseYear) || 2026;
```

把：

```js
            .filter((year) => year === 2026)
```

改为：

```js
            .filter((year) => year === targetYear)
```

- [ ] **Step 3：峰谷汇总传入配置年份**

`signingPeakValleySummary.js` 的 `getPeakValleyMonthly(year)`：

先取参数：

```js
    const paramsHit = await SigningGuidanceConfig.getSigningParams();
    const baseYear = Number(paramsHit.value?.data?.baseYear) || year;
```

再把 `Promise.all` 中的：

```js
            getMonthlyPriceRange(`${year}-01`, `${year}-12`),
```

改为：

```js
            getMonthlyPriceRange(`${year}-01`, `${year}-12`, baseYear),
```

并从 `Promise.all` 中移除 `SigningGuidanceConfig.getSigningParams()`，改用已取得的 `paramsHit`。

- [ ] **Step 4：路由默认结束月**

`routes/signingGuidance.js` 中读取配置后，把 `end_month` 默认值从固定 `2026-12` 改为 `${baseYear}-12`。

- [ ] **Step 5：导入默认基准年**

`signingDataImport.js` 的 `normalizePackage` 增加 `options.defaultBaseYear`，`baseYear` 解析改为：

```js
    const baseYear = Number(pick(input, "baseYear") || options.defaultBaseYear || 2026);
```

调用方传配置的 `baseYear`。

- [ ] **Step 6：语法检查**

```bash
cd backend-code && node --check services/monthlyPriceSource.js && node --check services/signingSpotSource.js && node --check services/signingPeakValleySummary.js && node --check routes/signingGuidance.js && node --check services/signingDataImport.js
```

期望：退出码 0。

---

## 任务 6：参数配置页新增外推设置

**文件：**
- 修改：`frontend-code/src/pages/MarketConfigPage/components/SigningParamsCard.vue`

- [ ] **Step 1：插入「外推设置」区块**

在「校验与数据规则」区块之前插入：

```vue
            <div class="param-block">
                <div class="param-head">
                    <span>外推设置</span>
                    <small>仅该年份的 11/12 月做外推；日前电价、月度电价、客户负荷统一使用该年份</small>
                </div>
                <div class="param-grid">
                    <div class="param-field">
                        <label>外推年份</label>
                        <el-select v-model.number="form.data.baseYear">
                            <el-option
                                v-for="year in baseYearOptions"
                                :key="year"
                                :label="`${year} 年`"
                                :value="year"
                            />
                        </el-select>
                    </div>
                    <div class="param-field">
                        <label>缺月外推系数</label>
                        <el-input
                            v-model.number="form.data.extrapolateFactor"
                            type="number"
                            min="0.1"
                            max="10"
                            step="0.05"
                        />
                    </div>
                    <div class="param-field">
                        <label>外推判定方式</label>
                        <el-select v-model="form.data.extMode">
                            <el-option label="自动（按月份 ext 标记）" value="auto" />
                            <el-option label="手动（由导入文件指定）" value="manual" />
                        </el-select>
                    </div>
                    <div class="param-field">
                        <label>基准曲线是否含外推月</label>
                        <el-switch v-model="form.data.includeExtInBase" />
                    </div>
                </div>
            </div>
```

- [ ] **Step 2：从「校验与数据规则」删除重复的 4 项**

删除 `测算基准年`、`缺月外推系数`、`外推判定方式`、`基准曲线是否含外推月` 四个 `param-field`，保留「当前数据版本」。

- [ ] **Step 3：增加年份选项**

在 `<script setup>` 中增加：

```js
const baseYearOptions = Array.from({ length: 16 }, (_, index) => 2020 + index);
```

- [ ] **Step 4：构建检查**

```bash
cd frontend-code && PATH=/Users/guansiyu/.nvm/versions/node/v20.19.0/bin:$PATH npx vite build
```

期望：构建成功。

---

## 任务 7：前端 API 与用电表格改造

**文件：**
- 修改：`frontend-code/src/pages/RetailCustomerPage/api.js`
- 修改：`frontend-code/src/pages/RetailCustomerPage/components/UsageTable.vue`

- [ ] **Step 1：api.js 增加视图接口**

```js
export const getUsageView = (id, params = {}) =>
    request.get(`/api/retail-customers/${id}/usage/view`, { params });
```

- [ ] **Step 2：UsageTable 改为按年加载**

脚本部分：

- 删除 `page`、`pageSize`、`total`、`sortOrder` 及分页相关逻辑。
- 增加：

```js
const viewYears = ref([]);
const viewYear = ref(null);
const viewMonth = ref(null);
const monthStatus = ref([]);
const viewItems = ref([]);
const viewSummary = ref({ uploaded_days: 0, uploaded_mwh: 0, extrapolated_days: 0, extrapolated_mwh: 0 });
const viewWarning = ref("");

const monthRows = computed(() =>
    viewItems.value.filter((row) => Number(row.usage_date.slice(5, 7)) === Number(viewMonth.value))
);
const monthRealRows = computed(() => monthRows.value.filter((row) => !row.is_extrapolated));
const monthExtrapolatedDays = computed(
    () => monthRows.value.filter((row) => row.is_extrapolated).length
);
const monthTotalMwh = computed(() =>
    monthRows.value.reduce((sum, row) => sum + Number(row.day_total_mwh || 0), 0)
);

async function loadView(year) {
    const { data } = await getUsageView(props.customerId, year ? { year } : {});
    viewYears.value = data.years || [];
    viewYear.value = data.year || null;
    monthStatus.value = data.months || [];
    viewItems.value = data.items || [];
    viewSummary.value = data.summary || {};
    viewWarning.value = data.warning || "";
    if (!viewMonth.value) viewMonth.value = data.default_month || 1;
    if (viewMonth.value && !monthStatus.value.find((m) => m.month === viewMonth.value)?.available) {
        viewMonth.value = data.default_month || 1;
    }
}

function handleYearChange(year) {
    viewMonth.value = null;
    loadView(year);
}
```

- `onMounted` 与 `refreshKey` 变化时调用 `loadView(viewYear.value)`。
- 年份切换：`viewMonth.value = null; loadView(year)`。
- 月份按钮点击：`viewMonth.value = month`（不请求后端）。

- [ ] **Step 3：模板顶部替换**

把原来的汇总条和分页替换为：

```vue
<div class="usage-toolbar">
    <div class="toolbar-left">
        <span class="toolbar-label">年份</span>
        <el-select v-model="viewYear" style="width: 120px" @change="handleYearChange">
            <el-option v-for="year in viewYears" :key="year" :label="`${year} 年`" :value="year" />
        </el-select>
        <span class="toolbar-hint">
            已上传 {{ viewSummary.uploaded_days || 0 }} 天 ·
            {{ viewSummary.uploaded_mwh || 0 }} 兆瓦时
            <template v-if="viewSummary.extrapolated_days">
                · 外推 {{ viewSummary.extrapolated_days }} 天
            </template>
        </span>
    </div>
</div>

<div class="month-buttons">
    <el-button
        v-for="item in monthStatus"
        :key="item.month"
        size="small"
        :type="viewMonth === item.month ? 'primary' : 'default'"
        :disabled="!item.available"
        @click="viewMonth = item.month"
    >
        {{ item.month }} 月
        <el-tag v-if="item.extrapolated" size="small" type="warning" effect="plain">外推</el-tag>
    </el-button>
</div>

<div v-if="viewWarning" class="usage-warning">{{ viewWarning }}</div>
<div v-if="monthRows.length" class="month-summary">
    本月：真实 {{ monthRows.length - monthExtrapolatedDays }} 天 / 外推 {{ monthExtrapolatedDays }} 天，
    合计 {{ monthTotalMwh.toFixed(2) }} 兆瓦时
</div>
```

- [ ] **Step 4：表格改用 `monthRows`**

- `:data="monthRows"`。
- 增加「类型」列：

```vue
<el-table-column label="类型" width="80">
    <template #default="{ row }">
        <el-tag v-if="row.is_extrapolated" size="small" type="warning" effect="plain">外推</el-tag>
        <span v-else>真实</span>
    </template>
</el-table-column>
```

- 「数据来源」列：

```vue
<el-table-column label="数据来源" width="150">
    <template #default="{ row }">
        <template v-if="row.is_extrapolated">
            <span>外推</span>
            <div class="source-dates">{{ (row.source_dates || []).map((d) => d.slice(5)).join(" / ") }}</div>
        </template>
        <span v-else>{{ row.data_source === "miniprogram" ? "小程序" : "交易中心" }}</span>
    </template>
</el-table-column>
```

- 勾选列：外推行禁用

```vue
<el-table-column width="44" type="selection" :selectable="(row) => !row.is_extrapolated" />
```

- 操作列：外推行不显示删除按钮。
- 删除选中：只取 `monthRealRows` 中被选中的行，提交日期后重新 `loadView(viewYear.value)`。
- 删除分页组件。

- [ ] **Step 5：构建检查**

```bash
cd frontend-code && PATH=/Users/guansiyu/.nvm/versions/node/v20.19.0/bin:$PATH npx vite build
```

期望：构建成功。

---

## 任务 8：整体验证

- [ ] **Step 1：后端语法**

```bash
cd backend-code && node --check services/signingUsageFill.js && node --check services/retailUsageView.js && node --check services/marketDataService.js && node --check services/monthlyPriceSource.js && node --check services/signingSpotSource.js && node --check services/signingPeakValleySummary.js && node --check controllers/retailCustomerUsage.js && node --check routes/retailCustomer.js && node --check routes/signingGuidance.js
```

- [ ] **Step 2：前端构建**

```bash
cd frontend-code && PATH=/Users/guansiyu/.nvm/versions/node/v20.19.0/bin:$PATH npx vite build
```

- [ ] **Step 3：数据校验**

对只上传到 2026-10 的客户：

1. `GET /api/retail-customers/:id/usage/view?year=2026`：
   - `months` 中 11/12 的 `extrapolated` 为 true；
   - `items` 中 11 月 30 行、12 月 31 行，`is_extrapolated` 为 true；
   - 每行 `source_dates` 长度 1—3。
2. 签约指导页：
   - 客户 11/12 月电量与表格同年月合计一致；
   - 成本四项合计仍等于总成本；
   - 毛利逐月合计仍等于年度。
3. 修改参数配置「外推年份」为其他年份后，2026 不再外推，目标年才外推。

- [ ] **Step 4：页面检查**

- 年份下拉可切换 2025/2026。
- 12 个月按钮可用状态正确，外推月有标签。
- 表格无分页，外推行不可勾选、不可删除。
- 页面无 NaN、无空表。
