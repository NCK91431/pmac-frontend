# 派诺微电网官网 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 按 spec `docs/superpowers/specs/2026-10-21-microgrid-website-design.md` 建立派诺微电网宣传官网（1 首页 + 5 子页），风格对齐 VirtualPowerPlantPage，图片用 mock 地址。

**Architecture:** Vue 3 SFC + vue-router；共享顶部导航 / 动画背景 / 页脚组件；echarts 图表通过 composable `useEChart` 挂载；所有 mock 图片经 `assets.js` 的 `mgImg()` 生成统一 URL。

**Tech Stack:** Vue 3 (script setup)、vue-router 4、echarts 5.6、gsap 3.13、bootstrap-icons。

**文案权威来源：** 所有标题、数字、配图说明文字均逐字取自 spec 第 7 节（其内容与原始规划文档一致）。实现时不得改写数字与专有名词。

---

## 通用约定（所有页面任务必须遵守）

### CSS 设计令牌（每个页面 `<style scoped>` 内可用，值与 VPP 页一致）

```css
/* 主色 */
--mg-blue: #0072ff;  --mg-cyan: #00c6ff;
/* 文字 */
color 主标题 #13294b；正文 #2d4a74 / #475569；辅助 #8a9bb0
/* 卡片 */
background: rgba(255,255,255,0.7); backdrop-filter: blur(8px);
border-radius: 25px; border: 1px solid rgba(255,255,255,0.9);
box-shadow: 0 15px 30px -10px rgba(0,60,130,0.2);
/* 悬停 */
transform: translateY(-8px); box-shadow: 0 30px 50px -15px rgba(0,100,200,0.4);
```

### 通用 section 骨架（每个版块套用）

```html
<section class="mg-section">
  <div class="mg-container">
    <h2 class="mg-title">版块标题<span class="gradient-text">渐变部分</span></h2>
    <p class="mg-subtitle">副标题</p>
    <!-- 内容 -->
  </div>
</section>
```

```css
.mg-section { padding: 90px 40px; position: relative; }
.mg-container { max-width: 1400px; margin: 0 auto; }
.mg-title { font-size: 2.4rem; font-weight: 800; color: #13294b; text-align: center; margin-bottom: 16px; }
.mg-subtitle { text-align: center; color: #5a6b8c; margin-bottom: 48px; font-size: 1.1rem; }
.gradient-text {
  background: linear-gradient(120deg, #0072ff, #00c6ff, #667eea);
  background-size: 200% auto; -webkit-background-clip: text;
  -webkit-text-fill-color: transparent; background-clip: text;
  animation: gradientShift 4s ease infinite;
}
@keyframes gradientShift { 0%{background-position:0% center} 50%{background-position:100% center} 100%{background-position:0% center} }
@media (max-width: 768px) { .mg-section { padding: 60px 20px; } .mg-title { font-size: 1.8rem; } }
```

### 每个页面根结构

```html
<template>
  <div class="microgrid-page">
    <AnimatedBackground />
    <MicrogridNav />
    <div class="page-container">
      <!-- 各 section -->
      <SiteFooter />
    </div>
  </div>
</template>
<script setup>
import { onMounted } from "vue";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import AnimatedBackground from "../components/AnimatedBackground.vue"; // 首页用 ./components/
import MicrogridNav from "../components/MicrogridNav.vue";
import SiteFooter from "../components/SiteFooter.vue";
gsap.registerPlugin(ScrollTrigger);
onMounted(() => {
  gsap.utils.toArray(".mg-section").forEach((el) => {
    gsap.from(el, {
      scrollTrigger: { trigger: el, start: "top 85%", toggleActions: "play none none reverse" },
      y: 50, opacity: 0, duration: 0.9,
    });
  });
});
</script>
<style scoped>
.microgrid-page { position: relative; overflow-x: hidden; background: #ffffff; min-height: 100vh; }
.page-container { position: relative; z-index: 10; padding-top: 64px; /* 导航高度 */ }
</style>
```

---

### Task 1: 路由注册

**Files:**
- Modify: `src/router/index.js`（在 277-284 行 VirtualPowerPlant 路由块之后插入）

- [ ] **Step 1: 插入 6 条路由**

