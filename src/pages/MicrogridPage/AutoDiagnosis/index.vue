<template>
  <div class="dg-page">
    <div class="dg-wrap">
      <!-- 页头 -->
      <header class="dg-hero">
        <div class="dg-hero-text">
          <h1 class="dg-hero-title">
            运营自动分析：<span>持续发现并处理收益损失</span>
          </h1>
          <div class="dg-hero-sub-row">
            <span class="dg-demo-badge">拟交付能力 · 交互示意</span>
            <p class="dg-hero-sub">
              跨工厂持续巡检，聚合证据，按影响排序；运营人员聚焦关键异常与决策
            </p>
          </div>
        </div>

        <div class="dg-controls">
          <label class="dg-select">
            <select v-model="factory" aria-label="选择工厂">
              <option v-for="opt in factoryFilterOptions" :key="opt" :value="opt">
                {{ opt }}
              </option>
            </select>
            <i class="bi bi-chevron-down"></i>
          </label>
          <input
            class="dg-date"
            type="date"
            v-model="date"
            aria-label="选择日期"
          />
        </div>
      </header>

      <!-- 五步流程 -->
      <nav class="dg-steps" aria-label="诊断流程">
        <template v-for="(step, i) in steps" :key="step.no">
          <button
            type="button"
            class="dg-step"
            :class="{ active: activeStep === i }"
            @click="goStep(step, i)"
          >
            <span class="dg-step-no">{{ step.no }}</span>
            <span class="dg-step-title">{{ step.title }}</span>
          </button>
          <i v-if="i < steps.length - 1" class="bi bi-chevron-right dg-step-arrow"></i>
        </template>
      </nav>

      <!-- 指标 -->
      <section class="dg-kpi-grid">
        <article
          v-for="item in kpis"
          :key="item.key"
          class="dg-card dg-kpi"
          :class="`kpi-${item.tone}`"
        >
          <p class="dg-kpi-label">{{ item.label }}</p>
          <p class="dg-kpi-value">
            {{ item.display }}<span class="dg-kpi-unit">{{ item.unit }}</span>
          </p>
          <p class="dg-kpi-note">{{ item.note }}</p>
        </article>
      </section>

      <!-- 主体：左侧队列 + 右侧案例 -->
      <div class="dg-main">
        <div class="dg-col-left" id="dg-queue">
          <AnomalyQueue
            :items="queueItems"
            :selected-id="selectedId"
            @select="selectCase"
          />
        </div>

        <div class="dg-col-right">
          <CasePanel
            :data="currentCase"
            :date="date"
            @evidence="evidenceOpen = true"
            @approve="approveOpen = true"
          />
        </div>
      </div>

      <p class="dg-footer-note">{{ footerNote }}</p>
    </div>

    <!-- 证据弹窗 -->
    <transition name="dg-fade">
      <div v-if="evidenceOpen" class="dg-mask" @click.self="evidenceOpen = false">
        <div class="dg-modal">
          <header class="dg-modal-head">
            <h3>核查证据 · {{ currentCase.eventId }}</h3>
            <button type="button" class="dg-modal-close" @click="evidenceOpen = false">
              <i class="bi bi-x-lg"></i>
            </button>
          </header>
          <ul class="dg-evidence-list">
            <li v-for="(item, i) in currentCase.evidence" :key="`ev-${i}`">
              <span class="dg-evidence-no">{{ String(i + 1).padStart(2, "0") }}</span>
              <span class="dg-evidence-text">{{ item }}</span>
              <span class="dg-evidence-state">已归档</span>
            </li>
          </ul>
          <footer class="dg-modal-foot">
            <button type="button" class="dg-btn-ghost" @click="evidenceOpen = false">
              关闭
            </button>
          </footer>
        </div>
      </div>
    </transition>

    <!-- 人工审批弹窗 -->
    <transition name="dg-fade">
      <div v-if="approveOpen" class="dg-mask" @click.self="approveOpen = false">
        <div class="dg-modal">
          <header class="dg-modal-head">
            <h3>控制策略人工审批</h3>
            <button type="button" class="dg-modal-close" @click="approveOpen = false">
              <i class="bi bi-x-lg"></i>
            </button>
          </header>
          <p class="dg-modal-text">
            {{ currentCase.factory }}{{ currentCase.title }}：任何控制策略下发前，均需人工确认执行边界，演示环境不会实际下发指令。
          </p>
          <ul class="dg-approve-list">
            <li><i class="bi bi-shield-check"></i>确认安全约束与设备可用状态</li>
            <li><i class="bi bi-graph-up"></i>确认收益影响估算口径与置信度</li>
            <li><i class="bi bi-receipt"></i>确认指令回执与操作留痕</li>
          </ul>
          <footer class="dg-modal-foot">
            <button type="button" class="dg-btn-ghost" @click="approveOpen = false">
              取消
            </button>
            <button type="button" class="dg-btn-primary" @click="submitApprove">
              提交人工审批（演示）
            </button>
          </footer>
        </div>
      </div>
    </transition>

    <transition name="dg-toast">
      <div v-if="toast" class="dg-toast">{{ toast }}</div>
    </transition>
  </div>
