<template>
  <div class="rev-page">
    <main class="rev-main">
      <div class="rev-inner">
        <!-- 页头 -->
        <header class="rev-hero" :style="heroStyle">
          <div class="rev-hero-content">
            <div class="rev-title-row">
              <h1>收益归因：每笔新增收益有据可查</h1>
              <span class="rev-badge">示例数据 · 非结算结果</span>
            </div>
            <p class="rev-subtitle">面向新能源子公司内部核算与工厂收益汇报</p>
          </div>
        </header>

        <!-- 筛选 -->
        <section class="rev-card rev-filter">
          <label class="rev-field">
            <span class="rev-field-label">项目：</span>
            <span class="rev-select-wrap">
              <select v-model="project" class="rev-select">
                <option
                  v-for="opt in projectOptions"
                  :key="opt.value"
                  :value="opt.value"
                >
                  {{ opt.label }}
                </option>
              </select>
              <i class="bi bi-chevron-down"></i>
            </span>
          </label>

          <label class="rev-field">
            <span class="rev-field-label">工厂：</span>
            <span class="rev-select-wrap">
              <select v-model="factory" class="rev-select">
                <option
                  v-for="opt in factoryOptions"
                  :key="opt.value"
                  :value="opt.value"
                >
                  {{ opt.label }}
                </option>
              </select>
              <i class="bi bi-chevron-down"></i>
            </span>
          </label>

          <label class="rev-field">
            <span class="rev-field-label">核算月份：</span>
            <span class="rev-select-wrap rev-month">
              <i class="bi bi-calendar3"></i>
              <select v-model="month" class="rev-select">
                <option
                  v-for="opt in monthOptions"
                  :key="opt.value"
                  :value="opt.value"
                >
                  {{ opt.value }}
                </option>
              </select>
              <i class="bi bi-chevron-down"></i>
            </span>
            <i
              class="bi bi-info-circle rev-info"
              title="按自然月核算，需量收益不逐日累加"
            ></i>
          </label>

          <label class="rev-check">
            <input type="checkbox" v-model="linked" />
            已关联月份
          </label>

          <span v-if="!linked" class="rev-preview">未关联月份 · 预览数据</span>

          <button type="button" class="rev-export" @click="exportReport">
            <i class="bi bi-download"></i>导出工厂收益报告
          </button>
        </section>

        <!-- 指标卡 -->
        <KpiCards :kpi="snapshot.kpi" />

        <!-- 左右两列独立排布，避免左右卡片高度差造成空白 -->
        <div class="rev-columns">
          <div class="rev-col">
            <CompositionPanel :data="snapshot" />
            <EventTracePanel
              :events="snapshot.events"
              :selected="selected"
              @update:selected="selected = $event"
            />
          </div>
          <div class="rev-col">
            <BasisPanel :rows="snapshot.basis" />
            <EventDetailPanel
              :event="selectedEvent"
              @prev="step(-1)"
              @next="step(1)"
            />
          </div>
        </div>
      </div>
    </main>

    <transition name="rev-toast">
      <div v-if="toast" class="rev-toast">
        <i class="bi bi-check-circle-fill"></i>{{ toast }}
      </div>
    </transition>
  </div>
</template>

<script setup>
import { computed, ref, watch } from "vue";
import KpiCards from "./components/KpiCards.vue";
import CompositionPanel from "./components/CompositionPanel.vue";
import BasisPanel from "./components/BasisPanel.vue";
import EventTracePanel from "./components/EventTracePanel.vue";
import EventDetailPanel from "./components/EventDetailPanel.vue";
import {
  buildSnapshot,
  projectOptions,
  factoryOptions,
  monthOptions,
} from "./mockData";

const project = ref("shengyou");
const factory = ref("all");
const month = ref("2026年09月");
const linked = ref(true);
const selected = ref(0);
const toast = ref("");
let toastTimer = null;

const snapshot = computed(() =>
  buildSnapshot({
    project: project.value,
    factory: factory.value,
    month: month.value,
  }),
);

const selectedEvent = computed(
  () => snapshot.value.events[selected.value] || null,
);

const showToast = (message) => {
  toast.value = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toast.value = ""), 2200);
};

