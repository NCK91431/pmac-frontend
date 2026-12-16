# 签约指导公式与数据来源说明页 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 新增静态页面 `/signing-guidance/formulas`，按计算链路展示签约指导全部公式、变量含义与数据来源（页面 → 卡片 → 中文标签），不出现英文字段名、不发请求。

**Architecture:** 内容与视图分离：`formulas.js` 存放分区与公式条目结构化数据（公式 HTML、变量、来源、备注），`index.vue` 只负责布局、锚点导航、卡片渲染与来源路由跳转。路由与侧边栏菜单在 `router/index.js` 注册。样式沿用浅灰底 + 白卡片 + 蓝色强调，公式分数用 CSS 实现，不引入依赖。

**Tech Stack:** Vue 3 `<script setup>`、Vue Router、Element Plus（仅布局容器可复用，非必需）、原生 CSS。

**Spec:** `docs/superpowers/specs/2026-12-02-signing-formula-source-doc-design.md`（公式内容与来源写法的唯一权威来源）

---

## File Structure

- Create: `src/pages/FormulaDocPage/formulas.js` — 七个分区的结构化内容
- Create: `src/pages/FormulaDocPage/index.vue` — 页面骨架、锚点导航、卡片渲染
- Modify: `src/router/index.js` — 新增路由与侧边栏菜单项

---

### Task 1: 注册路由与菜单

**Files:**
- Modify: `src/router/index.js`（路由数组约 580~630 行；侧边栏「27年签约指导」约 706~717 行）

- [ ] **Step 1: 新增路由**

在 `/signing-guidance` 路由之后插入：

```js
        {
            path: "/signing-guidance/formulas",
            name: "SigningGuidanceFormulas",
            component: () => import("@/pages/FormulaDocPage/index.vue"),
            meta: {
                module: "trading",
                permission: "internal",
                breadcrumb: { title: "公式说明", icon: "bi bi-journal-text" },
            },
        },
```

- [ ] **Step 2: 新增侧边栏菜单项**

在「27年签约指导」children 中，「签约指导」之后插入：

```js
                    { title: "公式说明", route: "/signing-guidance/formulas" },
```

- [ ] **Step 3: 验证路由可达**

Run: `PATH=/Users/guansiyu/.nvm/versions/node/v20.19.0/bin:$PATH npx vite build`
Expected: 构建成功（此时页面文件尚不存在会失败，Task 2/3 完成后再跑）

---

### Task 2: 公式数据文件

**Files:**
- Create: `src/pages/FormulaDocPage/formulas.js`

- [ ] **Step 1: 定义数据结构**

导出 `formulaSections` 数组，每项结构固定：

```js
export const formulaSections = [
    {
        id: "basics", // 锚点 ID，稳定不改
        title: "一、基础量与价格口径",
        summary: "电量、分时比例与年度结算均价的口径。",
        items: [
            {
                name: "月电量",
                formula: "Q = Σ q<sub>h</sub>，h = 1…24",
                vars: ["q_h：第 h 时的电量，单位 MWh"],
                sources: [
                    { label: "签约指导页 → 客户与用电数据 → 逐日分时电量", to: "/signing-guidance" },
                ],
                notes: ["按客户、按月汇总；无分时数据的月份不纳入测算。"],
            },
        ],
    },
];
```

`formula` 字段允许使用 `<sub>`、`<sup>`、以及分数结构：

```html
<span class="frac"><span class="num">分子</span><span class="den">分母</span></span>
```

- [ ] **Step 2: 录入七个分区**

按 spec 的「分区与公式内容」逐条录入，分区顺序与 ID 固定为：

1. `basics` 一、基础量与价格口径
2. `standard` 二、标准平价套餐
3. `bid` 三、竞价套餐与封顶
4. `peakvalley` 四、峰谷调节
5. `cost` 五、购电成本
6. `margin` 六、零售收入与毛利
7. `curve` 七、每家各最优曲线

每个公式项必须同时有 `name`、`formula`、`vars`、`sources`、`notes`；来源文案严格使用 spec「数据来源写法约定」的 `页面 → 卡片 → 中文标签` 格式，禁止英文标识符。

- [ ] **Step 3: 内容自检**

Run: `grep -nE "[a-zA-Z_]{4,}" src/pages/FormulaDocPage/formulas.js`
Expected: 仅命中合法英文（如 MWh、CSS 类名、路由字符串、变量符号），不得出现 `settle_price`、`month_weight` 等字段名。

---

### Task 3: 页面组件

**Files:**
- Create: `src/pages/FormulaDocPage/index.vue`