</template>

<script setup>
import { computed, ref, watch } from "vue";
import AnomalyQueue from "./components/AnomalyQueue.vue";
import CasePanel from "./components/CasePanel.vue";
import {
  cases,
  factoryFilterOptions,
  footerNote,
  factoryCount,
  kpiMeta,
  steps,
} from "./mockData";

const factory = ref("全部工厂");
const date = ref("2026-10-30");
const selectedId = ref(cases[0].id);
const activeStep = ref(0);
const evidenceOpen = ref(false);
const approveOpen = ref(false);
const toast = ref("");

const queueItems = computed(() => {
  const list =
    factory.value === "全部工厂"
      ? cases
      : cases.filter((item) => item.factory === factory.value);
  return [...list].sort((a, b) => b.impact - a.impact);
});

const currentCase = computed(
  () => cases.find((item) => item.id === selectedId.value) || cases[0],
);

const kpis = computed(() => {
  const running = factory.value === "全部工厂" ? factoryCount : 1;
  const pending = queueItems.value.filter((item) => item.pending).length;
  const impact = queueItems.value.reduce((sum, item) => sum + item.impact, 0);
  const recovered = queueItems.value.reduce((sum, item) => sum + item.recovered, 0);
  const values = {
    factories: running,
    pending,
    impact: impact.toLocaleString(),
    recovered: recovered.toLocaleString(),
  };
  return kpiMeta.map((meta) => ({
    ...meta,
    display: values[meta.key],
  }));
});

const showToast = (message) => {
  toast.value = message;
};

watch(toast, (val) => {
  if (val) {
    window.clearTimeout(showToast.timer);
    showToast.timer = window.setTimeout(() => (toast.value = ""), 2400);
  }
});

watch(factory, () => {
  if (queueItems.value.length && !queueItems.value.some((i) => i.id === selectedId.value)) {
    selectedId.value = queueItems.value[0].id;
  }
  showToast(`已切换为「${factory.value}」的巡检结果（演示数据）`);
});

watch(date, (val) => {
  showToast(`已按 ${val} 重新巡检（演示数据）`);
});

const selectCase = (id) => {
  selectedId.value = id;
};

const goStep = (step, index) => {
  activeStep.value = index;
  const el = document.getElementById(step.target);
  if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
};

const submitApprove = () => {
  approveOpen.value = false;
  showToast("已提交人工审批（演示），本次不会实际下发控制指令");
};
</script>

<style lang="scss">
.dg-page {
  min-height: 100vh;
  background:
    radial-gradient(900px 420px at 18% 0%, rgba(59, 130, 246, 0.1), transparent 62%),
    radial-gradient(760px 380px at 88% 8%, rgba(34, 211, 238, 0.12), transparent 60%),
    #f2f6fc;
  padding-bottom: 20px;
}

.dg-wrap {
  width: 100%;
  padding: 18px 22px 0;
}

/* ---------- 页头 ---------- */
.dg-hero {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20px;
  flex-wrap: wrap;
}

.dg-hero-title {
  margin: 0;
  font-size: 25px;
  font-weight: 800;
  letter-spacing: 0.3px;
  color: #0d1e3a;

  span {
    color: #1a56d6;
  }
}

.dg-hero-sub-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-top: 10px;
}

.dg-hero-sub {
  margin: 0;
  font-size: 13px;
  color: #5a6b8c;
}

.dg-demo-badge {
  padding: 3px 10px;
  border: 1px solid #93c5fd;
  border-radius: 5px;
  background: #eaf2ff;
  color: #1d4ed8;
  font-size: 12px;
  white-space: nowrap;
}

