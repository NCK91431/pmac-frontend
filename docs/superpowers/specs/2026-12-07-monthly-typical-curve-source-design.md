# 月度典型曲线来源改造设计

- 日期：2026-12-07
- 状态：待评审
- 涉及模块：参数配置页、27 年签约指导、月度电价（仅接口兼容）

## 1. 背景

当前“参数配置页 → 月度典型曲线”要求用户手工导入 12 个月 × 24 点的月度曲线，保存到 `market_monthly_param.typical_curve`。签约指导在以下场景使用它：

- 月度集中电量的逐时分摊（`signingPeakValleySummary` 的 `offMap`）；
- BIL/CENT 逐日比例曲线缺失或不完整时的整客户兜底；
- 保证金/成本曲线图的月度分解。

业务确认：这条月度曲线不再手工录入，改为由用户在参数配置页通过联动下拉选择“年份 + 曲线类型”，系统再按用户选中的来源，从市场曲线页已导入的逐日比例曲线聚合出 12×24 月度曲线。手工录入既重复，也容易与市场曲线口径不一致。

## 2. 目标

1. 删除参数配置页“月度典型曲线”的录入、下载、预览入口。
2. 新增“年份 + 曲线类型”联动下拉选择器：先选年份，再选该年份可用的曲线类型（统调分时 BIL / 市场用户分时 CENT）。
3. 所有原使用月度典型曲线的计算，改为使用所选逐日比例曲线聚合出的 12×24 月度曲线。
4. 只展示、只允许选择该年份实际全年完整的曲线类型。
5. 所选来源失效时阻止签约指导测算，并明确提示重新选择。
6. 清理旧的前端卡片、后端接口和 Excel 解析代码。

## 3. 非目标

- 不改变签约成本主路径的 BIL/CENT 取数逻辑；本改造只替换“月度典型曲线”这一个输入。
- 不改变市场曲线页的导入、预览、月度视图功能。
- 不删除 `market_monthly_param` 表；该表仍存月度电量权重。
- 不做历史月度典型曲线的数据迁移；旧数据不再读取。

## 4. 已确认决策

| 决策 | 结论 |
|---|---|
| 选择器作用范围 | 只影响月度典型曲线；主成本路径不变 |
| 可选条件 | 该年份该类型必须全年完整（365/365，闰年 366/366） |
| 旧数据/接口 | 前端移除干净，后端旧代码和旧接口删干净；表保留 |
| 来源失效 | 阻止测算，提示到参数配置页重新选择 |
| 派生位置 | 后端统一派生，继续通过 `typical_curve` 字段返回 |
| 默认选择 | 2027 年 + 市场用户（CENT）；不可用时视为未配置 |

## 5. 关键现状与代码位置

| 环节 | 位置 |
|---|---|
| 录入卡片 | `frontend-code/src/pages/MarketConfigPage/components/TypicalCurveCard.vue` |
| 旧接口 | `backend-code/routes/signingGuidance.js` 中 `/config/typical-curve*` |
| Excel 解析 | `backend-code/services/monthlyTypicalCurveExcel.js` |
| 旧存储读取 | `backend-code/services/monthlyPriceSource.js` 的 `loadMonthlyParam` |
| 月度接口拼装 | `backend-code/services/monthlyPriceSource.js` 的 `getMonthlyPriceRange` |
| 主要消费 | `backend-code/services/signingPeakValleySummary.js`、`frontend-code/src/utils/signingGuidanceEngine.js`、`MarginCurveChart.vue` |
| 市场逐日曲线 | `backend-code/models/MarketRatioCurve.js` 的 `listByYear`、`status` |
| 月度聚合参考算法 | `frontend-code/src/utils/marketCurveEngine.js` 的 `buildMonthlyCurves` |

## 6. 设计

### 6.1 配置模型

在 `signing_guidance_config` 新增配置键 `typical_curve_source`，按公司隔离：

```json
{ "year": 2027, "curve_type": "cent" }
```

- 使用现有 `SigningGuidanceConfig.getByKey(key, companyId)` / `upsert(key, value, companyId)`。
- `curve_type` 取值仅允许 `bil`（统调分时）与 `cent`（市场用户分时）。
- 默认值：`{ "year": 2027, "curve_type": "cent" }`。
- 未保存过配置时，若默认组合全年完整则按默认值取数，并标记 `is_default: true`；默认组合也不完整时视为未配置。
- 已保存但当前不完整时，不回退到默认值，直接判定失效并阻断测算。
- 该选择与签约参数的 `baseYear` 相互独立：只决定月度典型曲线的来源，不改变测算基准年。

### 6.2 后端服务

新增 `backend-code/services/typicalCurveSource.js`：