```js
        {
            path: "/microgrid",
            name: "MicrogridHome",
            component: () => import("@/pages/MicrogridPage/index.vue"),
            meta: {
                breadcrumb: { title: "微电网首页", icon: "bi bi-sun" },
            },
        },
        {
            path: "/microgrid/solution",
            name: "MicrogridSolution",
            component: () => import("@/pages/MicrogridPage/Solution/index.vue"),
            meta: {
                breadcrumb: { title: "微电网-解决方案", icon: "bi bi-diagram-3" },
            },
        },
        {
            path: "/microgrid/products",
            name: "MicrogridProducts",
            component: () => import("@/pages/MicrogridPage/Products/index.vue"),
            meta: {
                breadcrumb: { title: "微电网-产品与系统", icon: "bi bi-boxes" },
            },
        },
        {
            path: "/microgrid/advantages",
            name: "MicrogridAdvantages",
            component: () => import("@/pages/MicrogridPage/Advantages/index.vue"),
            meta: {
                breadcrumb: { title: "微电网-核心优势", icon: "bi bi-cpu" },
            },
        },
        {
            path: "/microgrid/cases",
            name: "MicrogridCases",
            component: () => import("@/pages/MicrogridPage/Cases/index.vue"),
            meta: {
                breadcrumb: { title: "微电网-客户案例", icon: "bi bi-bar-chart" },
            },
        },
        {
            path: "/microgrid/pilot",
            name: "MicrogridPilot",
            component: () => import("@/pages/MicrogridPage/Pilot/index.vue"),
            meta: {
                breadcrumb: { title: "微电网-试点流程", icon: "bi bi-signpost-split" },
            },
        },
```

- [ ] **Step 2: 校验语法**

Run: `npx eslint src/router/index.js --no-eslintrc --parser-options=ecmaVersion:2022,sourceType:module` 或用编辑器确认无语法错误（路由文件为纯 JS 数组）。

---

### Task 2: 共享组件（img helper / 背景 / 导航 / 页脚 / echarts composable）

**Files:**
- Create: `src/pages/MicrogridPage/components/assets.js`
- Create: `src/pages/MicrogridPage/components/AnimatedBackground.vue`
- Create: `src/pages/MicrogridPage/components/MicrogridNav.vue`
- Create: `src/pages/MicrogridPage/components/SiteFooter.vue`
- Create: `src/pages/MicrogridPage/components/useEChart.js`

- [ ] **Step 1: `assets.js` — mock 图片 URL 生成器**

```js
// mock 图片地址生成器：后续替换真实图片时，只需把 mgImg 调用点换成真实 src
export const mgImg = (prompt, size = "landscape_16_9") =>
    `https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=${encodeURIComponent(prompt)}&image_size=${size}`;
```

- [ ] **Step 2: `AnimatedBackground.vue`**

完整复制 `src/pages/VirtualPowerPlantPage/components/AnimatedBackground.vue` 的内容（模板、script、style 均不变），仅文件位置不同。

- [ ] **Step 3: `MicrogridNav.vue` — 顶部固定导航**

需求：fixed 顶部、高 64px、玻璃拟态白底；左侧 logo 文案"派诺微电网" + bi-lightning-charge-fill 图标；右侧 6 个 router-link（首页/解决方案/产品与系统/核心优势/客户案例/试点流程）；当前路由高亮（渐变文字 + 底部 2px 渐变下划线）；768px 以下折叠为可横向滚动条。

