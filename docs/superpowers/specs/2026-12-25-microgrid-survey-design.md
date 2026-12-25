# 工商业微电网优化试用调查问卷 · 设计说明

日期：2026-12-25
来源需求：`新需求文档/微电网调查问卷/工商业微电网优化试用调查问卷.docx`
落地位置：前端 `src/pages/MicrogridSurveyPage/`，路由 `/microgrid-survey`；后端 `routes/microgridSurvey.js`，挂载 `/api/microgrid-survey`。

## 1. 目标与范围

- 把 Word 版《工商业微电网优化试用调查问卷》做成可在线勾选提交的页面，一园区一表。
- 主入口：侧栏「微电网服务」新增「优化试用调查」；`/microgrid` 首页导航卡新增一张。
- 公开访问（免登录），支持三种身份：
  - 网页端已登录：记录 `user_id`。
  - 微信内打开：走公众号网页授权（snsapi_userinfo），记录 `openid`/昵称/头像。
  - 未登录网页端：仅记录浏览器 `client_id`，不影响提交。
- 提交人可查看「我的提交」；`internal` 角色可查看全部记录并筛选。
- 单表存储，不引入新依赖，不自动建表（迁移脚本人工执行，与既有口径一致）。

## 2. 数据模型

表：`microgrid_survey`（一园区一表，允许同身份多条）。

| 列 | 类型 | 说明 |
|---|---|---|
| id | BIGINT UNSIGNED PK AI | |
| user_id | BIGINT UNSIGNED NULL | 登录用户 ID |
| client_id | VARCHAR(64) NOT NULL | 浏览器匿名标识（localStorage） |
| wx_openid | VARCHAR(64) NULL | 微信网页授权 openid |
| wx_unionid | VARCHAR(64) NULL | 微信 unionid（有则存） |
| wx_nickname | VARCHAR(64) NULL | 微信昵称 |
| wx_avatar | VARCHAR(512) NULL | 微信头像 URL |
| park_name | VARCHAR(128) NOT NULL | 园区 / 企业名称 |
| city | VARCHAR(64) NOT NULL | 所在城市 |
| storage_kwh | DECIMAL(10,1) NULL | 储能容量 kWh |
| pv_kwp | DECIMAL(10,1) NOT NULL DEFAULT 0 | 光伏容量 kWp，无光伏填 0 |
| q1_storage_status | VARCHAR(16) NOT NULL | running / paused / building |
| q2_investor_same | VARCHAR(16) NOT NULL | same / different / no_pv |
| q3_dispatch_mode | VARCHAR(24) NOT NULL | fixed / fixed_manual / auto_forecast |
| q4_pv_surplus | VARCHAR(16) NULL | often / occasionally / none / no_pv；pv_kwp=0 时为 NULL |
| q5_pv_export | VARCHAR(24) NULL | allowed_high / allowed_low / not_allowed；q4 为无光伏时 NULL |
| q6_demand_billing | VARCHAR(16) NOT NULL | demand_peak / demand_flat / capacity |
| q7_beneficiary | JSON NOT NULL | 多选：owner / investor_storage / investor_pv / shared |
| q8_dispatch_right | VARCHAR(16) NOT NULL | has_open / has_no_open / none |
| q9_pilot_cooperation | VARCHAR(16) NOT NULL | can_arrange / need_coordinate / not_now |
| contact_name | VARCHAR(64) NOT NULL | 填写人及电话/微信 |
| contact_phone | VARCHAR(32) NOT NULL | 联系电话/微信 |
| respondent_role | VARCHAR(16) NOT NULL | owner / investor / ops |
| ip | VARCHAR(64) NULL | 提交 IP |
| user_agent | VARCHAR(255) NULL | UA 摘要 |
| created_at | DATETIME DEFAULT CURRENT_TIMESTAMP | |

索引：`idx_survey_user (user_id)`、`idx_survey_client (client_id)`、`idx_survey_openid (wx_openid)`、`idx_survey_created (created_at)`。

## 3. 后端接口

统一响应 `{ success, data?, error? }`。

