# 月度典型曲线来源改造实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 去掉参数配置页的月度典型曲线手工录入，改为用户用“年份 + 曲线类型”联动下拉选择；后端按所选来源从 `market_ratio_curve` 聚合 12×24 月度曲线，继续通过 `typical_curve` 字段提供给签约指导；来源失效时阻止测算。

**Architecture:** 新增 `services/typicalCurveSource.js` 负责来源校验与月度聚合；`monthlyPriceSource.getMonthlyPriceRange` 改为从该服务取 `typical_curve` 并返回来源状态；前端用新卡片替换旧上传卡片；签约指导在来源无效时显示阻断提示并停止出结果。

**Tech Stack:** Node.js 20、Express 5、MySQL 8、Vue 3、Pinia、Element Plus、Axios。

**工作区：**
- 后端根目录：`/Users/guansiyu/Desktop/backend-code`
- 前端根目录：`/Users/guansiyu/Desktop/frontend-code`

**提交约定：** 按用户要求，本计划不执行 `git commit` / `git push`；每个任务结束只检查 `git diff`。

**设计依据：** `frontend-code/docs/superpowers/specs/2026-12-07-monthly-typical-curve-source-design.md`

---

## Task 1：后端来源解析与月度聚合服务

**Files:**
- Create: `backend-code/services/typicalCurveSource.js`
- Create: `backend-code/tests/typicalCurveSource.test.js`
- Modify: `backend-code/models/MarketRatioCurve.js`（新增 `listYears`）

- [ ] **Step 1: 先写失败的单元测试**

创建 `backend-code/tests/typicalCurveSource.test.js`：

```js
const { test, after } = require("node:test");
const assert = require("node:assert/strict");

const db = require("../config/db");
const {
    buildMonthlyCurves,
    expectedDays,
} = require("../services/typicalCurveSource");

after(() => db.end());

test("buildMonthlyCurves 按自然月聚合，并归一化到 24 点合计 24", () => {
    const day = new Array(24).fill(100 / 24);
    const days = [
        { date: "2027-01-01", shares: day },
        { date: "2027-01-02", shares: day },
        { date: "2027-02-01", shares: new Array(24).fill(50 / 24) },
    ];
    const curves = buildMonthlyCurves(days);

    assert.equal(curves.length, 12);
    assert.equal(curves[0].length, 24);
    assert.ok(Math.abs(curves[0].reduce((a, b) => a + b, 0) - 24) < 1e-9);
    assert.ok(curves[0].every((value) => Math.abs(value - 1) < 1e-9));
    assert.ok(Math.abs(curves[1].reduce((a, b) => a + b, 0) - 24) < 1e-9);
    assert.equal(curves[2], null);
});

test("expectedDays 正确处理闰年", () => {
    assert.equal(expectedDays(2026), 365);
    assert.equal(expectedDays(2028), 366);
    assert.equal(expectedDays(2000), 366);
    assert.equal(expectedDays(2100), 365);
});
```

- [ ] **Step 2: 运行测试，确认失败**

```bash
cd /Users/guansiyu/Desktop/backend-code
export PATH="$HOME/.nvm/versions/node/v20.18.2/bin:$PATH"
node --test tests/typicalCurveSource.test.js
```

Expected: FAIL，报错包含 `Cannot find module '../services/typicalCurveSource'`。

- [ ] **Step 3: 新建服务**

创建 `backend-code/services/typicalCurveSource.js`：