```vue
<template>
    <nav class="mg-nav">
        <router-link to="/microgrid" class="nav-logo">
            <i class="bi bi-lightning-charge-fill"></i>
            <span>派诺微电网</span>
        </router-link>
        <div class="nav-links">
            <router-link
                v-for="item in navItems"
                :key="item.path"
                :to="item.path"
                class="nav-link"
                :class="{ active: isActive(item) }"
            >{{ item.title }}</router-link>
        </div>
    </nav>
</template>

<script setup>
import { useRoute } from "vue-router";
const route = useRoute();
const navItems = [
    { path: "/microgrid", title: "首页", exact: true },
    { path: "/microgrid/solution", title: "解决方案" },
    { path: "/microgrid/products", title: "产品与系统" },
    { path: "/microgrid/advantages", title: "核心优势" },
    { path: "/microgrid/cases", title: "客户案例" },
    { path: "/microgrid/pilot", title: "试点流程" },
];
const isActive = (item) =>
    item.exact ? route.path === item.path : route.path.startsWith(item.path);
</script>

<style scoped>
.mg-nav {
    position: fixed; top: 0; left: 0; right: 0; height: 64px; z-index: 100;
    display: flex; align-items: center; justify-content: space-between;
    padding: 0 40px;
    background: rgba(255, 255, 255, 0.75); backdrop-filter: blur(12px);
    border-bottom: 1px solid rgba(233, 238, 242, 0.9);
    box-shadow: 0 4px 20px -8px rgba(0, 60, 130, 0.15);
}
.nav-logo { display: flex; align-items: center; gap: 8px; font-size: 1.2rem; font-weight: 800; color: #13294b; text-decoration: none; }
.nav-logo i { color: #0072ff; font-size: 1.4rem; }
.nav-links { display: flex; gap: 8px; overflow-x: auto; }
.nav-link {
    position: relative; padding: 8px 16px; border-radius: 20px;
    color: #2d4a74; font-weight: 600; font-size: 0.95rem;
    text-decoration: none; white-space: nowrap; transition: all 0.3s;
}
.nav-link:hover { background: rgba(0, 114, 255, 0.08); color: #0072ff; }
.nav-link.active {
    background: linear-gradient(90deg, #00c6ff 0%, #0072ff 100%);
    color: #fff; box-shadow: 0 6px 16px -6px rgba(0, 114, 255, 0.6);
}
@media (max-width: 768px) {
    .mg-nav { padding: 0 16px; }
    .nav-logo span { display: none; }
    .nav-link { padding: 6px 12px; font-size: 0.85rem; }
}
</style>
```

- [ ] **Step 4: `SiteFooter.vue` — 联系我们 CTA + Copyright**

内容（文案取自 spec 7.1 第 7 块）：主标题「赋能新能源投资商」、主张"成为新能源投资商最可靠的服务伙伴，让每一度电都创造价值"、说明"可提供：方案咨询 · 投资收益测算 · 案例白皮书下载"、两个按钮「预约微电网方案评估」「获取投资收益测算报告」（primary + outline，点击均 `emit("contact")`，首页监听后滚动到本区，其他页不处理或跳 `/microgrid`）、底部一行 `Copyright © 2000-2026 PILOT Corporation · 珠海派诺科技股份有限公司`。

样式：浅蓝渐变底（`linear-gradient(145deg,#f0f5fe,#e9f0fa)`）、居中、按钮样式复用通用约定里的 `.btn-primary/.btn-outline`（见 Task 3 Step 1 的全局可复用 css，直接在本组件 scoped 样式中复制按钮样式）。根元素加 `id="contact"` 供锚点滚动。

- [ ] **Step 5: `useEChart.js` — echarts 挂载 composable**

```js
import { onMounted, onBeforeUnmount, shallowRef } from "vue";
import * as echarts from "echarts";

// 在目标 DOM 上初始化 echarts，返回 chart 实例；自动处理 resize 与销毁
export const useEChart = (getOption) => {
    const chartEl = shallowRef(null);
    let chart = null;
    const resizeHandler = () => chart && chart.resize();
    onMounted(() => {
        chart = echarts.init(chartEl.value);
        chart.setOption(getOption());
        window.addEventListener("resize", resizeHandler);
    });
    onBeforeUnmount(() => {
        window.removeEventListener("resize", resizeHandler);
        chart && chart.dispose();
    });
    return chartEl;
};
```

页面用法：`<div ref="chartRef" style="height:360px"></div>` + `const chartRef = useEChart(() => option)`。

---

### Task 3: 共享图表 option 工厂与 mock 数据

**Files:**
- Create: `src/pages/MicrogridPage/components/chartOptions.js`

- [ ] **Step 1: 确定性伪随机 + 5 个图表 option 工厂**