| 方法 | 职责 |
|---|---|
| `listOptions()` | 取 `market_ratio_curve` 中出现的年份，对每个年份分别查询 BIL/CENT 的 `status`，返回天数、应到天数、是否完整 |
| `resolveSource(companyId)` | 读取配置；缺省时尝试默认值；返回选择、是否完整、是否默认、失败原因 |
| `buildMonthlyCurves(days)` | 与前端 `buildMonthlyCurves` 完全一致：按自然月把逐日占比按小时求和，再归一化到 24 点合计 24；无数据月份返回 `null` |
| `getMonthlyCurves(year, curveType)` | `MarketRatioCurve.listByYear(year, curveType)` 后调用 `buildMonthlyCurves` |

注意：这里使用 `listByYear`，不使用 `listForSigningYear`。选择器指定的是实际年份（例如 2027 CENT），必须按该年原始数据聚合，不能做“次年映射”。

### 6.3 新增接口

均挂在 `routes/signingGuidance.js`，已有 `verifyToken + requireCompany`。

#### GET `/api/signing-guidance/config/typical-curve-source`

响应：

```json
{
  "success": true,
  "data": {
    "selected": { "year": 2027, "curve_type": "cent", "days": 365, "expected_days": 365, "complete": true, "is_default": true },
    "options": [
      { "year": 2027, "curve_type": "cent", "days": 365, "expected_days": 365, "complete": true },
      { "year": 2027, "curve_type": "bil", "days": 0, "expected_days": 365, "complete": false },
      { "year": 2026, "curve_type": "bil", "days": 365, "expected_days": 365, "complete": true },
      { "year": 2026, "curve_type": "cent", "days": 0, "expected_days": 365, "complete": false }
    ],
    "default": { "year": 2027, "curve_type": "cent" },
    "valid": true,
    "reason": null
  }
}
```

#### PUT `/api/signing-guidance/config/typical-curve-source`

请求：

```json
{ "year": 2027, "curve_type": "cent" }
```

校验：

- `year` 为 2000~2100 的整数；
- `curve_type` 为 `bil` 或 `cent`；
- 该组合 `complete === true`。

失败返回 400，`code = "TYPICAL_CURVE_SOURCE_INVALID"`，不保存。成功返回与 GET 相同结构。

### 6.4 月度电价接口改造

`monthlyPriceSource.getMonthlyPriceRange`：

1. `loadMonthlyParam` 不再查询 `typical_curve`，只保留 `month_weight`；
2. 调用 `resolveSource(companyId)` 与 `getMonthlyCurves(source.year, source.curve_type)`；
3. 每个返回月份的 `typical_curve` 改为 `monthlyCurves[month - 1]`；来源无效时为 `null`；
4. 响应新增：

```json
"typical_curve_source": {
  "year": 2027,
  "curve_type": "cent",
  "complete": true,
  "valid": true,
  "reason": null,
  "is_default": true
}
```

因为字段名仍是 `typical_curve`，`signingPeakValleySummary`、前端 `signingGuidanceEngine`、`MarginCurveChart` 的计算代码不需要改，只换数据来源。

来源未配置或失效时，`typical_curve_source` 返回：

```json
{ "year": null, "curve_type": null, "complete": false, "valid": false, "reason": "未配置月度曲线来源", "is_default": false }
```

月度电价页同样调用该接口，但不读取 `typical_curve` 和 `typical_curve_source`，因此不受阻断影响。

### 6.5 前端页面

将 `MarketConfigPage` 中的 `<TypicalCurveCard />` 替换为 `TypicalCurveSourceCard.vue`，交互是一个联动下拉选择框，由用户自己选择：

- 年份下拉：来自 `options` 中出现过的年份，倒序；
- 类型下拉：统调分时（BIL）、市场用户分时（CENT），选项随年份联动；
- 默认预选 2027 年 + 市场用户（CENT），用户可以改成其它完整组合；
- 不完整/未导入的选项禁用，并显示 `x/365 天`；例如 2026 只有 BIL 完整时，2026 CENT 置灰；
- 切换年份后，如果当前类型在新年份不完整，自动切换到该年份可选的类型；两者都不可选时清空并提示；
- 保存按钮调用 PUT；保存后以用户选择为准，只有从未保存过时才使用默认值；
- 只读预览：把所选来源派生出的 12×24 月度曲线展示出来，便于确认口径；
- 顶部说明改为“本公司配置”，不再使用“全局配置”。

签约指导页：

- store 增加 `typicalCurveSource`，从月度接口响应的 `typical_curve_source` 写入；
- 当 `valid === false` 时，页面显示阻断提示（如“所选 2027 市场用户分时曲线不完整（320/365），请到参数配置页重新选择”），并禁用测算按钮/结果区；
- 在来源状态加载完成前不自动测算，避免先用空曲线算出结果；
- 不静默使用 24 小时均匀曲线。

### 6.6 清理清单

后端删除：