| 方法 | 路径 | 鉴权 | 说明 |
|---|---|---|---|
| POST | `/api/microgrid-survey` | 公开，可选 token | 提交问卷；登录用户取 `req.user.id`，body 可带 `client_id`、微信身份字段 |
| GET | `/api/microgrid-survey/mine` | 公开，可选 token | 我的记录；按 user_id → wx_openid → client_id 优先级匹配，分页 |
| GET | `/api/microgrid-survey/:id` | 公开，可选 token | 详情；仅本人或 internal 可见，否则 403 |
| GET | `/api/microgrid-survey` | 仅 internal | 全部记录，分页 + `keyword`（园区/城市/联系人）+ `city` 筛选 |
| GET | `/api/microgrid-survey/wechat/authorize-url` | 公开 | 返回公众号授权链接（`redirect_uri` 由前端传入并校验同源） |
| POST | `/api/microgrid-survey/wechat/exchange` | 公开 | 用 `code` 换身份，返回 `{ wx_ticket, openid, nickname, avatar }`；`wx_ticket` 为后端签发的 JWT，后续提交/查询用它证明微信身份，防止伪造 openid；未配置密钥时返回 501，前端静默降级 |

新增环境变量：`WECHAT_APP_SECRET`（复用 `WECHAT_APP_ID`，也支持 `WECHAT_OAUTH_APP_ID` / `WECHAT_OAUTH_APP_SECRET` 覆盖）；可选 `WECHAT_OAUTH_REDIRECT_BASE`。

后端校验（`services/microgridSurveyValidate.js` 纯函数，便于单测）：
- 必填：`park_name`、`city`、`respondent_role`、Q1/Q2/Q3/Q6/Q8/Q9。
- 匿名提交时 `contact_name`、`contact_phone` 必填；已登录（`user_id`）或微信授权（openid）时免填，后端自动用账号姓名/手机号或微信昵称回填。
- 枚举值必须在白名单内；Q7 至少选 1 项且均在白名单内。
- `pv_kwp > 0` 时 Q4/Q5 必填；`pv_kwp = 0` 时 Q4/Q5 置空。
- `client_id` 缺失时后端生成随机 UUID 返回。

## 4. 前端设计

目录：`src/pages/MicrogridSurveyPage/`
- `index.vue`：页面骨架，`PageHeader` + 三块内容（填写 / 我的提交 / 全部记录 tab，全部记录仅 internal 显示）。
- `SurveyForm.vue`：问卷表单，卡片式单选、Q7 多选、Q4 选「无光伏」时隐藏并清空 Q5、必填校验、提交成功态。
- `MyRecords.vue`：我的提交列表 + 详情抽屉，分页。
- `AllRecords.vue`：内部全部记录，分页 + 关键字/城市筛选 + 详情抽屉。
- `api.js`：接口封装（复用 `@/utils/request`）。
- `identity.js`：`client_id` 生成/读取、微信 UA 判断、微信授权跳转与 code 交换、本地微信身份缓存。

交互细节：
- 微信内（UA 含 `MicroMessenger`）且本地无微信身份：自动跳授权一次（`sessionStorage` 防循环）；回到页面后从 URL 取 `code` 交换身份并清理 URL。
- 授权失败/未配置：显示「未获取微信身份，仍可提交」提示，不阻塞。
- 公开页样式沿用 `MicrogridPage` 的浅色渐变与卡片风格，不依赖内部布局。
- 路由 `/microgrid-survey` 不设 `permission`；侧栏 `microgrid_service` 子项加「优化试用调查」；`MicrogridPage` 的 `navCards` 加一项。

## 5. 非目标

- 不做问卷题目后台可配置。
- 不做导出 Excel / 通知。
- 不做同一园区去重（明确允许一园区多次提交）。
- 不改造现有登录/会员体系。

## 6. 验证

- 后端：`services/microgridSurveyValidate.js` 单测覆盖必填、枚举、光伏联动、Q7 多选；接口用 curl 对本地服务冒烟（无 DB 时仅验证 400 分支）。
- 前端：`npm run build` 通过；浏览器打开 `/microgrid-survey` 验证必填校验、无光伏隐藏 Q5、提交成功、我的提交列表。