```js
// 固定种子伪随机，保证每次渲染一致
export const seededRandom = (seed) => {
    let s = seed;
    return () => {
        s = (s * 9301 + 49297) % 233280;
        return s / 233280;
    };
};

const BASE_AXIS = {
    axisLine: { lineStyle: { color: "#cbd5e1" } },
    axisLabel: { color: "#5a6b8c", fontSize: 11 },
    splitLine: { lineStyle: { color: "#eef2f7" } },
};
const tooltip = { trigger: "axis", backgroundColor: "rgba(255,255,255,0.95)", borderColor: "#e2e8f0", textStyle: { color: "#13294b" } };

// 解决方案 2.1：典型负荷(橙) vs 光伏出力(蓝)
export const loadVsPvOption = () => {
    const hours = ["0", "2", "4", "6", "8", "10", "12", "14", "16", "18", "20", "22", "24"];
    return {
        tooltip, grid: { left: 40, right: 20, top: 40, bottom: 30 },
        legend: { data: ["典型负荷", "光伏出力"], top: 0, textStyle: { color: "#2d4a74" } },
        xAxis: { type: "category", data: hours, name: "时", ...BASE_AXIS },
        yAxis: { type: "value", min: 0, max: 10, ...BASE_AXIS },
        series: [
            { name: "典型负荷", type: "line", smooth: true, symbol: "circle", symbolSize: 6,
              lineStyle: { width: 3, color: "#f97316" }, itemStyle: { color: "#f97316" },
              areaStyle: { color: "rgba(249,115,22,0.08)" },
              data: [3.2, 2.6, 2.2, 2.8, 4.5, 6.2, 6.8, 6.5, 6.9, 8.6, 7.8, 5.4, 3.8] },
            { name: "光伏出力", type: "line", smooth: true, symbol: "circle", symbolSize: 6,
              lineStyle: { width: 3, color: "#0072ff" }, itemStyle: { color: "#0072ff" },
              areaStyle: { color: "rgba(0,114,255,0.10)" },
              data: [0, 0, 0, 0.3, 2.5, 5.8, 8.2, 7.6, 5.2, 2.4, 0.4, 0, 0] },
        ],
    };
};

// 案例通用：日收益提升柱状图（横轴不显示日期）
export const dailyProfitOption = ({ days, peak, seed, note }) => {
    const rand = seededRandom(seed);
    const data = Array.from({ length: days }, (_, i) =>
        i === Math.floor(days * 0.6) ? peak : Math.round((0.25 + rand() * 0.65) * peak * 10) / 10
    );
    return {
        tooltip, grid: { left: 50, right: 20, top: 40, bottom: 40 },
        xAxis: { type: "category", data: data.map((_, i) => i + 1), axisLabel: { show: false },
                 axisTick: { show: false }, axisLine: BASE_AXIS.axisLine,
                 name: note, nameLocation: "middle", nameGap: 25,
                 nameTextStyle: { color: "#8a9bb0", fontSize: 11 } },
        yAxis: { type: "value", name: "提升收益（元）", ...BASE_AXIS },
        series: [{ type: "bar", data, barMaxWidth: 10,
            itemStyle: { borderRadius: [3, 3, 0, 0],
                color: { type: "linear", x: 0, y: 0, x2: 0, y2: 1,
                    colorStops: [{ offset: 0, color: "#00c6ff" }, { offset: 1, color: "#0072ff" }] } } }],
    };
};

// 十四村：柱=收益提升，橙折线=整日平均节点电价，5 个典型日
export const typicalDaysOption = () => ({
    tooltip, grid: { left: 50, right: 55, top: 40, bottom: 30 },
    legend: { data: ["收益提升（元）", "整日平均节点电价（元/kWh）"], top: 0, textStyle: { color: "#2d4a74" } },
    xAxis: { type: "category", data: ["典型日1", "典型日2", "典型日3", "典型日4", "典型日5"], ...BASE_AXIS },
    yAxis: [
        { type: "value", name: "提升收益（元）", ...BASE_AXIS },
        { type: "value", name: "元/kWh", min: 0, max: 1.5, splitLine: { show: false },
          axisLine: BASE_AXIS.axisLine, axisLabel: BASE_AXIS.axisLabel },
    ],
    series: [
        { name: "收益提升（元）", type: "bar", data: [320.5, 486.2, 612.8, 418.6, 265.4], barMaxWidth: 36,
          itemStyle: { borderRadius: [6, 6, 0, 0],
              color: { type: "linear", x: 0, y: 0, x2: 0, y2: 1,
                  colorStops: [{ offset: 0, color: "#00c6ff" }, { offset: 1, color: "#0072ff" }] } } },
        { name: "整日平均节点电价（元/kWh）", type: "line", yAxisIndex: 1, smooth: true,
          data: [0.62, 0.95, 1.21, 0.88, 0.55],
          lineStyle: { width: 3, color: "#f97316" }, itemStyle: { color: "#f97316" }, symbolSize: 8 },
    ],
});

// 翠叶：8 天柱 + 早间价差折线
export const cuiyeOption = () => ({
    tooltip, grid: { left: 50, right: 55, top: 40, bottom: 30 },
    legend: { data: ["收益提升（元）", "0-8点价差（元/kWh）"], top: 0, textStyle: { color: "#2d4a74" } },
    xAxis: { type: "category", data: ["08-01", "08-02", "08-03", "08-04", "08-05", "08-06", "08-07", "08-08"], ...BASE_AXIS },
    yAxis: [
        { type: "value", name: "提升收益（元）", ...BASE_AXIS },
        { type: "value", name: "元/kWh", min: 0, splitLine: { show: false },
          axisLine: BASE_AXIS.axisLine, axisLabel: BASE_AXIS.axisLabel },
    ],
    series: [
        { name: "收益提升（元）", type: "bar", data: [685.2, 723.5, 812.4, 698.1, 905.6, 1077.2, 764.3, 838.9], barMaxWidth: 28,
          itemStyle: { borderRadius: [6, 6, 0, 0],
              color: { type: "linear", x: 0, y: 0, x2: 0, y2: 1,
                  colorStops: [{ offset: 0, color: "#00c6ff" }, { offset: 1, color: "#0072ff" }] } } },
        { name: "0-8点价差（元/kWh）", type: "line", yAxisIndex: 1, smooth: true,
          data: [0.52, 0.55, 0.61, 0.54, 0.68, 0.74, 0.58, 0.63],
          lineStyle: { width: 3, color: "#f97316" }, itemStyle: { color: "#f97316" }, symbolSize: 8 },
    ],
});
```

