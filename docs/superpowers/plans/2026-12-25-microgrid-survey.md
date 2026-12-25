# 工商业微电网优化试用调查问卷 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在「微电网服务」下新增公开的《工商业微电网优化试用调查问卷》页面，单表存储答案并支持「我的提交」与内部「全部记录」。

**Architecture:** 后端新增 `POST/GET /api/microgrid-survey` 系列接口（可选登录 + 微信网页授权票据），前端新增 `/microgrid-survey` 页面（问卷表单 + 我的记录 + 内部全部记录），侧栏与 `/microgrid` 导航卡提供入口。

**Tech Stack:** Vue 3 + Element Plus + vue-router；Express + mysql2；node:test。

**Spec:** `docs/superpowers/specs/2026-12-25-microgrid-survey-design.md`（frontend-code 仓库）

---

## 文件结构

后端（backend-code）：
- Create: `scripts/migrations/2026-12-25-microgrid-survey.sql` — 建表语句
- Create: `services/microgridSurveyValidate.js` — 纯函数校验/归一化
- Create: `services/wechatOAuth.js` — 网页授权 code 换身份
- Create: `models/MicrogridSurvey.js` — 单表 CRUD/查询
- Create: `routes/microgridSurvey.js` — 接口路由
- Modify: `app.js` — 挂载路由
- Test: `tests/microgridSurveyValidate.test.js`

前端（frontend-code）：
- Create: `src/pages/MicrogridSurveyPage/api.js`
- Create: `src/pages/MicrogridSurveyPage/identity.js`
- Create: `src/pages/MicrogridSurveyPage/ChoiceGroup.vue`
- Create: `src/pages/MicrogridSurveyPage/SurveyForm.vue`
- Create: `src/pages/MicrogridSurveyPage/RecordsTable.vue`
- Create: `src/pages/MicrogridSurveyPage/index.vue`
- Modify: `src/router/index.js` — 路由 + 侧栏子项
- Modify: `src/pages/MicrogridPage/index.vue` — 导航卡

---

## Task 1: 校验纯函数（TDD）

**Files:**
- Create: `backend-code/services/microgridSurveyValidate.js`
- Test: `backend-code/tests/microgridSurveyValidate.test.js`

- [ ] Step 1: 先写测试，覆盖必填、枚举、光伏联动、Q7 多选

```js
const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizeSurveyInput } = require("../services/microgridSurveyValidate");

const base = {
    park_name: "某某工业园", city: "深圳市", storage_kwh: "1000", pv_kwp: "500",
    q1_storage_status: "running", q2_investor_same: "same", q3_dispatch_mode: "fixed",
    q4_pv_surplus: "often", q5_pv_export: "allowed_high", q6_demand_billing: "demand_peak",
    q7_beneficiary: ["owner", "shared"], q8_dispatch_right: "has_open", q9_pilot_cooperation: "can_arrange",
    contact_name: "张三", contact_phone: "13800000000", respondent_role: "owner",
};

test("完整问卷通过并归一化数值", () => {
    const { ok, value, errors } = normalizeSurveyInput(base);
    assert.equal(ok, true, JSON.stringify(errors));
    assert.equal(value.storage_kwh, 1000);
    assert.equal(value.pv_kwp, 500);
    assert.deepEqual(value.q7_beneficiary, ["owner", "shared"]);
});

test("缺必填项返回错误", () => {
    const { ok, errors } = normalizeSurveyInput({ ...base, park_name: " ", contact_phone: "" });
    assert.equal(ok, false);
    assert.ok(errors.some((e) => e.includes("park_name")));
    assert.ok(errors.some((e) => e.includes("contact_phone")));
});

test("枚举值非法返回错误", () => {
    const { ok } = normalizeSurveyInput({ ...base, q1_storage_status: "unknown" });
    assert.equal(ok, false);
});

test("无光伏时强制 q4=no_pv 且清空 q5", () => {
    const { ok, value } = normalizeSurveyInput({ ...base, pv_kwp: 0, q4_pv_surplus: "often", q5_pv_export: "allowed_high" });
    assert.equal(ok, true);
    assert.equal(value.q4_pv_surplus, "no_pv");
    assert.equal(value.q5_pv_export, null);
});

test("有光伏时 q4 不能为 no_pv", () => {
    const { ok } = normalizeSurveyInput({ ...base, q4_pv_surplus: "no_pv" });
    assert.equal(ok, false);
});

test("Q7 至少选一项且去重", () => {
    assert.equal(normalizeSurveyInput({ ...base, q7_beneficiary: [] }).ok, false);
    const { value } = normalizeSurveyInput({ ...base, q7_beneficiary: ["owner", "owner", "shared"] });
    assert.deepEqual(value.q7_beneficiary, ["owner", "shared"]);
});
```