watch([project, factory, month], () => {
  selected.value = 0;
  showToast(
    `数据已更新：${snapshot.value.factoryLabel} · ${snapshot.value.monthLabel}`,
  );
});

watch(linked, (value) => {
  showToast(value ? "已关联核算月份" : "已取消关联月份，仅预览示例数据");
});

const step = (delta) => {
  const count = snapshot.value.events.length;
  if (!count) return;
  selected.value = (selected.value + delta + count) % count;
};

const heroImage =
  "https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=" +
  encodeURIComponent(
    "aerial photography of a large solar panel array farm with a modern city skyline far in the background, bright clear daylight, blue sky, clean energy, wide panoramic view",
  ) +
  "&image_size=landscape_16_9";

const heroStyle = {
  backgroundImage: `linear-gradient(90deg, #f6fafe 0%, rgba(246, 250, 254, 0.94) 36%, rgba(246, 250, 254, 0.55) 62%, rgba(246, 250, 254, 0.1) 100%), url('${heroImage}')`,
};

const exportReport = () => {
  const data = snapshot.value;
  const rows = [
    ["收益归因工厂收益报告（示例数据 · 非结算结果）"],
    ["项目", data.projectLabel, "工厂", data.factoryLabel, "核算月份", data.monthLabel],
    ["调度新增收益（万元）", data.kpi.total.toFixed(2)],
    ["电度费节省（万元）", data.kpi.energy.toFixed(2)],
    ["需量费节省（万元）", data.kpi.demand.toFixed(2)],
    ["资产原有收益", "单独列示（不计入调度新增收益）"],
    [],
    ["运行时段", "工厂", "调度动作", "收益归因", "确认金额", "状态"],
    ...data.events.map((event) => [
      event.time,
      event.factory,
      event.action,
      event.attribution,
      event.amountText,
      event.status.label,
    ]),
  ];
  const csv =
    "\uFEFF" +
    rows
      .map((row) =>
        row
          .map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`)
          .join(","),
      )
      .join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `收益归因_${data.monthLabel}_${data.factoryLabel}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  showToast("工厂收益报告已导出（示例数据）");
};
</script>

<style lang="scss">
.rev-page {
  --rev-bg: #eef3f9;
  --rev-card: #ffffff;
  --rev-border: #e3ebf6;
  --rev-text: #16233d;
  --rev-text-2: #4b5f7d;
  --rev-muted: #8595ad;
  --rev-blue: #2f7de1;
  --rev-blue-deep: #1f66cf;
  --rev-purple: #a259f7;
  --rev-green: #12864a;
  --rev-amber: #c27a06;

  min-height: 100vh;
  background: var(--rev-bg);
  color: var(--rev-text);
  -webkit-font-smoothing: antialiased;
}

.rev-main {
  padding-top: 12px;
  padding-bottom: 36px;
}

.rev-inner {
  width: 100%;
  padding: 12px 14px 0;
}

/* ===== 页头 ===== */
.rev-hero {
  position: relative;
  overflow: hidden;
  display: flex;
  align-items: center;
  min-height: 94px;
  padding: 18px 24px;
  border-radius: 12px;
  border: 1px solid #e2ebf7;
  background-color: #f4f8fe;
  background-size: cover;
  background-position: center right;
  box-shadow: 0 8px 20px -16px rgba(23, 60, 120, 0.45);
}

.rev-hero-content {
  position: relative;
  z-index: 2;
}

.rev-title-row {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.rev-title-row h1 {
  margin: 0;
  font-size: 24px;
  font-weight: 800;
  letter-spacing: 0.2px;
  color: #16233d;
}

.rev-badge {
  padding: 3px 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.75);
  border: 1px solid #a9cbf5;
  color: #1f66cf;
  font-size: 11.5px;
  font-weight: 600;
  white-space: nowrap;
}

.rev-subtitle {
  margin: 7px 0 0;
  font-size: 12.5px;
  color: #5b6e8c;
}

/* ===== 筛选 ===== */
.rev-card {
  background: var(--rev-card);
  border: 1px solid var(--rev-border);
  border-radius: 12px;
  box-shadow: 0 2px 10px rgba(23, 60, 120, 0.05);
}

.rev-filter {
  margin-top: 10px;
  padding: 11px 16px;
  display: flex;
  align-items: center;
  gap: 18px;
  flex-wrap: wrap;
}

.rev-field {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  color: #3d5170;
}

.rev-field-label {
  white-space: nowrap;
}

.rev-select-wrap {
  position: relative;
  display: inline-flex;
  align-items: center;
}

.rev-select {
  appearance: none;
  -webkit-appearance: none;
  min-width: 168px;
  padding: 7px 30px 7px 11px;
  border: 1px solid #d9e3f1;
  border-radius: 7px;
  background: #fff;
  color: #24344e;
  font-size: 12.5px;
  font-family: inherit;
  cursor: pointer;
  outline: none;
  transition: 0.2s;
}

.rev-select:hover {
  border-color: #a9c6ec;
}

.rev-select:focus {
  border-color: var(--rev-blue);
  box-shadow: 0 0 0 3px rgba(47, 125, 225, 0.12);
}

.rev-select-wrap > .bi-chevron-down {
  position: absolute;
  right: 9px;
  font-size: 10px;
  color: #8a9ab3;
  pointer-events: none;
}

.rev-month .rev-select {
  min-width: 146px;
  padding-left: 30px;
}

.rev-month > .bi-calendar3 {
  position: absolute;
  left: 10px;
  font-size: 12px;
  color: #7b8ea9;
  pointer-events: none;
}

.rev-info {
  font-size: 12px;
  color: #9aabc3;
  cursor: help;
}

.rev-check {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 12.5px;
  color: #3d5170;
  cursor: pointer;
  user-select: none;
}

.rev-check input {
  width: 14px;
  height: 14px;
  accent-color: var(--rev-blue);
  cursor: pointer;
}

.rev-preview {
  padding: 2px 9px;
  border-radius: 999px;
  background: #fff6e5;
  border: 1px solid #f7dfac;
  color: #c27a06;
  font-size: 11.5px;
}

.rev-export {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 9px 16px;
  border: none;
  border-radius: 8px;
  background: linear-gradient(135deg, #35d6e6, #1fb8cc);
  color: #fff;
  font-size: 12.5px;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;
  box-shadow: 0 8px 16px -8px rgba(31, 184, 204, 0.9);
  transition: 0.2s;
}

.rev-export:hover {
  transform: translateY(-1px);
  box-shadow: 0 12px 20px -10px rgba(31, 184, 204, 0.95);
}

/* ===== 指标卡 ===== */
.rev-kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
  margin-top: 10px;
}

.rev-kpi {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 11px 14px;
  transition: 0.22s;
}

.rev-kpi:hover {
  transform: translateY(-2px);
  box-shadow: 0 12px 22px -16px rgba(23, 60, 120, 0.55);
}

.rev-kpi-icon {
  width: 42px;
  height: 42px;
  border-radius: 11px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  flex-shrink: 0;
}

.kpi-blue .rev-kpi-icon {
  background: linear-gradient(135deg, #eaf3ff, #d7e8ff);
  color: #2f7de1;
}

.kpi-sky .rev-kpi-icon {
  background: linear-gradient(135deg, #e8f6ff, #d3ecff);
  color: #1587d6;
}

.kpi-purple .rev-kpi-icon {
  background: linear-gradient(135deg, #f5ecff, #e9d9ff);
  color: #9a4ef2;
}

.rev-kpi-label {
  font-size: 12.5px;
  font-weight: 600;
  color: #5b6e8c;
}

.rev-kpi-value {
  margin-top: 2px;
  font-size: 30px;
  font-weight: 800;
  line-height: 1.15;
  letter-spacing: 0.2px;
  color: #2f6fd8;
}

.kpi-purple .rev-kpi-value {
  color: #9a4ef2;
}

.rev-kpi-unit {
  margin-left: 5px;
  font-size: 12px;
  font-weight: 500;
  color: var(--rev-muted);
}

.rev-kpi-text {
  margin-top: 4px;
  font-size: 19px;
  font-weight: 800;
  color: #1b2b46;
}

.rev-kpi-sub {
  margin-top: 3px;
  font-size: 10.5px;
  color: #95a5bb;
}

/* ===== 左右独立两列 ===== */
.rev-columns {
  display: grid;
  grid-template-columns: minmax(0, 1.06fr) minmax(0, 1fr);
  gap: 10px;
  margin-top: 10px;
  align-items: stretch;
}

.rev-col {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
  height: 100%;
}

/* ===== 卡片标题 ===== */
.rev-card-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}

.rev-card-head .bar {
  width: 4px;
  height: 15px;
  border-radius: 2px;
  background: linear-gradient(180deg, #5aa4f6, #2f7de1);
}

.rev-card-head h2 {
  margin: 0;
  font-size: 15px;
  font-weight: 700;
  color: #16233d;
}

.rev-head-hint {
  margin-left: auto;
  font-size: 11px;
  color: #95a5bb;
}

/* ===== 收益构成 ===== */
.rev-composition,
.rev-basis,
.rev-trace,
.rev-detail {
  padding: 13px 15px 14px;
}

/* 事件追溯卡片撑满左列剩余高度，表体填满剩余空间并竖向滚动 */
.rev-trace {
  position: relative;
  flex: 1;
  min-height: 340px;
}

.rev-table-scroll {
  position: absolute;
  top: 56px;
  bottom: 40px;
  left: 15px;
  right: 15px;
  overflow-y: auto;
  overflow-x: hidden;
  overscroll-behavior: contain;
}

.rev-table-scroll::-webkit-scrollbar {
  width: 6px;
}

.rev-table-scroll::-webkit-scrollbar-thumb {
  background: #d3e1f2;
  border-radius: 3px;
}

.rev-table-scroll::-webkit-scrollbar-thumb:hover {
  background: #b9cfe8;
}

.rev-trace .rev-footnote {
  position: absolute;
  left: 15px;
  right: 15px;
  bottom: 14px;
  margin: 0;
  padding-top: 0;
}

.rev-equation {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 13px;
  color: #5b6e8c;
}

.rev-equation b {
  font-size: 17px;
  font-weight: 800;
  letter-spacing: 0.2px;
}

.c-blue {
  color: #2f6fd8;
}

.c-purple {
  color: #9a4ef2;
}

.eq-label {
  color: var(--rev-text-2);
}

.eq-op {
  color: #93a5bd;
  font-weight: 700;
}

.eq-note {
  font-size: 11px;
  color: #93a5bd;
}

.rev-stack-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 10px;
}

.rev-stack {
  display: flex;
  flex: 1;
  height: 31px;
  min-width: 0;
}

.rev-seg {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 48px;
  color: #fff;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
  transition:
    width 0.5s cubic-bezier(0.4, 0, 0.2, 1),
    filter 0.2s;
}

.rev-seg:hover {
  filter: brightness(1.06);
}

.seg-energy {
  background: linear-gradient(90deg, #5aa4f6, #2f7de1);
  border-radius: 6px 0 0 6px;
}

.seg-demand {
  background: linear-gradient(90deg, #b478f9, #9a4ef2);
  border-radius: 0 6px 6px 0;
}

.seg-tip {
  position: absolute;
  bottom: calc(100% + 8px);
  left: 50%;
  transform: translate(-50%, 4px);
  opacity: 0;
  pointer-events: none;
  padding: 6px 9px;
  border-radius: 6px;
  background: #16233d;
  color: #fff;
  font-size: 11px;
  font-weight: 500;
  line-height: 1.5;
  white-space: nowrap;
  box-shadow: 0 8px 18px -8px rgba(10, 25, 50, 0.6);
  transition: 0.18s;
  z-index: 5;
}

.seg-tip::after {
  content: "";
  position: absolute;
  top: 100%;
  left: 50%;
  transform: translateX(-50%);
  border: 5px solid transparent;
  border-top-color: #16233d;
}

.rev-seg:hover .seg-tip {
  opacity: 1;
  transform: translate(-50%, 0);
}

.rev-stack-total {
  font-size: 16px;
  font-weight: 800;
  color: #16233d;
  white-space: nowrap;
}

.rev-legend {
  display: flex;
  align-items: center;
  gap: 18px;
  margin-top: 9px;
  font-size: 11px;
  color: #66768f;
}

.rev-legend span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.rev-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.dot-blue {
  background: #2f7de1;
}

.dot-purple {
  background: #9a4ef2;
}

.dot-green {
  background: #16a34a;
}

.dot-amber {
  background: #e0a020;
}

.rev-divider {
  height: 1px;
  background: #eef3fa;
  margin: 12px 0 10px;
}

.rev-sub-label {
  margin-bottom: 9px;
  font-size: 12px;
  font-weight: 700;
  color: #33415c;
}

.rev-attrib-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.45fr);
  gap: 9px;
}

.rev-attrib-card {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 9px 11px;
  border-radius: 8px;
  border: 1px solid #d9e8fb;
  background: linear-gradient(180deg, #f6fbff, #eaf3ff);
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition: 0.2s;
}

.rev-attrib-card:hover {
  border-color: #9dc4f2;
  box-shadow: 0 6px 14px -10px rgba(47, 125, 225, 0.7);
}

.rev-attrib-card.active {
  border-color: var(--rev-blue);
  box-shadow: 0 0 0 2px rgba(47, 125, 225, 0.16);
}

.attrib-icon {
  font-size: 17px;
  flex-shrink: 0;
}

.attrib-icon.blue {
  color: #2f7de1;
}

.attrib-title {
  font-size: 12px;
  font-weight: 600;
  color: #33415c;
}

.attrib-value {
  margin-top: 2px;
  font-size: 16px;
  font-weight: 800;
  line-height: 1.2;
  color: #2f6fd8;
}

.attrib-value span {
  font-size: 10.5px;
  font-weight: 500;
  color: var(--rev-muted);
}

.attrib-value em {
  margin-left: 3px;
  font-style: normal;
  font-size: 10px;
  font-weight: 500;
  color: #9aabc3;
}

.attrib-value.pending {
  color: #c27a06;
}

.rev-warn {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 9px 11px;
  border-radius: 8px;
  background: #fff8e8;
  border: 1px solid #f7dfac;
  color: #8a5a00;
}

.rev-warn i {
  margin-top: 2px;
  font-size: 13px;
  color: #e0a020;
  flex-shrink: 0;
}

.rev-warn p {
  margin: 0;
  font-size: 11px;
  line-height: 1.6;
}

.rev-attrib-note {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin: 9px 0 0;
  padding: 6px 9px;
  border-radius: 6px;
  border: 1px dashed #c5dcf7;
  background: #eef5ff;
  color: #4b6aa0;
  font-size: 11px;
  line-height: 1.6;
}

.rev-footnote {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 10px 0 0;
  font-size: 10.5px;
  color: #93a3ba;
}

/* ===== 表格 ===== */
.rev-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12.5px;
}

.rev-table th {
  padding: 8px 10px;
  background: #f4f8fe;
  border-bottom: 1px solid #e8eff8;
  color: #67788f;
  font-weight: 600;
  text-align: left;
  white-space: nowrap;
}

.rev-table td {
  padding: 8px 10px;
  border-bottom: 1px solid #eef3fa;
  color: #33415c;
}

.rev-table tbody tr:last-child td {
  border-bottom: none;
}

.rev-basis-table th:first-child,
.rev-event-table th:first-child {
  border-radius: 6px 0 0 6px;
}

.rev-basis-table th:last-child,
.rev-event-table th:last-child {
  border-radius: 0 6px 6px 0;
}

.basis-type {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-weight: 600;
  color: #26364f;
}

.basis-type i {
  font-size: 13px;
  color: #2f7de1;
}

.basis-desc {
  color: #5b6e8c;
}

.rev-pill {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 600;
  white-space: nowrap;
}

.pill-green {
  background: #e7f8ee;
  color: #12864a;
}

.pill-amber {
  background: #fff4e0;
  color: #bd7a08;
}

.pill-purple {
  background: #f4e9ff;
  color: #8b3ff0;
}

.basis-foot td {
  padding: 9px 10px;
  border-top: 1px dashed #e6eef8;
  border-bottom: none;
  background: #fbfdff;
  font-size: 11.5px;
  color: #5b6e8c;
}

.foot-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.foot-item i {
  color: #2f7de1;
}

.foot-item b {
  color: #26364f;
  font-weight: 600;
}

.foot-sep {
  margin: 0 10px;
  color: #cfdcec;
}

/* ===== 事件追溯 ===== */
.rev-event-table thead th {
  position: sticky;
  top: 0;
  z-index: 2;
  box-shadow: inset 0 -1px 0 #e8eff8;
}

.rev-event-table tbody tr {
  cursor: pointer;
  transition: background 0.18s;
}

.rev-event-table tbody tr:hover td {
  background: #f6faff;
}

.rev-event-table tbody tr.selected td {
  background: #eaf3ff;
}

.rev-event-table tbody tr.selected td:first-child {
  box-shadow: inset 2px 0 0 #2f7de1;
}

.time-cell,
.amount-cell {
  font-variant-numeric: tabular-nums;
}

.amount-cell {
  font-weight: 700;
  color: #26364f;
}

.status-dot {
  display: inline-block;
  width: 6px;
  height: 6px;
  margin-right: 5px;
  border-radius: 50%;
  vertical-align: 1px;
}

.status-text {
  font-size: 11.5px;
  color: var(--rev-text-2);
}

.rev-empty {
  padding: 22px 10px !important;
  text-align: center;
  color: #9aabc3;
  font-size: 12px;
}

/* ===== 事件详情 ===== */
.rev-detail-head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
}

.detail-chip {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 7px 12px;
  border-radius: 8px;
  border: 1px solid #dbeafe;
  background: #f2f8ff;
  color: #1f4f96;
  font-size: 12.5px;
  font-weight: 700;
}

.detail-chip i {
  color: #2f7de1;
}

.detail-nav {
  margin-left: auto;
  display: flex;
  gap: 6px;
}

.detail-nav button {
  width: 26px;
  height: 24px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid #dde7f4;
  border-radius: 6px;
  background: #fff;
  color: var(--rev-text-2);
  font-size: 11px;
  cursor: pointer;
  transition: 0.2s;
}

.detail-nav button:hover:not(:disabled) {
  border-color: #a9cbf5;
  background: #f4f9ff;
  color: var(--rev-blue);
}

.detail-nav button:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.rev-timeline {
  display: flex;
  align-items: center;
  gap: 10px;
}

.tl-node {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 7px 10px;
  border-radius: 8px;
  border: 1px solid #e6ecf5;
  background: #f6f8fc;
}

.tl-icon {
  width: 26px;
  height: 26px;
  border-radius: 7px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  flex-shrink: 0;
}

.tl-icon.blue {
  background: #e8f2ff;
  color: #2f7de1;
}

.tl-icon.purple {
  background: #f3e9ff;
  color: #9a4ef2;
}

.tl-body {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.tl-time {
  font-size: 12px;
  font-weight: 700;
  line-height: 1.25;
  color: #26364f;
}

.tl-label {
  font-size: 10.5px;
  color: #5b6e8c;
  white-space: nowrap;
}

.tl-sub {
  font-size: 9.5px;
  color: #9aabc3;
  white-space: nowrap;
}

.tl-arrow {
  position: relative;
  flex: 1;
  height: 2px;
  min-width: 24px;
  border-radius: 2px;
  background: linear-gradient(90deg, #c8a6ff, #8b5cf6);
}

.tl-arrow::after {
  content: "";
  position: absolute;
  right: -1px;
  top: 50%;
  transform: translateY(-50%);
  border-left: 8px solid #8b5cf6;
  border-top: 5px solid transparent;
  border-bottom: 5px solid transparent;
}

.rev-calc {
  margin-top: 12px;
}

.calc-title {
  font-size: 12px;
  font-weight: 700;
  color: #26364f;
}

.calc-line {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 6px;
  font-size: 12px;
  color: #5b6e8c;
}

.calc-item b {
  color: #26364f;
  font-weight: 700;
}

.calc-item.strong b {
  font-size: 14px;
  font-weight: 800;
  color: #2f6fd8;
}

.calc-op {
  color: #93a5bd;
  font-weight: 700;
}

.calc-note {
  display: flex;
  align-items: center;
  gap: 5px;
  margin: 7px 0 0;
  font-size: 10.5px;
  color: #93a3ba;
}

.rev-detail-tabs {
  display: flex;
  gap: 7px;
  margin-top: 12px;
}

.rev-detail-tabs button {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 11px;
  border: 1px solid #dde7f4;
  border-radius: 7px;
  background: #fff;
  color: var(--rev-text-2);
  font-size: 11.5px;
  font-family: inherit;
  cursor: pointer;
  transition: 0.2s;
}

.rev-detail-tabs button i {
  font-size: 12px;
}

.rev-detail-tabs button:hover {
  border-color: #a9cbf5;
  color: var(--rev-blue);
}

.rev-detail-tabs button.active {
  border-color: var(--rev-blue);
  background: #eef6ff;
  color: var(--rev-blue);
  font-weight: 600;
  box-shadow: 0 4px 10px -8px rgba(47, 125, 225, 0.9);
}

/* ===== 曲线 ===== */
.rev-chart-wrap {
  position: relative;
  margin-top: 10px;
}

.rev-chart {
  display: block;
  width: 100%;
  height: auto;
  overflow: visible;
}

.chart-grid line {
  stroke: #e9f0f9;
  stroke-width: 1;
}

.chart-grid text,
.chart-x text {
  fill: #a3b2c6;
  font-size: 9px;
}

.chart-cursor {
  stroke: #b9cbe4;
  stroke-width: 1;
  stroke-dasharray: 3 3;
}

.rev-chart-tooltip {
  position: absolute;
  top: 6px;
  transform: translateX(-50%);
  z-index: 4;
  padding: 7px 10px;
  border-radius: 7px;
  background: rgba(22, 35, 61, 0.94);
  color: #fff;
  font-size: 11px;
  line-height: 1.6;
  white-space: nowrap;
  pointer-events: none;
  box-shadow: 0 10px 22px -10px rgba(10, 25, 50, 0.7);
}

.tip-label {
  margin-bottom: 2px;
  font-weight: 700;
  color: #dbe8ff;
}

.tip-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.tip-row b {
  margin-left: auto;
  padding-left: 12px;
  font-variant-numeric: tabular-nums;
}

.rev-chart-legend {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 14px;
  margin-top: 2px;
  font-size: 10.5px;
  color: #6b7d95;
}

.rev-chart-legend span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.unit-note {
  margin-left: auto;
  color: #a3b2c6;
}

.rev-mini-table {
  margin-top: 10px;
}

.rev-mini-table th {
  font-size: 11px;
}

.rev-mini-table td {
  font-size: 11.5px;
}

.detail-empty {
  margin-top: 14px;
}

/* ===== toast ===== */
.rev-toast {
  position: fixed;
  left: 50%;
  bottom: 30px;
  transform: translateX(-50%);
  z-index: 200;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 18px;
  border-radius: 999px;
  background: rgba(22, 35, 61, 0.94);
  color: #fff;
  font-size: 12.5px;
  box-shadow: 0 16px 30px -14px rgba(10, 25, 50, 0.8);
}

.rev-toast i {
  color: #4ade80;
}

.rev-toast-enter-active,
.rev-toast-leave-active {
  transition: all 0.28s ease;
}

.rev-toast-enter-from,
.rev-toast-leave-to {
  opacity: 0;
  transform: translate(-50%, 10px);
}

/* ===== 响应式 ===== */
@media (max-width: 1200px) {
  .rev-kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .rev-columns {
    grid-template-columns: minmax(0, 1fr);
  }

  .rev-col {
    display: contents;
  }

  .rev-composition {
    order: 1;
  }

  .rev-basis {
    order: 2;
  }

  .rev-trace {
    order: 3;
  }

  .rev-detail {
    order: 4;
  }
}

@media (max-width: 760px) {
  .rev-inner {
    padding: 10px;
  }

  .rev-kpi-grid,
  .rev-attrib-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .rev-timeline {
    flex-direction: column;
    align-items: stretch;
  }

  .tl-arrow {
    display: none;
  }

  .rev-filter {
    gap: 12px;
  }

  .rev-export {
    width: 100%;
    margin-left: 0;
    justify-content: center;
  }

  .rev-title-row h1 {
    font-size: 17px;
  }
}
</style>