优胜调用：`dailyProfitOption({ days: 69, peak: 308.3, seed: 20260722, note: "统计周期 2 个月，2026-07-22 至 09-30" })`
引球调用：`dailyProfitOption({ days: 66, peak: 595.1, seed: 20260717, note: "统计周期 2 个月，2026-07-17 至 09-30" })`

---

### Task 4: 首页 `src/pages/MicrogridPage/index.vue`

**Files:** Create: `src/pages/MicrogridPage/index.vue`

- [ ] **Step 1: 按 spec 7.1 实现 7 个版块**，结构/文案逐字取自 spec。布局要点：
  1. **Banner**：`min-height: calc(100vh - 64px)` 居中；主标题 3.5rem（"工商业" + 渐变"微电网解决方案"）；标语 #475569；双按钮（primary=预约方案咨询，点击 `document.getElementById('contact').scrollIntoView({behavior:'smooth'})`；outline=查看解决方案，`router.push('/microgrid/solution')`）；下方 3 个浮动标签（bi-lightning-charge-fill 优化调度引擎 / bi-graph-up-arrow 收益最大化 / bi-shield-check 安全合规），复用 VPP floating-tag 样式
  2. **导航入口**：5 卡片 grid（桌面 `repeat(5,1fr)`，992px 两列，768px 单列）；每卡：渐变图标 + 标题 + 一句话简介 + "进入 →"；前 4 张 router-link 到子页，第 5 张"合作伙伴与行业覆盖"滚动到首页合作伙伴 section（`id="partners"`）
  3. **价值速览**：5 数字卡一行（992px 换行）；数字 2.2rem 渐变大字 + 标签小字：98.6% 光伏消纳率 / 2,345 元/天 日套利收益（示例站点）/ 100% 需量达标率 / 3.2 年 储能投资回报周期最快 / 8,765 元/天 综合收益（某典型站点）
  4. **三大收益路径**：3 卡横向，卡间放渐变 "→"（768px 转纵向，箭头转 90°）；标题依次为「光储联动」「+需量管控」「+售储联动」，描述取 spec
  5. **微电网全景图**：横向流程条：数据采集与控制 → 微电网EMS → 源网荷储一体化 → 虚拟电厂平台 → 零碳园区平台 → 运维APP → DER聚合与运营；每节点圆角胶囊（白底玻璃卡 + bi 图标），节点间渐变连接线；768px 改为纵向
  6. **合作伙伴与行业覆盖**（`id="partners"`）：行业标签云（学校/医院/市政工程/电子半导体/商业综合体/轨道交通/数据中心/工业，胶囊标签）；客户文字墙按行业分组卡片（高校/医院/工业/轨道交通·枢纽/数据中心/电子半导体/地标建筑，组内客户名顿号连接，文案取内容规划 1.6 节）；全球化 3 数字（90+ 国家/地区、20+ 销售办事处、30+ 全球服务网点）
  7. **SiteFooter**（`@contact` 滚动到自身即可）

- [ ] **Step 2: mock 图片**：Banner 如需配图用 `mgImg("modern industrial park with rooftop solar panels and battery energy storage containers, blue sky, clean energy technology, photorealistic")`。

---