.dg-controls {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.dg-select {
  position: relative;
  display: inline-flex;
  align-items: center;

  select {
    appearance: none;
    padding: 8px 34px 8px 14px;
    min-width: 122px;
    border: 1px solid #60a5fa;
    border-radius: 6px;
    background: #f4f9ff;
    color: #1a56d6;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    outline: none;
  }

  i {
    position: absolute;
    right: 12px;
    font-size: 11px;
    color: #1a56d6;
    pointer-events: none;
  }
}

.dg-date {
  padding: 8px 12px;
  border: 1px solid #60a5fa;
  border-radius: 6px;
  background: #f4f9ff;
  color: #1a56d6;
  font-size: 13px;
  font-weight: 600;
  outline: none;
  cursor: pointer;
}

/* ---------- 五步流程 ---------- */
.dg-steps {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 16px;
  overflow-x: auto;
  padding-bottom: 2px;
}

.dg-step {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  flex: 1 1 0;
  min-width: 150px;
  padding: 11px 14px;
  border: 1px solid #dbe7f7;
  border-radius: 7px;
  background: linear-gradient(180deg, #f6faff 0%, #eaf3fe 100%);
  cursor: pointer;
  text-align: left;
  transition: all 0.2s ease;

  &:hover {
    border-color: #93c5fd;
    transform: translateY(-1px);
  }

  &.active {
    border-color: #3b82f6;
    background: linear-gradient(180deg, #e8f2ff 0%, #d8e9ff 100%);
    box-shadow: 0 4px 12px rgba(37, 99, 235, 0.14);
  }
}

.dg-step-no {
  font-size: 18px;
  font-weight: 800;
  color: #1a56d6;
  letter-spacing: 0.5px;
}

.dg-step-title {
  font-size: 13.5px;
  font-weight: 700;
  color: #16325c;
}

.dg-step-arrow {
  flex: none;
  font-size: 12px;
  color: #9db4d4;
}

/* ---------- KPI ---------- */
.dg-kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
  margin-top: 12px;
}

.dg-card {
  background: #fff;
  border: 1px solid #e6eef9;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(23, 63, 121, 0.05);
}

.dg-kpi {
  padding: 12px 14px 11px;
  border-top: 2px solid transparent;

  &.kpi-blue {
    border-top-color: #3b82f6;
  }

  &.kpi-warn {
    border-top-color: #f59e0b;
  }

  &.kpi-orange {
    border-top-color: #f97316;
  }

  &.kpi-green {
    border-top-color: #10b981;
  }
}

.dg-kpi-label {
  margin: 0;
  font-size: 12px;
  color: #4a5c78;
}

.dg-kpi-value {
  margin: 4px 0 3px;
  font-size: 26px;
  font-weight: 800;
  line-height: 1.15;
  color: #16325c;
}

.kpi-warn .dg-kpi-value,
.kpi-orange .dg-kpi-value {
  color: #e8590c;
}

.kpi-green .dg-kpi-value {
  color: #0f9f6e;
}

.kpi-blue .dg-kpi-value {
  color: #1a56d6;
}

.dg-kpi-unit {
  margin-left: 6px;
  font-size: 12px;
  font-weight: 500;
  color: #7186a3;
}

.dg-kpi-note {
  margin: 0;
  font-size: 11.5px;
  color: #8b9cb5;
}

/* ---------- 主体 ---------- */
.dg-main {
  display: grid;
  grid-template-columns: 360px minmax(0, 1fr);
  gap: 12px;
  margin-top: 12px;
  align-items: stretch;
}

.dg-col-left,
.dg-col-right {
  min-width: 0;
}

.dg-col-left {
  height: 100%;
}

/* 左侧队列 */
.dg-queue {
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: 14px 14px 16px;
}

.dg-card-head {
  margin-bottom: 10px;
}

.dg-card-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  font-size: 15px;
  font-weight: 800;
  color: #16325c;
}

.dg-title-bar {
  display: inline-block;
  width: 4px;
  height: 15px;
  border-radius: 2px;
  background: linear-gradient(180deg, #3b82f6, #22d3ee);
}

.dg-card-sub {
  margin: 4px 0 0 12px;
  font-size: 12px;
  color: #8b9cb5;
}

.dg-queue-list {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 8px;
}

.dg-queue-item {
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  justify-content: center;
  width: 100%;
  min-height: 84px;
  padding: 11px 12px;
  border: 1px solid #e6eef9;
  border-radius: 7px;
  background: #fbfdff;
  text-align: left;
  cursor: pointer;
  transition: all 0.18s ease;

  &:hover {
    border-color: #bcd5f5;
    background: #f5faff;
  }

  &.active {
    border-color: #3b82f6;
    background: #eaf3ff;
    box-shadow: inset 0 0 0 1px rgba(59, 130, 246, 0.25);
  }

  /* 仅一条异常时不再拉伸，避免过高 */
  &:only-child {
    flex: 0 0 auto;
  }
}

.dg-queue-name {
  margin: 0;
  font-size: 14px;
  font-weight: 700;
  color: #13294b;
}

.dg-sep {
  margin: 0 5px;
  color: #b6c7dd;
  font-weight: 400;
}

.dg-queue-meta {
  margin: 4px 0 0;
  font-size: 12px;
  font-weight: 600;
  color: #e8590c;
}

.dg-queue-desc {
  margin: 4px 0 0;
  font-size: 11.5px;
  color: #7b8ca6;
}

.dg-queue-empty {
  margin: 8px 0;
  font-size: 12px;
  color: #8b9cb5;
  text-align: center;
}

.dg-team {
  margin-top: auto;
  padding-top: 14px;
  border-top: 1px solid #eef4fc;
}

.dg-team-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 10px;
  font-size: 13.5px;
  font-weight: 700;
  color: #16325c;
}

.dg-team-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 12px;
}