- [ ] **Step 1: 页面骨架**

```vue
<template>
    <div class="formula-doc-page">
        <header class="doc-header">
            <h2>签约指导公式与数据来源</h2>
            <p>价格单位 元/MWh，电量单位 MWh，金额在页面按万元展示；本页为静态口径说明，不读取当前配置。</p>
        </header>

        <nav class="doc-nav">
            <button
                v-for="section in formulaSections"
                :key="section.id"
                :class="{ active: activeId === section.id }"
                @click="scrollTo(section.id)"
            >
                {{ section.title }}
            </button>
        </nav>

        <main class="doc-body">
            <section
                v-for="section in formulaSections"
                :id="section.id"
                :key="section.id"
                class="doc-section"
            >
                <h3>{{ section.title }}</h3>
                <p class="section-summary">{{ section.summary }}</p>

                <article v-for="item in section.items" :key="item.name" class="formula-card">
                    <h4>{{ item.name }}</h4>
                    <div class="formula" v-html="item.formula" />
                    <dl class="vars">
                        <dt>变量含义</dt>
                        <dd v-for="line in item.vars" :key="line">{{ line }}</dd>
                    </dl>
                    <dl class="sources">
                        <dt>数据来源</dt>
                        <dd v-for="src in item.sources" :key="src.label">
                            <router-link v-if="src.to" :to="src.to">{{ src.label }}</router-link>
                            <span v-else>{{ src.label }}</span>
                        </dd>
                    </dl>
                    <p v-for="note in item.notes" :key="note" class="note">{{ note }}</p>
                </article>
            </section>
        </main>
    </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from "vue";
import { formulaSections } from "./formulas";

const activeId = ref(formulaSections[0]?.id || "");
let observer = null;

const scrollTo = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
};

onMounted(() => {
    observer = new IntersectionObserver(
        (entries) => {
            const visible = entries
                .filter((entry) => entry.isIntersecting)
                .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
            if (visible[0]) activeId.value = visible[0].target.id;
        },
        { rootMargin: "-96px 0px -60% 0px", threshold: [0, 0.2, 1] }
    );
    formulaSections.forEach((section) => {
        const el = document.getElementById(section.id);
        if (el) observer.observe(el);
    });
});

onBeforeUnmount(() => observer?.disconnect());
</script>
```

- [ ] **Step 2: 样式**

在同一个 `<style scoped>` 中实现：

- 页面底色 `#f6f8fb`，内容最大宽度 1120px 居中
- `.doc-nav` 左侧固定（`position: sticky; top: 88px`），宽度 200px；`.doc-body` 自适应；整体 flex 布局
- 窄屏 `@media (max-width: 960px)`：改为纵向，`.doc-nav` 横向滚动、`position: static`
- `.formula` 使用等宽感字体、浅蓝底、`overflow-x: auto`
- 分数样式：

```css
.frac {
    display: inline-flex;
    flex-direction: column;
    vertical-align: middle;
    text-align: center;
    margin: 0 2px;
}
.frac .num {
    border-bottom: 1px solid currentColor;
    padding: 0 2px;
}
.frac .den {
    padding: 0 2px;
}
```

- [ ] **Step 3: 构建验证**

Run: `PATH=/Users/guansiyu/.nvm/versions/node/v20.19.0/bin:$PATH npx vite build`
Expected: `✓ built in ...`，无报错

---

### Task 4: 页面验收

**Files:** 无（仅验证）

- [ ] **Step 1: 路由与菜单**

打开 `http://localhost:5173/signing-guidance/formulas`，确认：
- 侧边栏「27年签约指导 → 公式说明」高亮
- 面包屑显示「公式说明」

- [ ] **Step 2: 内容完整性**

逐项核对 spec 的七个分区与公式条目：
- 每个卡片都有公式、变量含义、数据来源、备注
- 来源格式为 `页面 → 卡片 → 中文标签`
- 全页无英文字段名（可用浏览器页内搜索 `_` 抽查）

- [ ] **Step 3: 交互与响应式**

- 点击左侧导航能平滑滚动到对应分区
- 滚动时导航高亮跟随
- 来源链接能跳到 `/market-config` 或 `/signing-guidance`
- 窗口缩到 375px 宽，无横向溢出，导航可横向滚动

- [ ] **Step 4: 确认无网络请求**

打开浏览器开发者工具 Network 面板，刷新页面：
- 除静态资源与已有全局请求外，本页不新增接口调用

---

## 验证命令汇总

```bash
PATH=/Users/guansiyu/.nvm/versions/node/v20.19.0/bin:$PATH npx vite build
```