```js
const MarketRatioCurve = require("../models/MarketRatioCurve");
const SigningGuidanceConfig = require("../models/SigningGuidanceConfig");

const SOURCE_KEY = "typical_curve_source";
const CURVE_TYPES = ["bil", "cent"];
const CURVE_LABELS = { bil: "统调分时", cent: "市场用户分时" };
const DEFAULT_SOURCE = { year: 2027, curve_type: "cent" };

function expectedDays(year) {
    const value = Number(year);
    return value % 4 === 0 && (value % 100 !== 0 || value % 400 === 0) ? 366 : 365;
}

/** 与前端 marketCurveEngine.buildMonthlyCurves 完全一致 */
function buildMonthlyCurves(days) {
    return Array.from({ length: 12 }, (_, index) => {
        const month = index + 1;
        const raw = new Array(24).fill(0);
        let total = 0;
        for (const day of days) {
            if (Number(String(day.date).slice(5, 7)) !== month) continue;
            day.shares.forEach((value, hour) => {
                const num = Number(value || 0);
                raw[hour] += num;
                total += num;
            });
        }
        if (!total) return null;
        return raw.map((value) => (value / total) * 24);
    });
}

async function getMonthlyCurves(year, curveType) {
    const days = await MarketRatioCurve.listByYear(Number(year), curveType);
    return buildMonthlyCurves(days);
}

async function listOptions() {
    const years = await MarketRatioCurve.listYears();
    const options = [];
    for (const year of years) {
        for (const curveType of CURVE_TYPES) {
            const status = await MarketRatioCurve.status(year, curveType);
            options.push({
                year,
                curve_type: curveType,
                label: CURVE_LABELS[curveType],
                days: status.days,
                expected_days: status.expected_days,
                complete: status.complete,
            });
        }
    }
    return options;
}

/**
 * 已保存但无效时直接返回无效，不回退默认值；
 * 只有从未保存过配置时才使用默认值。
 */
async function resolveSource(companyId) {
    const stored = await SigningGuidanceConfig.getByKey(SOURCE_KEY, companyId);
    const isDefault = !stored?.value;
    const raw = stored?.value || DEFAULT_SOURCE;
    const year = Number(raw?.year);
    const curveType = String(raw?.curve_type || "");

    if (!Number.isInteger(year) || !CURVE_TYPES.includes(curveType)) {
        return {
            source: null,
            status: null,
            valid: false,
            reason: "月度曲线来源配置不合法，请重新选择",
            is_default: isDefault,
        };
    }

    const status = await MarketRatioCurve.status(year, curveType);
    if (!status.complete) {
        return {
            source: { year, curve_type: curveType },
            status,
            valid: false,
            reason: `${year} 年${CURVE_LABELS[curveType]}不完整（${status.days}/${status.expected_days} 天），请重新选择`,
            is_default: isDefault,
        };
    }

    return {
        source: { year, curve_type: curveType },
        status,
        valid: true,
        reason: null,
        is_default: isDefault,
    };
}

function emptyPreview() {
    return Array.from({ length: 12 }, (_, index) => ({
        month: index + 1,
        curve: null,
        sum: null,
    }));
}

async function getMonthlyPreview(year, curveType) {
    const curves = await getMonthlyCurves(year, curveType);
    return curves.map((curve, index) => ({
        month: index + 1,
        curve,
        sum: curve
            ? Math.round(curve.reduce((total, value) => total + value, 0) * 1e4) / 1e4
            : null,
    }));
}

async function getSourceState(companyId) {
    const resolved = await resolveSource(companyId);
    const [options, preview] = await Promise.all([
        listOptions(),
        resolved.valid
            ? getMonthlyPreview(resolved.source.year, resolved.source.curve_type)
            : Promise.resolve(emptyPreview()),
    ]);

    return {
        selected: resolved.source
            ? {
                  year: resolved.source.year,
                  curve_type: resolved.source.curve_type,
                  days: resolved.status?.days ?? 0,
                  expected_days:
                      resolved.status?.expected_days ?? expectedDays(resolved.source.year),
                  complete: resolved.status?.complete ?? false,
                  is_default: resolved.is_default,
              }
            : null,
        options,
        default: DEFAULT_SOURCE,
        valid: resolved.valid,
        reason: resolved.reason,
        preview,
    };
}

async function saveSource(year, curveType, companyId) {
    const value = Number(year);
    if (!Number.isInteger(value) || value < 2000 || value > 2100) {
        return { error: "year 必须为 2000~2100 的整数" };
    }
    if (!CURVE_TYPES.includes(curveType)) {
        return { error: "curve_type 必须为 bil 或 cent" };
    }

    const status = await MarketRatioCurve.status(value, curveType);
    if (!status.complete) {
        return {
            error: `${value} 年${CURVE_LABELS[curveType]}不完整（${status.days}/${status.expected_days} 天），不能选择`,
        };
    }

    await SigningGuidanceConfig.upsert(
        SOURCE_KEY,
        { year: value, curve_type: curveType },
        companyId
    );
    return { ok: true };
}

module.exports = {
    SOURCE_KEY,
    CURVE_TYPES,
    CURVE_LABELS,
    DEFAULT_SOURCE,
    expectedDays,
    buildMonthlyCurves,
    getMonthlyCurves,
    listOptions,
    resolveSource,
    getSourceState,
    saveSource,
};
```

- [ ] **Step 4: 给模型补 `listYears`**

在 `backend-code/models/MarketRatioCurve.js` 的 `status` 方法之前加入：

```js
    static async listYears() {
        const [rows] = await db.query(
            "SELECT DISTINCT year FROM market_ratio_curve ORDER BY year DESC"
        );
        return rows.map((row) => Number(row.year));
    }
```

- [ ] **Step 5: 运行测试，确认通过**

```bash
cd /Users/guansiyu/Desktop/backend-code
export PATH="$HOME/.nvm/versions/node/v20.18.2/bin:$PATH"
node --test tests/typicalCurveSource.test.js
```

Expected: 2 个测试全部 PASS。

- [ ] **Step 6: 检查改动（不提交）**

```bash
cd /Users/guansiyu/Desktop/backend-code
git diff -- services/typicalCurveSource.js tests/typicalCurveSource.test.js models/MarketRatioCurve.js
```

---

## Task 2：后端来源查询与保存接口

**Files:**
- Modify: `backend-code/routes/signingGuidance.js`

- [ ] **Step 1: 引入服务**

在文件顶部现有 `require` 区域加入：