- [ ] Step 2: 运行测试确认失败

Run: `cd backend-code && node --test tests/microgridSurveyValidate.test.js`
Expected: FAIL（模块不存在）

- [ ] Step 3: 实现校验函数

实现要点：
- `OPTIONS` 白名单：q1 `running|paused|building`，q2 `same|different|no_pv`，q3 `fixed|fixed_manual|auto_forecast`，q4 `often|occasionally|none|no_pv`，q5 `allowed_high|allowed_low|not_allowed`，q6 `demand_peak|demand_flat|capacity`，q8 `has_open|has_no_open|none`，q9 `can_arrange|need_coordinate|not_now`，role `owner|investor|ops`。
- `BENEFICIARY = ["owner","investor_storage","investor_pv","shared"]`。
- 文本去空格并截断；`storage_kwh`/`pv_kwp` 转 Number，`pv_kwp` 缺省 0，负数或非数字报错。
- `pv_kwp === 0` → `q4_pv_surplus = "no_pv"`、`q5_pv_export = null`；`pv_kwp > 0` 时 q4 必填且不能为 `no_pv`，q5 必填。
- `q7_beneficiary` 接受数组或 JSON 字符串，去重、至少 1 项、均在白名单。
- 返回 `{ ok, errors, value }`，`errors` 为字段错误字符串数组。

- [ ] Step 4: 运行测试确认通过

Run: `cd backend-code && node --test tests/microgridSurveyValidate.test.js`
Expected: PASS（6 tests）

---

## Task 2: 建表迁移 SQL

**Files:** Create: `backend-code/scripts/migrations/2026-12-25-microgrid-survey.sql`

- [ ] Step 1: 写 `CREATE TABLE IF NOT EXISTS microgrid_survey`，字段与 spec 第 2 节完全一致（含 q7 JSON、4 个索引、utf8mb4、字段注释）。
- [ ] Step 2: 同步把 SQL 原文发给用户（最终交付时）。

---

## Task 3: 模型

**Files:** Create: `backend-code/models/MicrogridSurvey.js`

- [ ] Step 1: `create(data)` 插入并返回 insertId；列名与 SQL 对齐，`q7_beneficiary` 用 `JSON.stringify`。
- [ ] Step 2: `findById(id)` 返回行并把 `q7_beneficiary` 解析为数组。
- [ ] Step 3: `listMine({ userId, openid, clientId, page, pageSize })`：按 `user_id` / `wx_openid` / `client_id` 三条件 OR 查询；无任一身份直接返回空列表；返回 `{ total, items }`。
- [ ] Step 4: `listAll({ page, pageSize, keyword, city })`：`park_name/city/contact_name` LIKE，`city` 精确匹配，按 `created_at DESC, id DESC`；返回 `{ total, items }`。

---

## Task 4: 微信授权服务

**Files:** Create: `backend-code/services/wechatOAuth.js`