.dg-team-name {
  margin: 0;
  font-size: 12.5px;
  font-weight: 700;
  color: #1a56d6;
}

.dg-team-desc {
  margin: 2px 0 0;
  font-size: 11.5px;
  color: #8b9cb5;
}

/* 右侧案例 */
.dg-case {
  padding: 14px 16px 16px;
}

.dg-case-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.dg-case-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  font-size: 15.5px;
  font-weight: 800;
  color: #16325c;
}

.dg-case-meta {
  margin: 5px 0 0 12px;
  font-size: 11.5px;
  color: #7b8ca6;
}

.dg-case-badges {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.dg-chip {
  padding: 3px 10px;
  border-radius: 4px;
  font-size: 11.5px;
  font-weight: 600;
  border: 1px solid transparent;
}

.chip-blue {
  color: #1d4ed8;
  background: #eaf2ff;
  border-color: #bfdbfe;
}

.chip-green {
  color: #0f766e;
  background: #ecfdf5;
  border-color: #a7f3d0;
}

.chip-amber {
  color: #b45309;
  background: #fffbeb;
  border-color: #fde68a;
}

.dg-case-body {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 320px;
  gap: 14px;
  margin-top: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid #eef4fc;
}

.dg-case-chart {
  min-width: 0;
}

.dg-chart-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.dg-chart-title {
  margin: 0;
  font-size: 13px;
  font-weight: 700;
  color: #16325c;
}

.dg-chart-legend {
  display: flex;
  gap: 16px;
}

.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  color: #6b7f9c;
}

.legend-line {
  display: inline-block;
  width: 26px;
  height: 0;
  border-top: 2px solid #3b82f6;
}

.legend-actual {
  border-top-color: #f59e0b;
}

.legend-expected {
  border-top-style: dashed;
}

.dg-chart-svg {
  display: block;
  width: 100%;
  height: auto;
  margin-top: 6px;
}

.dg-axis {
  .axis-line {
    stroke: #e8eff9;
    stroke-width: 1;
  }

  .axis-text {
    fill: #94a6bf;
    font-size: 10px;
  }
}

.dg-chart-band {
  fill: rgba(245, 158, 11, 0.12);
}

.dg-chart-band-text {
  fill: #c27400;
  font-size: 11px;
  font-weight: 600;
}

.dg-line-expected {
  fill: none;
  stroke: #3b82f6;
  stroke-width: 2;
  stroke-dasharray: 5 4;
}

.dg-line-actual {
  fill: none;
  stroke: #f59e0b;
  stroke-width: 2.4;
  stroke-linejoin: round;
}

.dg-line-recovered {
  fill: none;
  stroke: #10b981;
  stroke-width: 2.4;
  stroke-linejoin: round;
}

.dg-recover-mark {
  stroke: #cbd5e1;
  stroke-width: 1;
  stroke-dasharray: 3 3;
}

