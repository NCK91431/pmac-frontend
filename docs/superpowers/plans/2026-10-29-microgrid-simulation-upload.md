# 微电网收益模拟 · 上传与测算链路 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use `- [ ]`.

**Goal:** 按 spec `docs/superpowers/specs/2026-10-29-microgrid-simulation-upload-design.md`，把收益模拟页从演示改为「图片 + ZIP 上传 → 后端落盘建记录 → 异步调第三方 → 前端轮询 → 渲染报告」的真实链路。

**Architecture:** 前端 Vue3 页面用 FormData 提交，后端 Express 5 + multer 落盘到 `MICROGRID_UPLOAD_ROOT/{id}/`，`microgrid_simulation` 表记录参数、路径、状态与报告；第三方按 `zip_url` 下载测算，未配置 URL 时走 mock。

**Tech Stack:** Express 5、multer 2、mysql2、axios；Vue 3、vue-router、axios（`@/utils/request`）。

---

## Task 1: 后端数据模型

**Files:** Create `models/MicrogridSimulation.js`

- [ ] `create(params)` → INSERT，返回 insertId
- [ ] `findById(id)` → SELECT *，`params/report` 安全 JSON.parse
- [ ] `updateFiles(id, { imagePath, zipPath, imageUrl, zipUrl })`
- [ ] `updateStatus(id, status, errorMessage = null)`
- [ ] `updateReport(id, report)`
- [ ] `failStale()` → `UPDATE ... SET status='failed', error_message='服务重启，任务中断' WHERE status IN ('pending','running')`
- [ ] `node --check` 通过

## Task 2: 上传中间件

**Files:** Create `middlewares/microgridUpload.js`

- [ ] 根目录 `process.env.MICROGRID_UPLOAD_ROOT || path.join(process.cwd(), "user_uploads")`；`_tmp` 子目录自动创建
- [ ] diskStorage 暂存文件名 `{field}-{timestamp}-{rand}{ext}`
- [ ] fileFilter：`billImage` 只收 `image/png|jpeg|jpg|webp`；`dataZip` 只收 `.zip` / `application/zip` / `application/x-zip-compressed`
- [ ] limits：单文件 50MB
- [ ] 导出 `upload.fields([{ name: "billImage", maxCount: 1 }, { name: "dataZip", maxCount: 1 }])`

## Task 3: 算法服务 + 演示报告

**Files:** Create `services/microgridAlgorithm.js`、`services/microgridReportDemo.js`

- [ ] `microgridReportDemo.js` 导出与前端 `reportData.js` 同结构的演示报告（数字逐字沿用银龙大厦案例）
- [ ] `submitTask({ id, params, zipUrl, imageUrl })`：
  - `MICROGRID_ALGORITHM_URL` 为空 → `await delay(3000)` 返回演示报告
  - 否则 `axios.post(url, { request_id, params, zip_url, image_url }, { timeout: 300000, headers: Authorization Bearer })`
  - 取 `response.data.report || response.data.data || response.data`
  - 校验必须含 `meta` 与 `dailyRows`，否则抛结构错误
- [ ] 错误分类沿用 `services/algorithm.js`（网络 / 超时 / 4xx / 5xx）

## Task 4: 控制器与路由

**Files:** Create `controllers/microgrid.js`、`routes/microgrid.js`

- [ ] `POST /`：
  1. `params` 缺失或非法 JSON → 400
  2. 两个文件缺失 → 400
  3. `create` 得到 id → `mkdir {root}/{id}` → 移入 `bill.<ext>`、`data.zip`（`fs.rename`，跨设备回退 `copyFile + unlink`）
  4. 拼 `image_url/zip_url` = `{MICROGRID_PUBLIC_BASE}/{id}/...`，`updateFiles`
  5. `201 { success: true, data: { id, status: "pending" } }`
  6. `setImmediate(runTask)`：`running` → `submitTask` → `updateReport` + `success` / `failed`
- [ ] `GET /:id`：不存在 404；返回 `{ id, status, report, error_message, created_at }`
- [ ] 路由挂载 `/api/microgrid`，无鉴权

## Task 5: 后端接入

**Files:** Modify `app.js`、`.env`

- [ ] `app.use("/user_uploads", express.static(uploadRoot))`
- [ ] `app.use("/api/microgrid", microgridRouter)`
- [ ] 启动成功回调里调用 `MicrogridSimulation.failStale()`
- [ ] `.env` 追加 `MICROGRID_UPLOAD_ROOT`、`MICROGRID_PUBLIC_BASE`、`MICROGRID_ALGORITHM_URL`、`MICROGRID_ALGORITHM_KEY`
- [ ] `node --check app.js` 通过

## Task 6: 前端接口层

**Files:** Create `src/pages/MicrogridPage/Simulation/api.js`

- [ ] `submitSimulation(formData)` → `request.post("/api/microgrid/simulation", formData, { timeout: 600000 })`
- [ ] `fetchSimulation(id)` → `request.get(...)`，调用方取 `res.data`

## Task 7: 页面改造

**Files:** Modify `src/pages/MicrogridPage/Simulation/index.vue`

- [ ] STEP2 第二张卡改为 ZIP：`accept=".zip"`，状态变量 `zipFile`，展示文件名/大小，文案「负荷监测数据包（ZIP）」
- [ ] 生成按钮：校验两文件 → 组装 FormData（`params` JSON 序列化）→ 提交 → 进入「测算中」状态
- [ ] 轮询每 2s，上限 5 分钟；`success` 渲染报告并滚动；`failed` 展示 `error_message` + 重新测算
- [ ] 组件卸载时清理定时器与预览 URL；重新测算清空报告

## Task 8: 报告组件 props 化

**Files:** Modify `ReportView.vue`、`reportData.js`

- [ ] `reportData.js` 增加 `demoReport` 聚合导出（字段结构与后端契约一致）
- [ ] `ReportView.vue` 接收 `report` prop，未传时回落到 `demoReport`；模板改用 `r.xxx`
- [ ] 概览卡、表格、公式、验证、数据质量、每日明细、参数表全部走 props

## Task 9: 验证

- [ ] 后端 `node --check` 全部新文件 + `node --check app.js`
- [ ] 前端 `npm run build` 无报错
- [ ] 交付用户自测（不代做浏览器验证）