```js
const { getSourceState, saveSource } = require("../services/typicalCurveSource");
```

- [ ] **Step 2: 新增两个接口**

在月度权重 `PUT /config/monthly-weight` 路由之后、旧月度典型曲线路由之前加入：

```js
// 月度典型曲线来源：年份 + 曲线类型（bil/cent），按公司保存
router.get("/config/typical-curve-source", async (req, res, next) => {
    try {
        res.json({ success: true, data: await getSourceState(req.companyId) });
    } catch (error) {
        next(error);
    }
});

router.put("/config/typical-curve-source", async (req, res, next) => {
    try {
        const result = await saveSource(
            req.body?.year,
            req.body?.curve_type,
            req.companyId
        );
        if (result.error) {
            return res.status(400).json({
                success: false,
                error: result.error,
                code: "TYPICAL_CURVE_SOURCE_INVALID",
            });
        }
        res.json({ success: true, data: await getSourceState(req.companyId) });
    } catch (error) {
        next(error);
    }
});
```

- [ ] **Step 3: 启动后端**

```bash
cd /Users/guansiyu/Desktop/backend-code
export PATH="$HOME/.nvm/versions/node/v20.18.2/bin:$PATH"
(node app.js > /tmp/backend.log 2>&1 &)
sleep 2
curl -s -o /dev/null -w "%{http_code}" http://localhost:5000/api/health || true
tail -n 20 /tmp/backend.log
```

Expected: 服务监听 5000 端口，日志无启动报错。若 `/api/health` 不存在，返回 404 也可以，说明端口已通。

- [ ] **Step 4: 生成 C001 测试 token（写入文件，供后续命令复用）**

```bash
cd /Users/guansiyu/Desktop/backend-code
export PATH="$HOME/.nvm/versions/node/v20.18.2/bin:$PATH"
node -e "require('dotenv').config(); console.log(require('jsonwebtoken').sign({userId:4,phone:'13005768226'}, process.env.JWT_SECRET, {expiresIn:'1h'}))" > /tmp/c001_token
wc -c /tmp/c001_token
```

Expected: 输出 token 字节数，文件非空。

- [ ] **Step 5: 验证 GET**

```bash
curl -s http://localhost:5000/api/signing-guidance/config/typical-curve-source \
  -H "authorization: $(cat /tmp/c001_token)"
```

Expected:
- `success: true`
- `data.options` 包含 2026 的 `bil`（`complete: true`）与 `cent`（`complete: false`）
- 包含 2027 的 `cent`（`complete: true`）
- `data.valid` 为 `true`，`data.selected.year` 为 `2027`，`data.selected.curve_type` 为 `cent`

- [ ] **Step 6: 验证 PUT 合法与非法**

合法：

```bash
curl -s -X PUT http://localhost:5000/api/signing-guidance/config/typical-curve-source \
  -H "authorization: $(cat /tmp/c001_token)" \
  -H 'Content-Type: application/json' \
  -d '{"year":2027,"curve_type":"cent"}'
```

Expected: `success: true`，`data.selected` 为 2027/cent。

非法（2026 市场用户不完整）：

```bash
curl -i -X PUT http://localhost:5000/api/signing-guidance/config/typical-curve-source \
  -H "authorization: $(cat /tmp/c001_token)" \
  -H 'Content-Type: application/json' \
  -d '{"year":2026,"curve_type":"cent"}'
```

Expected: HTTP 400，`code: "TYPICAL_CURVE_SOURCE_INVALID"`。

验证结束后停止后端进程：

```bash
pkill -f "node app.js" || true
rm -f /tmp/c001_token
```

- [ ] **Step 7: 检查改动（不提交）**

```bash
cd /Users/guansiyu/Desktop/backend-code
git diff -- routes/signingGuidance.js
```

---

## Task 3：月度电价接口改为派生曲线

**Files:**
- Modify: `backend-code/services/monthlyPriceSource.js`

- [ ] **Step 1: 引入来源服务**

在文件顶部加入：

```js
const { resolveSource, getMonthlyCurves } = require("./typicalCurveSource");
```

- [ ] **Step 2: `loadMonthlyParam` 去掉 `typical_curve`**

把：

```js
        const [rows] = await db.query(
            "SELECT year, month, typical_curve, month_weight FROM market_monthly_param WHERE company_id = ?",
            [companyId]
        );
        for (const row of rows) {
            const weight = row.month_weight === null || row.month_weight === undefined ? null : Number(row.month_weight);
            map.set(`${row.year}-${String(row.month).padStart(2, "0")}`, {
                typical_curve: parseCurve(row.typical_curve),
                month_weight: Number.isFinite(weight) ? weight : null,
            });
        }
```

替换为：

```js
        const [rows] = await db.query(
            "SELECT year, month, month_weight FROM market_monthly_param WHERE company_id = ?",
            [companyId]
        );
        for (const row of rows) {
            const weight = row.month_weight === null || row.month_weight === undefined ? null : Number(row.month_weight);
            map.set(`${row.year}-${String(row.month).padStart(2, "0")}`, {
                month_weight: Number.isFinite(weight) ? weight : null,
            });
        }
```