.dg-chart-foot {
  margin: 4px 0 0;
  font-size: 11px;
  color: #94a6bf;
  line-height: 1.6;
}

/* 收益影响 */
.dg-impact {
  padding: 12px 14px;
  border: 1px solid #eef4fc;
  border-radius: 7px;
  background: #fbfdff;
}

.dg-impact-title {
  margin: 0;
  font-size: 12.5px;
  font-weight: 700;
  color: #16325c;
}

.dg-impact-value {
  margin: 6px 0 8px;
  font-size: 30px;
  font-weight: 800;
  line-height: 1;
  color: #e8590c;
}

.dg-yen {
  font-size: 20px;
  margin-right: 2px;
}

.dg-impact-rows {
  margin: 0;
  padding: 0;
  list-style: none;

  li {
    font-size: 12px;
    color: #445a79;
    line-height: 1.7;
  }
}

.dg-impact-note {
  margin: 6px 0 0;
  font-size: 11px;
  color: #8b9cb5;
  line-height: 1.6;
}

.dg-impact-disclaimer {
  margin: 8px 0 0;
  padding-top: 8px;
  border-top: 1px dashed #f0d7b6;
  font-size: 11.5px;
  color: #e8590c;
}

/* 原因 + 建议 */
.dg-case-cols {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 16px;
  padding: 12px 0;
  border-bottom: 1px solid #eef4fc;
}

.dg-panel-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 10px;
  font-size: 13px;
  font-weight: 800;
  color: #16325c;
}

.dg-panel-tag {
  padding: 1px 8px;
  border-radius: 4px;
  background: #eef4ff;
  color: #4b6b9f;
  font-size: 10.5px;
  font-weight: 500;
}

.dg-cause-list {
  margin: 0;
}

.dg-cause-row {
  display: grid;
  grid-template-columns: 84px minmax(0, 1fr);
  gap: 8px;
  padding: 4px 0;

  dt {
    font-size: 12px;
    color: #7b8ca6;
  }

  dd {
    margin: 0;
    font-size: 12px;
    color: #2b3f5c;
  }
}

.dg-cause-note {
  margin: 8px 0 0;
  font-size: 11.5px;
  color: #d97706;
}

.dg-action-list {
  margin: 0;
  padding: 0;
  list-style: none;
  counter-reset: none;

  li {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    padding: 3px 0;
    font-size: 12px;
    color: #2b3f5c;
    line-height: 1.6;
  }
}

.dg-action-no {
  flex: none;
  width: 16px;
  height: 16px;
  margin-top: 1px;
  border-radius: 50%;
  background: #eaf2ff;
  color: #1a56d6;
  font-size: 10.5px;
  font-weight: 700;
  line-height: 16px;
  text-align: center;
}

.dg-action-foot {
  display: flex;
  justify-content: flex-end;
  margin-top: 10px;
}

.dg-approve {
  padding: 6px 12px;
  border: 1px dashed #f59e0b;
  border-radius: 5px;
  background: #fffbeb;
  color: #b45309;
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;

  &:hover {
    background: #fef3c7;
  }
}

/* 恢复跟踪 */
.dg-recovery-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 10px;

  .dg-panel-title {
    margin: 0;
  }
}

.dg-evidence-link {
  padding: 0;
  border: none;
  background: none;
  color: #1a56d6;
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;

  &:hover {
    text-decoration: underline;
  }
}

.dg-case-cols + .dg-recovery {
  padding-top: 12px;
}

.dg-timeline {
  display: flex;
  align-items: flex-start;
  gap: 0;

  .dg-mile {
    position: relative;
    flex: 1 1 0;
    padding-top: 12px;

    &::before {
      content: "";
      position: absolute;
      top: 4px;
      left: 0;
      right: 0;
      border-top: 1px dashed #d9e5f4;
    }

    &:first-child::before {
      left: 8px;
    }

    &:last-child::before {
      right: calc(100% - 8px);
    }
  }
}

.dg-mile-dot {
  position: absolute;
  top: 0;
  left: 0;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #3b82f6;
  box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.14);
}

.dg-mile.done .dg-mile-dot {
  background: #10b981;
  box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.16);
}

.dg-mile-time {
  display: block;
  font-size: 11px;
  font-weight: 700;
  color: #1a56d6;
}

.dg-mile.done .dg-mile-time {
  color: #0f9f6e;
}