- [ ] Step 1: `getOAuthConfig()` 读取 `WECHAT_OAUTH_APP_ID || WECHAT_APP_ID` 与 `WECHAT_OAUTH_APP_SECRET || WECHAT_APP_SECRET`，缺失返回 null。
- [ ] Step 2: `buildAuthorizeUrl(redirectUri)`：`https://open.weixin.qq.com/connect/oauth2/authorize?appid=...&redirect_uri=...&response_type=code&scope=snsapi_userinfo&state=mg_survey#wechat_redirect`。
- [ ] Step 3: `exchangeCode(code)`：调 `sns/oauth2/access_token`，再调 `sns/userinfo`，返回 `{ openid, unionid, nickname, avatar }`；`errcode` 非 0 抛错；未配置抛 `WECHAT_OAUTH_NOT_CONFIGURED`。

---

## Task 5: 路由与挂载

**Files:** Create: `backend-code/routes/microgridSurvey.js`；Modify: `backend-code/app.js`

- [ ] Step 1: `optionalAuth`：无 token 直接 next；有 token 时 `jwt.verify` + `User.findById`，失败按匿名放行。
- [ ] Step 2: `POST /`：`normalizeSurveyInput` → 400 返回 `{ success:false, error:"参数校验失败", details }`；`client_id` 缺省用 `crypto.randomUUID()`；`wx_ticket` 用 `jwt.verify(ticket, JWT_SECRET)` 解出微信身份（失败忽略）；`user_id` 只取 `req.user.id`；写 `ip`（`x-forwarded-for` 首段）与 `user_agent` 截断 255；返回 `{ success:true, data:{ id, client_id } }`。
- [ ] Step 3: `GET /mine`：从 query 取 `client_id`/`wx_ticket`，与 `req.user` 合并身份，调用 `listMine`，分页默认 1/10、上限 50。
- [ ] Step 4: `GET /:id`：仅本人（user/openid/client_id 任一匹配）或 `req.user.role === "internal"`；否则 403。
- [ ] Step 5: `GET /`：无 token 或非 internal → 403；支持 `keyword`、`city`、`page`、`pageSize`。
- [ ] Step 6: `GET /wechat/authorize-url?redirect=`：校验 redirect 为 http/https 且 host 属于白名单（`energyun.com.cn`、`pmac.leyi.host`、`trinapower.leyi.host`、`localhost`）；未配置返回 501。
- [ ] Step 7: `POST /wechat/exchange`：`code` 换身份后签发 `wx_ticket = jwt.sign({ wx_openid, wx_unionid, wx_nickname, wx_avatar }, JWT_SECRET, { expiresIn: "7d" })`，返回 `{ success:true, data:{ wx_ticket, openid, nickname, avatar } }`。
- [ ] Step 8: 路由声明顺序：`/mine`、`/wechat/*` 必须在 `/:id` 之前。
- [ ] Step 9: `app.js` 挂载 `app.use("/api/microgrid-survey", microgridSurveyRouter);`

---

## Task 6: 前端身份与接口

**Files:** Create: `src/pages/MicrogridSurveyPage/api.js`、`identity.js`

- [ ] Step 1: `api.js` 封装 6 个接口（提交、我的、详情、全部、授权链接、code 交换），统一 `request`。
- [ ] Step 2: `identity.js`：
  - `getClientId()`：`localStorage.mg_survey_client_id`，无则 `crypto.randomUUID()`。
  - `isWechatBrowser()`：`/MicroMessenger/i.test(navigator.userAgent)`。
  - `getWxIdentity()/saveWxIdentity()/clearWxIdentity()`：存 `{ wx_ticket, openid, nickname, avatar }`。
  - `identityParams()`：返回 `{ client_id, wx_ticket? }`，供查询与提交使用。
  - `handleWechatCallback()`：URL 含 `code` 且 `state=mg_survey` → `exchangeWechatCode`，成功保存身份，最后用 `history.replaceState` 去掉 `code/state`；返回是否处理过。
  - `startWechatOAuth()`：请求授权链接并 `location.href = url`；接口 501 时返回 false。

---

## Task 7: 问卷表单

**Files:** Create: `src/pages/MicrogridSurveyPage/ChoiceGroup.vue`、`SurveyForm.vue`