- [ ] **Step 3: 解析来源并聚合月度曲线**

在 `getMonthlyPriceRange` 中，把：

```js
    const [actual, paramMap] = await Promise.all([MonthlyMarketPrice.listAll(), loadMonthlyParam(companyId)]);
```

替换为：

```js
    const [actual, paramMap] = await Promise.all([MonthlyMarketPrice.listAll(), loadMonthlyParam(companyId)]);
    const source = await resolveSource(companyId);
    const monthlyCurves = source.valid
        ? await getMonthlyCurves(source.source.year, source.source.curve_type)
        : new Array(12).fill(null);
```

- [ ] **Step 4: 两个分支都改用派生曲线**

把缺失月份分支中的：

```js
                typical_curve: param.typical_curve ?? null,
```

替换为：

```js
                typical_curve: monthlyCurves[item.month - 1] ?? null,
```

把正常月份分支中的：

```js
            typical_curve: param.typical_curve ?? null,
```

替换为：

```js
            typical_curve: monthlyCurves[item.month - 1] ?? null,
```

- [ ] **Step 5: 返回来源状态**

在 `getMonthlyPriceRange` 的返回对象中，`base_curve_updated_at` 之后加入：

```js
        typical_curve_source: {
            year: source.source?.year ?? null,
            curve_type: source.source?.curve_type ?? null,
            complete: source.status?.complete ?? false,
            valid: source.valid,
            reason: source.reason,
            is_default: source.is_default,
        },
```

- [ ] **Step 6: 用脚本验证**

先确保 Task 2 已保存 2027/cent，然后：

```bash
cd /Users/guansiyu/Desktop/backend-code
export PATH="$HOME/.nvm/versions/node/v20.18.2/bin:$PATH"
node - <<'NODE'
require("dotenv").config();
const db = require("./config/db");
const { getMonthlyPriceRange } = require("./services/monthlyPriceSource");
(async () => {
    const data = await getMonthlyPriceRange("2026-01", "2026-12", 2026, 2);
    console.log(JSON.stringify(data.typical_curve_source));
    console.log(data.months.length, data.months[0].typical_curve?.length, data.months[0].typical_curve?.reduce((a, b) => a + b, 0));
    console.log(data.months[0].month_weight);
    await db.end();
})();
NODE
```

Expected:
- `typical_curve_source.valid === true`
- `typical_curve_source.year === 2027`、`curve_type === "cent"`
- 12 个月；每月 `typical_curve` 长度 24，合计约 24
- `month_weight` 仍有值（月度权重未被破坏）

- [ ] **Step 7: 检查改动（不提交）**

```bash
cd /Users/guansiyu/Desktop/backend-code
git diff -- services/monthlyPriceSource.js
```

---

## Task 4：前端 API 与联动下拉卡片

**Files:**
- Modify: `frontend-code/src/pages/MarketConfigPage/api.js`
- Create: `frontend-code/src/pages/MarketConfigPage/components/TypicalCurveSourceCard.vue`
- Modify: `frontend-code/src/pages/MarketConfigPage/index.vue`
- Delete: `frontend-code/src/pages/MarketConfigPage/components/TypicalCurveCard.vue`

- [ ] **Step 1: 替换 API 方法**

在 `frontend-code/src/pages/MarketConfigPage/api.js` 中，删除：

```js
// 月度典型曲线：24 点标幺，每行合计约 24
export const getTypicalCurve = (year) =>
    request.get("/api/signing-guidance/config/typical-curve", { params: { year } });

export const downloadTypicalCurveTemplate = (year) =>
    request.get("/api/signing-guidance/config/typical-curve/template", {
        params: { year },
        responseType: "blob",
    });

const buildCurveFormData = (year, file) => {
    const formData = new FormData();
    formData.append("year", year);
    formData.append("file", file);
    return formData;
};

export const previewTypicalCurve = (year, file) =>
    request.post("/api/signing-guidance/config/typical-curve/preview", buildCurveFormData(year, file));

export const importTypicalCurve = (year, file) =>
    request.post("/api/signing-guidance/config/typical-curve/import", buildCurveFormData(year, file));
```

替换为：

```js
// 月度典型曲线来源：年份 + 曲线类型（bil/cent）
export const getTypicalCurveSource = () =>
    request.get("/api/signing-guidance/config/typical-curve-source");

export const saveTypicalCurveSource = (value) =>
    request.put("/api/signing-guidance/config/typical-curve-source", value);
```

- [ ] **Step 2: 新建联动下拉卡片**

创建 `frontend-code/src/pages/MarketConfigPage/components/TypicalCurveSourceCard.vue`：