### Task 5: 解决方案页 `src/pages/MicrogridPage/Solution/index.vue`

**Files:** Create: `src/pages/MicrogridPage/Solution/index.vue`

按 spec 7.2 实现 6 个版块：

1. **价值背景**：白玻璃卡内嵌 `<div ref="loadPvChart" style="height:380px"></div>`（`useEChart(loadVsPvOption)`）；图下引言（斜体引用块，左边框 3px 渐变）；3 价值维度卡（编号 01/02/03 渐变大字 + 标题「时间维度 · 峰谷价差」等 + 内容）；总结公式块：深蓝渐变底（`linear-gradient(135deg,#13294b,#1f3a5f)`）白字居中，公式文字取规划文档
2. **痛点**：大标题 + 小标题；3 问题场景卡（标题加粗 + 内容，图标 bi-exclamation-circle，卡顶 3px 橙渐变条）；根因剖析块（浅橙底 `#fff7ed` + 橙左边框）；派诺落点块（浅蓝底 `#eff6ff` + 蓝左边框）
3. **优化调度引擎**：居中一句话大字（渐变）；2 张横排卡：「技术底座 MINLP 优化模型（混合整数非线性规划），目标 = 综合收益最大化」「决策机制 每15分钟比较"光伏自用内部价 vs 实时节点电价"，节点电价 > 光伏自用价值时动态重排能量去向」
4. **三大调度模式**：3 张递进卡，每卡含「模式/逻辑/收益来源」三行定义，卡间 "→"，卡片依次标 01/02/03
5. **关键指标仪表盘**：6 指标卡 grid（`repeat(3,1fr)`，768px 单列）：光伏消纳率 98.2%｜需量达标率 100%｜购电成本 2,156元｜售电收益 2,985元｜综合收益 8,765元｜投资回报周期 3.2年
6. **三步演示**：3 卡横向（优化前 → 节点电价走高时 → 收益形成），卡间箭头，描述取 spec

---

### Task 6: 产品与系统页 `src/pages/MicrogridPage/Products/index.vue`

**Files:** Create: `src/pages/MicrogridPage/Products/index.vue`

按 spec 7.3：
1. **微电网系统平台**：横向流程条（同首页全景图样式）：数据采集与控制 → 微电网EMS → 源网荷储一体化 → 虚拟电厂平台 → 零碳园区平台 → 运维APP；流程条下 2 个标签胶囊「DER聚合与运营」「场景应用」
2. **边缘计算硬件**：3 卡，每卡顶部 mock 图（`mgImg` 提示词分别为 "industrial IoT edge gateway device, DIN rail mount, blue LED indicators, product photography" / "energy storage power station coordination controller cabinet, industrial control equipment, product photography" / "edge controller for microgrid EMS, industrial embedded computer, product photography"，尺寸 `landscape_4_3`），图下标题：物联网边缘网关 / 储能电站协调控制器 / 储能微网EMS边缘控制器
3. **新能源设备产品**：3 卡同布局（提示词 "outdoor battery energy storage integrated cabinet, white industrial enclosure, solar park background, product photography" / "containerized battery energy storage system, 20ft container, industrial site, product photography" / "electric vehicle DC fast charging station and AC chargers in modern parking lot, product photography"），标题：储能一体柜 / 储能一体集装箱 / 交直流充电桩（直流/交流，含年产能背书）

卡片图片区 `height:200px; object-fit:cover; border-radius:25px 25px 0 0`。

---

### Task 7: 核心优势页 `src/pages/MicrogridPage/Advantages/index.vue`

**Files:** Create: `src/pages/MicrogridPage/Advantages/index.vue`

