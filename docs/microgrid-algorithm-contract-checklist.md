# 微电网收益测算 · 待算法侧提供的契约信息清单

用途：我方据此开发调用层与报告适配层，请逐项填写或直接提供对应文档/示例。
约定前提：电价由贵方自行从公共路径读取；我方只提供 `zip_url`、`image_url`，不解压、不校验 ZIP 内容。

## 1. 任务接口（异步）

- [ ] 创建任务：完整 URL、HTTP 方法
- [ ] 鉴权：Header 名称与格式（如 `Authorization: Bearer {KEY}`），Key 如何下发
- [ ] 创建请求体字段：是否沿用 `request_id` / `params` / `zip_url` / `image_url`；是否需要新增字段（如 `settlement_price_base_url`）
- [ ] 创建成功响应：HTTP 状态（是否 202）、`task_id` 字段名与类型
- [ ] 查询状态：URL 模板（如 `/service/v1/tasks/{task_id}`）、方法
- [ ] 状态枚举值（如 `queued` / `running` / `succeeded` / `failed` / `cancelled`）及各自含义
- [ ] 轮询建议间隔、单任务预计最长耗时、并发上限
- [ ] 结果获取：状态接口内联返回完整报告，还是单独结果 URL
- [ ] 失败响应：HTTP 状态码 + `error` 结构（`code` / `message` / `retryable` / `details`）
- [ ] 是否支持 `Idempotency-Key`（我方拟传 `microgrid-{id}`）；重复提交的返回规则
- [ ] 单任务规模上限：最大天数、ZIP 最大体积、解压后上限

## 2. 文件与网络

- [ ] 贵方能否直接 `GET` 我方 `zip_url` / `image_url`（均无鉴权、长期有效）；是否需要签名或白名单
- [ ] 贵方服务器公网可达性（我方生产环境需访问贵方接口，请给可公网访问的测试地址）
- [ ] 我方服务器 IP 是否需要加入贵方白名单

## 3. 请求参数确认

- [ ] 现有 `params` 字段是否全部沿用（`power_kw`、`energy_kwh`、`grid_limit_kw`、`efficiency`、SOC 三项、`user_flat`、`balance_flat`、`annual_price`、`max_gap_minutes`、`limit_mode`、`allow_pooling`、`daily_terminal`）
- [ ] `limit_mode=always` 由贵方映射为 `all_day`：参数回显中请同时给出请求值与实际值
- [ ] 新增 `export_price_yuan_per_kwh`（默认 0，非负）是否确认
- [ ] 数据确认字段：插值、负值保留、统一日期范围，贵方希望用哪些字段名、取值与默认值
- [ ] 上述确认项为 false 时，贵方是否返回 `422 CONFIRMATION_REQUIRED`；`details` 中如何指出待确认项
- [ ] 未知字段处理：忽略还是 400；可选字段缺失时的默认值

## 4. 返回报告 JSON（最关键）

- [ ] 提供**一份服务器真实计算成功返回的 JSON**（脱敏即可）
- [ ] 提供**完整字段说明表**：字段名 / 类型 / 单位 / 是否必有 / 说明
- [ ] 顶层字段是否包含：`request_id`、`schema_version`、`model_version`、`status`
- [ ] `period` 结构：起止日期、天数、时区；日期格式（`YYYY-MM-DD`）
- [ ] `metrics`：有哪些指标，`increment_yuan_per_kwh_day`（新增度电日收益）字段名与位置；单位元/(kWh·天)，4 位小数、可为负
- [ ] `revenue_rows`：类别字段取值（`user` / `seller` / `total`）、现场值/优化值/增量字段名
- [ ] `daily`：逐日字段（日期、现场/优化/新增收益、SOC、充放电量等），列顺序
- [ ] `formula_notes`：公式与口径文字放哪个字段，是否有结构化口径
- [ ] `validation_checks`：请确认以下键名，并说明哪些情况返回 false
      `power_balance` / `soc_flow` / `soc_continuity` / `soc_bounds` / `battery_power_limit` / `charge_discharge_exclusive` / `grid_limit` / `no_battery_export` / `revenue_reconciliation`
- [ ] `data_quality`：每列定义（观测点数、插值点数、采样间隔、最长缺口、负值点数、最低负载、平衡误差）
- [ ] `config`：返回的是请求值还是规范化后的实际生效值；字段命名
- [ ] `solver_quality`：版本、gap、耗时、未达标天数
- [ ] `artifacts`：附件字段结构；URL 是否公网可达。若不可达，请提供带鉴权的下载接口（URL + Header + 有效期）
- [ ] 数值类型约定：金额、电量、比例是否统一为 number；`null` 与空字符串的含义；金额小数位
- [ ] 若首期不返回附件，请明确，我方可先隐藏下载区

## 5. 其它

- [ ] 字符编码、时间时区（默认 `Asia/Shanghai`？）
- [ ] 是否需要我方保留原始 HTML 报告（我方仅需 JSON）
- [ ] 契约冻结时间点：何时可提供最终字段清单与示例 JSON
- [ ] 联调联系人 / 测试环境地址 / 鉴权 Key 的交付方式（勿通过公开渠道传递明文 Key）

## 6. 交付形式（建议）

1. `api-contract.md`：上述字段与接口说明
2. `example-response.json`：一份真实返回
3. 测试环境 `POST` 地址 + 鉴权方式 + 可复现的测试 `task_id`

收到以上内容后，我方即可替换当前 mock 调用与报告映射。