```vue
<template>
  <el-card shadow="never" class="section-card" v-loading="loading">
    <template #header>
      <div class="card-head">
        <span class="card-title">月度典型曲线来源</span>
        <el-tag type="info" size="small" effect="light">本公司配置</el-tag>
        <el-tag :type="valid ? 'success' : 'danger'" size="small" effect="light">
          {{ valid ? "已生效" : "不可用" }}
        </el-tag>
        <div class="curve-actions">
          <el-button
            type="primary"
            size="small"
            :loading="saving"
            :disabled="!canSave || saving"
            @click="handleSave"
          >
            保存
          </el-button>
        </div>
      </div>
    </template>

    <p class="curve-desc">
      月度集中分摊与逐日数据缺失时的兜底曲线，改为按所选年份和曲线类型，从市场曲线页的逐日比例曲线自动聚合。只允许选择全年完整的组合。
    </p>

    <div class="source-form">
      <div class="form-item">
        <label>年份</label>
        <el-select v-model="form.year" size="small" style="width: 140px" @change="handleYearChange">
          <el-option
            v-for="year in yearOptions"
            :key="year"
            :label="`${year} 年`"
            :value="year"
          />
        </el-select>
      </div>
      <div class="form-item">
        <label>曲线类型</label>
        <el-select v-model="form.curveType" size="small" style="width: 240px">
          <el-option
            v-for="item in typeOptions"
            :key="item.value"
            :label="item.label"
            :value="item.value"
            :disabled="!item.complete"
          />
        </el-select>
      </div>
      <span
        v-if="selectedStatus"
        class="source-status"
        :class="{ bad: !selectedStatus.complete }"
      >
        {{
          selectedStatus.complete
            ? `已导入 ${selectedStatus.days}/${selectedStatus.expected_days} 天`
            : `仅 ${selectedStatus.days}/${selectedStatus.expected_days} 天，不可选`
        }}
      </span>
    </div>

    <el-alert
      v-if="!valid && reason"
      class="curve-alert"
      type="error"
      :closable="false"
      show-icon
      :title="reason"
    />

    <el-table
      :data="preview"
      size="small"
      border
      class="curve-table"
      max-height="380"
      empty-text="暂无预览数据"
    >
      <el-table-column prop="month" label="月份" width="70" fixed align="center">
        <template #default="{ row }">{{ row.month }} 月</template>
      </el-table-column>
      <el-table-column
        v-for="hour in 24"
        :key="hour"
        :label="`${hour}时`"
        width="62"
        align="right"
      >
        <template #default="{ row }">
          {{ formatPoint(row.curve?.[hour - 1]) }}
        </template>
      </el-table-column>
      <el-table-column label="合计" width="78" fixed="right" align="right">
        <template #default="{ row }">
          <b :class="{ 'sum-bad': row.sum !== null && Math.abs(row.sum - 24) > 0.02 }">
            {{ row.sum === null || row.sum === undefined ? "—" : Number(row.sum).toFixed(3) }}
          </b>
        </template>
      </el-table-column>
    </el-table>

    <p class="curve-note">预览为当前已保存来源；保存后更新。</p>
  </el-card>
</template>

<script setup>
import { computed, onMounted, ref } from "vue";
import { ElMessage } from "element-plus";
import { getTypicalCurveSource, saveTypicalCurveSource } from "../api";

const CURVE_LABELS = { bil: "统调分时", cent: "市场用户分时" };

const loading = ref(false);
const saving = ref(false);
const valid = ref(false);
const reason = ref("");
const options = ref([]);
const preview = ref([]);
const form = ref({ year: null, curveType: "" });

const yearOptions = computed(() => {
  const years = new Set(options.value.map((item) => Number(item.year)));
  const current = Number(form.value.year);
  if (Number.isInteger(current)) years.add(current);
  return [...years].sort((a, b) => b - a);
});

const typeOptions = computed(() => {
  const year = Number(form.value.year);
  return options.value
    .filter((item) => Number(item.year) === year)
    .map((item) => ({
      value: item.curve_type,
      label: `${CURVE_LABELS[item.curve_type] || item.curve_type}（${
        item.complete ? "完整" : `${item.days}/${item.expected_days} 天`
      }）`,
      complete: item.complete,
    }));
});

const selectedStatus = computed(() =>
  options.value.find(
    (item) =>
      Number(item.year) === Number(form.value.year) &&
      item.curve_type === form.value.curveType
  )
);

const canSave = computed(() => selectedStatus.value?.complete === true);

const formatPoint = (value) =>
  value === null || value === undefined ? "—" : Number(value).toFixed(4);

const applyState = (data) => {
  options.value = data?.options || [];
  valid.value = Boolean(data?.valid);
  reason.value = data?.reason || "";
  preview.value = data?.preview || [];

  const selected = data?.selected;
  if (selected) {
    form.value = {
      year: Number(selected.year),
      curveType: selected.curve_type,
    };
    return;
  }

  const firstYear = yearOptions.value[0] ?? null;
  const first = options.value.find(
    (item) => Number(item.year) === firstYear && item.complete
  );
  form.value = { year: firstYear, curveType: first?.curve_type || "" };
};

const load = async () => {
  loading.value = true;
  try {
    const res = await getTypicalCurveSource();
    applyState(res.data?.data);
  } catch (error) {
    ElMessage.error(error?.response?.data?.error || "加载月度曲线来源失败");
  } finally {
    loading.value = false;
  }
};

const handleYearChange = () => {
  const current = typeOptions.value.find(
    (item) => item.value === form.value.curveType
  );
  if (current?.complete) return;
  const first = typeOptions.value.find((item) => item.complete);
  form.value.curveType = first?.value || "";
};

const handleSave = async () => {
  if (!canSave.value) return;
  saving.value = true;
  try {
    const res = await saveTypicalCurveSource({
      year: form.value.year,
      curve_type: form.value.curveType,
    });
    applyState(res.data?.data);
    ElMessage.success("月度典型曲线来源已保存");
  } catch (error) {
    ElMessage.error(error?.response?.data?.error || "保存失败");
  } finally {
    saving.value = false;
  }
};

onMounted(load);
</script>

<style scoped>
.card-head {
  display: flex;
  align-items: center;
  gap: 10px;
}

.curve-actions {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 8px;
}

.curve-desc {
  margin: 0 0 12px;
  font-size: 12px;
  color: #5c6678;
  line-height: 1.6;
}

.source-form {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 12px;
  flex-wrap: wrap;
}

.form-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: #475569;
}

.source-status {
  font-size: 12px;
  color: #15803d;
}

.source-status.bad {
  color: #dc2626;
}

.curve-alert {
  margin-bottom: 12px;
}

.curve-table {
  width: 100%;
}

.curve-table :deep(.el-table__body td),
.curve-table :deep(.el-table__header th) {
  padding: 4px 0;
  font-size: 12px;
}

.sum-bad {
  color: #dc2626;
}

.curve-note {
  margin: 10px 0 0;
  font-size: 12px;
  color: #94a3b8;
}
</style>
```