按 spec 7.4：
1. **大标题区**：「算法驱动的DER调度」+ 配图 `mgImg("abstract AI algorithm network optimizing distributed energy resources, glowing nodes and connections, blue technology style")`
2. **光伏发电滚动预测**：左图右文（图 `mgImg("solar power generation forecast dashboard with 96 point prediction curve and confidence interval, blue UI analytics screen")`；图下小字"微电网控制15分钟滚动预测"）；右侧 3 指标卡（晴天准确率 >97%、多云/阴雨 >91%、推理时间 2s）+ 特性条（同步输出 96点预测曲线及对应置信区间）；底部荣誉卡（bi-award 渐变图标 + "荣获2024年第二届工信部能源电子产业创新大赛·关键信息技术赛道（创新应用）优秀奖"）
3. **负荷预测**：3 图卡横排（提示词分别为 "96 point rolling load forecast chart for microgrid control, blue analytics UI" / "day-ahead hourly load forecast for electricity retail, blue dashboard UI" / "award trophy AI building electro-mechanical competition silver medal, technology style"），各带图下文字（取 spec 4.3）；底部重点小框（浅蓝底圆角框）："算法已在多个微电网项目成功部署，并用于日前电力零售预测"
4. **智能调度**：3 步同一行，每步**虚线框**（`border: 2px dashed rgba(0,114,255,0.4); border-radius: 20px`）内含配图 + 标题 + 描述；步与步之间大字渐变 "=>"；下方「基于预测的滚动 EMS（解决方案）」配图卡 + 图下文字"连续闭环修正可吸收 5-10% 的光伏预测误差和负荷噪声"
5. **电力交易算法产品**：副标题「AI驱动 · 精准预测 · 智能决策」；5 个**线框块**一行（`border: 1.5px solid #dbe4f0`，`repeat(5,1fr)`，992px 两列，768px 单列，块间距 20px）：每块 = 渐变大号编号（01~05）+ 标题（日前负荷预测/价差方向预测/日前/实时结算电价预测/现货交易策略/虚拟电厂（VPP）运营）+ 下一行小字描述 + 底部小配图（`mgImg` 按标题生成，height 90px）
6. **信任标签**：居中一行 3 个胶囊标签：bi-shield-lock「算法完全自主」/ bi-graph-up「可输出预测置信区间」/ bi-check2-circle「靠算法省下的每一度电都有据可查」

---

### Task 8: 客户案例页 `src/pages/MicrogridPage/Cases/index.vue`

**Files:** Create: `src/pages/MicrogridPage/Cases/index.vue`

- [ ] **Step 1: 案例区块子结构（4 个详案复用同一模板，页面内定义一个 `CaseSection` 局部组件接收 props）**

props：`title, subtitle, metrics(4项数组), parkImage, painTitle, painPoints(3项), painImages(2项，含caption), resultTitle, resultText, chartRefName, tip, statBoxes(数组:{value,unit,label,sub})`。

模板结构（每案例一个 `<section class="mg-section">`，奇偶交替白底/浅蓝渐变底）：
1. 案例标题行：`title` + 配置摘要 `subtitle`（如 "150kWp光伏 + 储能，余电不上网 + 防逆流监测"）
2. 4 基本指标一行（`repeat(4,1fr)` 小卡，768px 两列）
3. 园区 mock 照片（`height:320px; object-fit:cover; border-radius:25px`，提示词："aerial view of modern industrial park with rooftop solar panels, blue sky" 等按案例名变化）
4. 痛点大字标题 + 3 行（核心问题/核心原因/严重后果，前缀渐变小圆点）+ 2 张对比图横排（各带图下 caption）
5. 收益大标题（渐变）+ 配文
6. 图表卡（`useEChart` 对应 option 工厂，height 360px）+ 提示小字框（浅灰底 bi-info-circle + tip 文案）
7. 3-4 个数字框一行（value 2.4rem 渐变大字 + label + sub 灰小字）
8. CTA 按钮「获取您工厂的收益测算」（outline 样式，`router.push({ path: '/microgrid', hash: '#contact' })`）