- `routes/signingGuidance.js` 中：
  - `GET /config/typical-curve`
  - `GET /config/typical-curve/template`
  - `POST /config/typical-curve/preview`
  - `POST /config/typical-curve/import`
  - `readTypicalCurve`，以及该文件内仅为月度典型曲线服务的 `parseCurve`、`xlsx`/`path` 导入（若不再使用）
  - 注意：`monthlyPriceSource.js` 里的 `parseCurve` 仍被 `loadBaseCurve` 使用，必须保留
- `services/monthlyTypicalCurveExcel.js`
- `monthlyPriceSource.js` 中对 `market_monthly_param.typical_curve` 的读取
- `signingPeakValleySummary.js` 中“来自 market_monthly_param”的注释更新

注意：`monthlyPriceSource.js` 的 `parseCurve` 仍被 `loadBaseCurve` 使用，不能删。

前端删除：

- `TypicalCurveCard.vue`
- `MarketConfigPage/index.vue` 中的引用
- `MarketConfigPage/api.js` 中月度典型曲线的读取、模板、预览、导入方法
- `docs/templates/月度典型曲线_2026.xlsx`、`docs/templates/月度典型曲线_2027.xlsx`（可选）

### 6.7 数据库

- 本改造不需要新增表或字段；选择项写入 `signing_guidance_config`。
- **不要删除 `market_monthly_param` 表**，它还存月度电量权重，月度权重卡片和月度电价页都在使用。
- 代码上线稳定后，可由用户手动执行（可选，不可回滚）：

```sql
ALTER TABLE market_monthly_param DROP COLUMN typical_curve;
```

## 7. 数据流

```text
市场曲线页导入逐日占比
        ↓
market_ratio_curve（全局共享）
        ↓
参数配置页选择 year + curve_type（按公司保存到 signing_guidance_config）
        ↓
后端 typicalCurveSource 按自然月聚合 → 12×24 月度曲线
        ↓
/monthly/range 的 typical_curve 字段
        ↓
签约指导：月度集中分摊、逐日缺失兜底、保证金曲线图
```

## 8. 错误处理

| 场景 | 行为 |
|---|---|
| 保存时组合不完整 | 400 `TYPICAL_CURVE_SOURCE_INVALID`，提示天数不足，不保存 |
| 未保存且默认组合不完整 | `valid=false`，签约指导阻断，提示重新选择 |
| 已保存来源后来被删除/不完整 | `valid=false`，`typical_curve=null`，签约指导阻断 |
| 月度电价页 | 忽略来源状态，照常返回月度价格 |
| 某月无聚合数据 | 该月 `typical_curve=null`（全年完整的来源不会出现） |

## 9. 测试与验收

后端：

- `buildMonthlyCurves` 单测：给定一个月逐日数据，输出 24 点且合计 24；无数据月份为 `null`。
- `listOptions`：2026 只有 BIL 完整、2027 CENT 完整时，返回的 `complete` 正确。
- PUT 非法组合返回 400；合法组合保存成功并可读回。
- `/monthly/range`：选中 2027 CENT 时，逐月 `typical_curve` 与市场曲线页“月度视图”一致；无效来源时 `valid=false` 且 `typical_curve=null`。

前端：

- 参数配置页不出现月度典型曲线上传/下载；新卡片只允许选择完整组合。
- 2026 CENT 置灰，2027 CENT 可选。
- 无效来源时签约指导页阻断并提示；月度电价页正常。
- A/B 两家公司分别选择，互不影响。
- `npm run build` 通过。

## 10. 风险与回滚

- 旧的手工 2026 月度曲线不再生效，月度集中分摊结果会变化；这是预期行为。
- 选择项按公司保存，市场曲线全局共享；A 公司改选择不影响 B 公司。
- 回滚方式：恢复旧卡片和旧接口，并继续读取 `market_monthly_param.typical_curve`；因此删除该列前应确认不再需要回滚。

## 11. 文件清单

新增：

- `backend-code/services/typicalCurveSource.js`
- `frontend-code/src/pages/MarketConfigPage/components/TypicalCurveSourceCard.vue`
- 本设计文档

修改：

- `backend-code/routes/signingGuidance.js`
- `backend-code/services/monthlyPriceSource.js`
- `backend-code/services/signingPeakValleySummary.js`（仅注释）
- `frontend-code/src/pages/MarketConfigPage/index.vue`
- `frontend-code/src/pages/MarketConfigPage/api.js`
- `frontend-code/src/store/signingGuidance.js`
- 签约指导页对应组件（阻断提示）

删除：

- `backend-code/services/monthlyTypicalCurveExcel.js`
- `frontend-code/src/pages/MarketConfigPage/components/TypicalCurveCard.vue`
- `docs/templates/月度典型曲线_2026.xlsx`、`_2027.xlsx`（可选）

数据库：

- 不新增表/字段；可选删除 `market_monthly_param.typical_curve` 列。