- [ ] Step 1: `ChoiceGroup`：props `modelValue`、`options[{value,label,hint}]`、`multiple`、`columns`；`el-checkbox-group` / `el-radio-group` 卡片样式，emit `update:modelValue`。
- [ ] Step 2: `SurveyForm` 基础信息：园区/企业名称、所在城市、储能容量 kWh、光伏容量 kWp（提示无光伏填 0）。
- [ ] Step 3: 三组题目按 Word 原文文案渲染，Q1-Q9 使用枚举码；Q4/Q5 加「有光伏填」标记。
- [ ] Step 4: 光伏联动：`pv_kwp <= 0` 时 q4 置 `no_pv`、q5 置空并禁用/隐藏 Q4/Q5；重新填光伏容量后恢复可选。
- [ ] Step 5: 填写人：姓名/电话或微信、身份三选一；底部温馨提示原文。
- [ ] Step 6: 提交前前端校验缺失项并提示；调用 `submitSurvey({...form, ...identityParams()})`；成功展示成功态（可再填一份 / 查看我的提交）。
- [ ] Step 7: 提交按钮 loading、错误用 `ElMessage.error`。

---

## Task 8: 记录列表与页面

**Files:** Create: `src/pages/MicrogridSurveyPage/RecordsTable.vue`、`index.vue`

- [ ] Step 1: `RecordsTable`：props `mode: "mine" | "all"`、`showFilters`；内部自己请求分页数据；列：园区、城市、储能/光伏、填写人、提交时间、操作（详情）；`mode=all` 时顶部关键字/城市筛选。
- [ ] Step 2: 详情抽屉：展示基础信息、Q1-Q9 文案答案（枚举码映射中文）、Q7 多选、填写人、提交时间、身份来源（登录用户/微信/匿名）。
- [ ] Step 3: `index.vue`：`PageHeader` + 顶部说明；`el-tabs`：填写问卷 / 我的提交 / 全部记录（`userInfo.role === "internal"`）。
- [ ] Step 4: 页面 `onMounted`：先 `handleWechatCallback()`，再在微信内无身份且本会话未尝试过时 `startWechatOAuth()`；失败提示「未获取微信身份，仍可匿名提交」。
- [ ] Step 5: 提交成功后切换到「我的提交」并刷新。

---

## Task 9: 路由与入口

**Files:** Modify: `src/router/index.js`、`src/pages/MicrogridPage/index.vue`

- [ ] Step 1: 新增路由 `/microgrid-survey`，name `MicrogridSurvey`，无 `permission`，breadcrumb「优化试用调查」。
- [ ] Step 2: `sidebarMenuConfig.microgrid_service.children` 增加 `{ title: "优化试用调查", route: "/microgrid-survey" }`（模块仍 internal，仅内部可见入口）。
- [ ] Step 3: `MicrogridPage` 的 `navCards` 增加一张「优化试用调查」卡片；`.nav-cards` 改为 7 列并在 1200/992/768 断点保持现有响应式。

---

## Task 10: 验证

- [ ] Step 1: `cd backend-code && node --test tests/microgridSurveyValidate.test.js` → PASS。
- [ ] Step 2: 启动后端（若本地 DB 可用）`curl -X POST http://localhost:5000/api/microgrid-survey -H 'Content-Type: application/json' -d '{}'` → 400 且带 details。
- [ ] Step 3: `cd frontend-code && npm run build` → 成功。
- [ ] Step 4: `npm run dev` 打开 `/microgrid-survey`：必填校验、无光伏隐藏 Q5、提交成功、我的提交列表可见。
- [ ] Step 5: 把建表 SQL 贴给用户。

---

## Self-Review

- spec 覆盖：单表字段/索引（Task 2/3）、公开提交与三类身份（Task 5/6）、微信授权与降级（Task 4/5/6/8）、我的记录与内部全部记录（Task 8）、入口（Task 9）、验证（Task 10）。无遗漏。
- 类型一致性：`q7_beneficiary` 全链路为数组；`wx_ticket` 为 JWT 字符串；`client_id` 字符串。
- 无占位符：所有任务均列出文件与具体行为；前端组件按契约实现。