- [ ] **Step 3: 页面替换组件**

在 `frontend-code/src/pages/MarketConfigPage/index.vue`：

把模板中的：

```vue
    <TypicalCurveCard />
```

替换为：

```vue
    <TypicalCurveSourceCard />
```

把脚本中的：

```js
import TypicalCurveCard from "./components/TypicalCurveCard.vue";
```

替换为：

```js
import TypicalCurveSourceCard from "./components/TypicalCurveSourceCard.vue";
```

- [ ] **Step 4: 删除旧卡片**

删除文件：

```bash
rm /Users/guansiyu/Desktop/frontend-code/src/pages/MarketConfigPage/components/TypicalCurveCard.vue
```

- [ ] **Step 5: 确认没有残留引用**

```bash
cd /Users/guansiyu/Desktop/frontend-code
grep -R "TypicalCurveCard\|getTypicalCurve\|downloadTypicalCurveTemplate\|previewTypicalCurve\|importTypicalCurve" src || true
```

Expected: 无输出。

- [ ] **Step 6: 构建**

```bash
cd /Users/guansiyu/Desktop/frontend-code
export PATH="$HOME/.nvm/versions/node/v20.18.2/bin:$PATH"
npm run build
```

Expected: 构建成功。

- [ ] **Step 7: 页面检查**

打开参数配置页，确认：
- 不再出现上传/下载 Excel 的月度典型曲线卡片；
- 新卡片是“年份 + 曲线类型”联动下拉；
- 2026 年市场用户置灰，2027 年市场用户可选；
- 保存后提示成功，预览表更新。

---

## Task 5：签约指导来源失效阻断

**Files:**
- Modify: `frontend-code/src/store/signingGuidance.js`
- Modify: `frontend-code/src/pages/SigningGuidancePage/index.vue`
- Modify: `frontend-code/src/pages/SigningGuidancePage/components/ConfigGroupCard.vue`
- Modify: `frontend-code/src/pages/SigningGuidancePage/components/ResultPanel.vue`

- [ ] **Step 1: store 增加状态**

在 `frontend-code/src/store/signingGuidance.js` 的 state 中，把：

```js
        marketMonthly: [],
```

替换为：

```js
        marketMonthly: [],
        // 月度典型曲线来源状态：{ year, curve_type, complete, valid, reason, is_default }
        typicalCurveSource: null,
```

- [ ] **Step 2: 保存接口返回的来源状态**

在 `loadBase` 中，把：

```js
                this.marketMonthly = monthlyRes.data?.data?.months || [];
```

替换为：

```js
                this.marketMonthly = monthlyRes.data?.data?.months || [];
                this.typicalCurveSource =
                    monthlyRes.data?.data?.typical_curve_source || null;
```

- [ ] **Step 3: 增加阻断 getter**

在 getters 中（`customerGroupMap` 之前）加入：

```js
        typicalCurveSourceError(state) {
            const source = state.typicalCurveSource;
            if (!source || source.valid !== false) return "";
            return (
                source.reason ||
                "所选月度典型曲线来源不可用，请到参数配置页重新选择"
            );
        },
```