.dg-mile-label {
  display: block;
  margin-top: 1px;
  padding-right: 8px;
  font-size: 11.5px;
  color: #4a5c78;
}

.dg-recovery-headline {
  margin: 12px 0 0;
  font-size: 12.5px;
  font-weight: 700;
  color: #0f9f6e;
}

.dg-recovery-note {
  margin: 4px 0 0;
  font-size: 11.5px;
  color: #8b9cb5;
}

.dg-recovery-basis {
  margin: 4px 0 0;
  font-size: 11px;
  color: #a3b2c8;
}

.dg-footer-note {
  margin: 14px 0 0;
  text-align: center;
  font-size: 11px;
  color: #9aabc2;
}

/* ---------- 弹窗 ---------- */
.dg-mask {
  position: fixed;
  inset: 0;
  z-index: 1200;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: rgba(13, 30, 58, 0.42);
}

.dg-modal {
  width: 100%;
  max-width: 520px;
  padding: 18px 20px 16px;
  border-radius: 10px;
  background: #fff;
  box-shadow: 0 24px 60px rgba(13, 30, 58, 0.24);
}

.dg-modal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 10px;
  border-bottom: 1px solid #eef4fc;

  h3 {
    margin: 0;
    font-size: 15px;
    font-weight: 800;
    color: #16325c;
  }
}

.dg-modal-close {
  padding: 2px 4px;
  border: none;
  background: none;
  color: #8b9cb5;
  cursor: pointer;
}

.dg-modal-text {
  margin: 12px 0 10px;
  font-size: 12.5px;
  color: #4a5c78;
  line-height: 1.7;
}

.dg-evidence-list {
  margin: 12px 0 0;
  padding: 0;
  list-style: none;

  li {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 0;
    border-bottom: 1px dashed #eef4fc;
    font-size: 12.5px;
    color: #2b3f5c;
  }
}

.dg-evidence-no {
  color: #9db4d4;
  font-size: 11px;
}

.dg-evidence-text {
  flex: 1;
}

.dg-evidence-state {
  font-size: 11px;
  color: #0f9f6e;
}

.dg-approve-list {
  margin: 10px 0 0;
  padding: 0;
  list-style: none;

  li {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 0;
    font-size: 12.5px;
    color: #2b3f5c;

    i {
      color: #3b82f6;
    }
  }
}

.dg-modal-foot {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 16px;
}

.dg-btn-ghost,
.dg-btn-primary {
  padding: 8px 16px;
  border-radius: 6px;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
}

.dg-btn-ghost {
  border: 1px solid #dbe7f7;
  background: #fff;
  color: #4a5c78;
}

.dg-btn-primary {
  border: 1px solid #1a56d6;
  background: #1a56d6;
  color: #fff;
}

.dg-toast {
  position: fixed;
  left: 50%;
  bottom: 40px;
  z-index: 1300;
  transform: translateX(-50%);
  padding: 10px 18px;
  border-radius: 8px;
  background: rgba(13, 30, 58, 0.9);
  color: #fff;
  font-size: 12.5px;
  box-shadow: 0 10px 30px rgba(13, 30, 58, 0.28);
}

.dg-fade-enter-active,
.dg-fade-leave-active {
  transition: opacity 0.18s ease;
}

.dg-fade-enter-from,
.dg-fade-leave-to {
  opacity: 0;
}

.dg-toast-enter-active,
.dg-toast-leave-active {
  transition: all 0.24s ease;
}

.dg-toast-enter-from,
.dg-toast-leave-to {
  opacity: 0;
  transform: translate(-50%, 8px);
}

/* ---------- 响应式 ---------- */
@media (max-width: 1200px) {
  .dg-main {
    grid-template-columns: minmax(0, 1fr);
  }

  .dg-kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .dg-case-body {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 768px) {
  .dg-wrap {
    padding: 14px 12px 0;
  }

  .dg-hero-title {
    font-size: 20px;
  }

  .dg-step {
    min-width: 128px;
  }

  .dg-case-cols {
    grid-template-columns: minmax(0, 1fr);
  }

  .dg-timeline {
    flex-direction: column;
    gap: 10px;

    .dg-mile {
      padding-top: 0;
      padding-left: 18px;

      &::before {
        display: none;
      }
    }
  }

  .dg-mile-dot {
    top: 4px;
  }
}
</style>