- [ ] **Step 2: 4 个详案数据**（全部取自 spec 7.5 / 规划文档第 5 章，数字逐字核对）：
- 优胜产业园：metrics=[150kWp / 余电不上网，配备防逆流监测 / 150kW/313kWh / 160kVA]；chart=`dailyProfitOption({days:69,peak:308.3,seed:20260722,note:"统计周期 2 个月，2026-07-22 至 09-30"})`；tip="收益口径：以定时充放模式为对比基准，收益来自算法调度后站点用电费用下降。"；statBoxes=[0.661 元/(kWh·天) 度电收益提升 / 15.65% 用电费用降幅 sub"定时 91,201.1 元 → 算法 76,924.2 元" / 14,897.5 kW 光伏消纳提升 sub"最高收益日 8 月 6 日 308.3 元" / 231,350 元 1MWh储能年收益提升]；配文、痛点取 spec
- 引球工业园：metrics=[969kWp / 部分余电上网，有最大上网功率限制 / 250/522kWh / 900kVA]；chart=`dailyProfitOption({days:66,peak:595.1,seed:20260717,note:"统计周期 2 个月，2026-07-17 至 09-30"})`；tip="收益口径：以定时充放模式为对比基准，光伏上网电量按 0.453 元/kWh 计价。"；statBoxes=[0.426 元/(kWh·天) sub"66 天提升约 1.5 万元！" / 6.35% sub"定时 231,268.9 元 → 算法 216,586 元" / 23,829.4 kWh sub"最高收益日 8 月 9 日 595.1 元" / 149,100 元]
- 十四村产业园：metrics=[2400kWp / 余电上网，按节点电价交易 / 125/261kWh / 2400kVA]；chart=`typicalDaysOption()`；tip="关系观察：高节点电价场景的收益提升更明显；低价场景仍通过优化能量路径保持正增益。"；statBoxes=[0.496 元/(kWh·天) / 106.2% 电能流向优化收益提升 sub"5 个典型日合计" / 173,600 元]；收益标题「十四村项目典型日收益表现」
- 翠叶产业园：metrics=[1455kWp / 余电上网 / 1150/2330kWh / 4000kVA]；chart=`cuiyeOption()`；tip="收益口径：以售电侧定时充放为基准，金额看收益提升额。"；statBoxes=[0.146 元/(kWh·天) / 28.5% 整体改善比例 sub"累计口径；逐日平均提升 30.57%" / 1,077.2 元 最佳单日收益 sub"提升比例 52%" / 50,750 元]；收益标题「批零联动现货收益提升成果」

- [ ] **Step 3: 马来西亚工厂区块**：标题「马来西亚工厂（海外实践）」+ 配置行 + 4 数字卡（市电需量减少 466.1 kW sub"原始负荷峰值 1237.8kW → 接入后 771.7kW" / 18,644 林吉特 ≈ 28,525 元 预估月度需量电费削减收益 / 7.07 MWh 当日光伏发电量 / 0.893 MWh 储能全天放电）

- [ ] **Step 4: 案例汇总表**：白玻璃卡内 `<table>`，5 行数据取 spec 7.5 汇总表；表头渐变底白字；行 hover 浅蓝底

---

### Task 9: 试点流程页 `src/pages/MicrogridPage/Pilot/index.vue`

**Files:** Create: `src/pages/MicrogridPage/Pilot/index.vue`

按 spec 7.6：
1. **大标题**：「渠道试点 7 步 SOP 闭环：从筛选条件、收益仿真到跑通对账与批量复制」
2. **试点说明**：居中引用块（文案取规划 6.2）
3. **核心模块 A**：双卡横排：✅ 核心指标（bi-check-circle-fill 绿蓝渐变图标 + 4 项列表：光储配置比适宜/关口、光、储三表计量齐全/分时电价差、需量痛点显著/产权与资产权属清晰）；⚠️ 剔除红线（bi-exclamation-triangle-fill 橙图标 + 坚决剔除无控制权概念园 与 <100kW 超小散户）
4. **核心模块 B**：双卡横排：「01 仿真先行」未通过历史数据仿真计算出净增收益的项目不进场；「02 月报定音」首站实测 M&V 增益月报是打破信任壁垒、实现渠道批发放大的唯一凭证
5. **7 步流程**：768px 以上横向一行 7 卡（卡间渐变箭头 "→"，允许横向滚动），以下纵向；每卡：STEP 0N 渐变小字 + 标题加粗 + 描述（取规划 6.5）；**STEP 03 核心突出**：卡片用渐变蓝底白字 + glow 阴影 + 「核心」角标，其余为白玻璃卡

---

### Task 10: 构建校验

- [ ] **Step 1: 运行构建确认无报错**

Run: `npm run build`（frontend-code 根目录）
Expected: 构建成功，无 import/语法错误（echarts/gsap 已在依赖中，无需安装新包）

- [ ] **Step 2: 交付用户自测**（按用户约定，不代做浏览器验证）

---

## Self-Review 记录

- Spec 覆盖：spec 第 7 节 6 个页面 → Task 4-9 一一对应；路由 → Task 1；图片占位 → Task 2 Step 1 + 各页 mgImg；图表 → Task 3 + Task 5/8；验收标准 → Task 10。无遗漏。
- 占位符：无 TBD/TODO；文案均指向 spec 具体小节。
- 一致性：`mgImg`、`useEChart`、`dailyProfitOption/typicalDaysOption/cuiyeOption/loadVsPvOption` 命名在 Task 2/3 定义，Task 5/8 使用一致；路由 name/path 与 MicrogridNav 的 navItems 一致。