- [ ] **Step 4: 阻断项加入全局原因**

在 `buildBlocked` 方法开头、`const blocked = [];` 之后加入：

```js
            if (this.typicalCurveSource?.valid === false) {
                blocked.push({
                    type: "param",
                    month: null,
                    reason:
                        this.typicalCurveSource.reason ||
                        "月度典型曲线来源不可用，请到参数配置页重新选择",
                });
            }
```

- [ ] **Step 5: 来源无效时不再计算**

在 `computeGroup` 中，把：

```js
            const blocked = this.buildBlocked(members, marketMap, scopeMonths, group);
            const settings = this.settings;
```

替换为：

```js
            const blocked = this.buildBlocked(members, marketMap, scopeMonths, group);
            if (this.typicalCurveSource?.valid === false) {
                return this.emptyGroupResult(group, members, blocked);
            }
            const settings = this.settings;
```

- [ ] **Step 6: 页面顶部提示**

在 `frontend-code/src/pages/SigningGuidancePage/index.vue` 中，现有 `store.loadError` 的 `el-alert` 之后加入：

```vue
        <el-alert
            v-if="store.typicalCurveSourceError"
            :title="store.typicalCurveSourceError"
            type="error"
            show-icon
            :closable="false"
            class="load-alert"
        />
```

- [ ] **Step 7: 禁用“计算每家最优曲线”**

在 `frontend-code/src/pages/SigningGuidancePage/components/ConfigGroupCard.vue` 的 `bestReadyHint` 中，把：

```js
  if (!store.settings) return store.loadError || "基础数据尚未加载完成";
```

替换为：

```js
  if (!store.settings) return store.loadError || "基础数据尚未加载完成";
  if (store.typicalCurveSourceError) return store.typicalCurveSourceError;
```

- [ ] **Step 8: 测算池提示**

在 `frontend-code/src/pages/SigningGuidancePage/components/ResultPanel.vue` 的 `poolHint` 中，把：

```js
  if (store.loading) return "基础数据加载中";
```

替换为：

```js
  if (store.loading) return "基础数据加载中";
  if (store.typicalCurveSourceError) return store.typicalCurveSourceError;
```

- [ ] **Step 9: 构建**

```bash
cd /Users/guansiyu/Desktop/frontend-code
export PATH="$HOME/.nvm/versions/node/v20.18.2/bin:$PATH"
npm run build
```

Expected: 构建成功。

- [ ] **Step 10: 模拟失效并检查**

把无效来源直接写入配置（绕过保存校验，仅用于本地验证）：

```bash
cd /Users/guansiyu/Desktop/backend-code
export PATH="$HOME/.nvm/versions/node/v20.18.2/bin:$PATH"
node - <<'NODE'
require("dotenv").config();
const db = require("./config/db");
const Config = require("./models/SigningGuidanceConfig");
(async () => {
    await Config.upsert("typical_curve_source", { year: 2026, curve_type: "cent" }, 2);
    console.log("set invalid source");
    await db.end();
})();
NODE
```

刷新签约指导页，Expected:
- 顶部出现红色阻断提示；
- 结果区不展示测算结果，阻断表出现“月度典型曲线来源不可用/不完整”的原因；
- “计算每家最优曲线”按钮提示该原因。

验证完成后恢复：

```bash
cd /Users/guansiyu/Desktop/backend-code
export PATH="$HOME/.nvm/versions/node/v20.18.2/bin:$PATH"
node - <<'NODE'
require("dotenv").config();
const db = require("./config/db");
const Config = require("./models/SigningGuidanceConfig");
(async () => {
    await Config.upsert("typical_curve_source", { year: 2027, curve_type: "cent" }, 2);
    console.log("restored 2027 cent");
    await db.end();
})();
NODE
```

---

## Task 6：清理旧后端接口与 Excel 解析

**Files:**
- Modify: `backend-code/routes/signingGuidance.js`
- Delete: `backend-code/services/monthlyTypicalCurveExcel.js`
- Delete: `frontend-code/docs/templates/月度典型曲线_2026.xlsx`
- Delete: `frontend-code/docs/templates/月度典型曲线_2027.xlsx`

- [ ] **Step 1: 删除旧导入**

在 `backend-code/routes/signingGuidance.js` 顶部删除：

```js
const path = require("path");
const xlsx = require("node-xlsx");
const { parseWorkbook: parseTypicalCurveWorkbook } = require("../services/monthlyTypicalCurveExcel");
const { handleUpload, MAX_FILE_SIZE, ALLOWED_EXTENSIONS } = require("../middlewares/marketRatioUpload");
```

注意：`parseCurve`、`CURVE_HOURS`、`readYearParam`、`resolveDefaultYear` 仍被年度基准曲线使用，必须保留。

- [ ] **Step 2: 删除旧函数**

删除两个完整函数：

1. `async function readTypicalCurve(year, companyId) { ... }` 整个函数；
2. `async function parseCurveUpload(req) { ... }` 整个函数。

两者之间的 `async function resolveDefaultYear(companyId) { ... }` 必须保留，年度基准曲线接口还在使用它。

- [ ] **Step 3: 删除 4 个旧接口**

删除从下面这一行开始：

```js
router.get("/config/typical-curve", async (req, res, next) => {
```

到下面这个路由处理函数结束的整段：

```js
router.post("/config/typical-curve/import", handleUpload, async (req, res, next) => {
```

这一段是连续的 4 个路由（`/config/typical-curve`、`/template`、`/preview`、`/import`）。删除后，紧接着的代码应是注释 `// 年度基准分时比例曲线`。

- [ ] **Step 4: 删除 Excel 解析服务**

```bash
rm /Users/guansiyu/Desktop/backend-code/services/monthlyTypicalCurveExcel.js
```

- [ ] **Step 5: 删除旧模板文件**

```bash
rm -f /Users/guansiyu/Desktop/frontend-code/docs/templates/月度典型曲线_2026.xlsx
rm -f /Users/guansiyu/Desktop/frontend-code/docs/templates/月度典型曲线_2027.xlsx
```

- [ ] **Step 6: 确认无残留**

```bash
cd /Users/guansiyu/Desktop/backend-code
grep -R "monthlyTypicalCurveExcel\|parseTypicalCurveWorkbook\|parseCurveUpload\|readTypicalCurve\|/config/typical-curve\"" . --exclude-dir=node_modules || true
```

Expected: 无输出（新的 `/config/typical-curve-source` 不匹配该搜索）。

再检查旧字段读取：

```bash
cd /Users/guansiyu/Desktop/backend-code
grep -R "typical_curve" services routes --exclude-dir=node_modules
```

Expected: 只允许出现在：
- `services/monthlyPriceSource.js` 的派生赋值；
- `services/typicalCurveSource.js`；
- `services/signingPeakValleySummary.js` 的注释/读取 `item.typical_curve`。

- [ ] **Step 7: 运行后端测试**

```bash
cd /Users/guansiyu/Desktop/backend-code
export PATH="$HOME/.nvm/versions/node/v20.18.2/bin:$PATH"
npm test
node --test tests/typicalCurveSource.test.js
```

Expected: 原有测试通过，新增测试通过。

---

## Task 7：最终验证与交付

**Files:**
- 无新增文件；执行验证命令。

- [ ] **Step 1: 后端回归**

```bash
cd /Users/guansiyu/Desktop/backend-code
export PATH="$HOME/.nvm/versions/node/v20.18.2/bin:$PATH"
npm test
node --test tests/typicalCurveSource.test.js
```

Expected: 全部 PASS。

- [ ] **Step 2: 前端构建**

```bash
cd /Users/guansiyu/Desktop/frontend-code
export PATH="$HOME/.nvm/versions/node/v20.18.2/bin:$PATH"
npm run build
```

Expected: 构建成功。

- [ ] **Step 3: 验收矩阵**

逐项确认：

| # | 场景 | 预期 |
|---|---|---|
| 1 | GET 来源选项 | 2026 只有 BIL 完整；2027 CENT 完整 |
| 2 | PUT 2026 CENT | 400 `TYPICAL_CURVE_SOURCE_INVALID` |
| 3 | PUT 2027 CENT | 成功，GET 回读一致 |
| 4 | 月度电价接口 | 每月 `typical_curve` 长度 24、合计约 24 |
| 5 | 市场曲线页“月度视图”对比 | 同月 24 点数值一致 |
| 6 | 无效来源 | 签约指导顶部红色阻断，结果区不出数 |
| 7 | 月度电价页 | 来源无效时仍正常展示 |
| 8 | 参数配置页 | 旧上传卡片消失，新联动下拉可用 |
| 9 | 月度电量权重 | 仍可正常读取/保存，未受影响 |
| 10 | A/B 公司 | 各自保存的选择互不覆盖 |

- [ ] **Step 4: 数据库说明**

本改造不需要新增表或字段。**不要删除 `market_monthly_param` 表**，它还存月度电量权重。代码上线稳定后，可选执行（不可回滚，执行前先备份）：

```sql
ALTER TABLE market_monthly_param DROP COLUMN typical_curve;
```

- [ ] **Step 5: 汇总改动（不提交）**

```bash
cd /Users/guansiyu/Desktop/backend-code
git status --short
cd /Users/guansiyu/Desktop/frontend-code
git status --short
```

---

## 计划自检

- **Spec 覆盖：** 选择器、后端派生、接口字段、失效阻断、旧代码清理、数据库说明、测试与验收均已覆盖。
- **无占位符：** 所有新增/修改代码均给出完整内容；删除项给出明确范围。
- **类型一致：** 后端与前端统一使用 `curve_type`（`bil`/`cent`）；月度字段统一为 `typical_curve`；来源状态统一为 `typical_curve_source`。
- **不提交：** 按用户要求，所有任务均不执行 git commit/push。
