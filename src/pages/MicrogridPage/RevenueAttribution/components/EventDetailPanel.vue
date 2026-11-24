<template>
  <section class="rev-card rev-detail">
    <header class="rev-detail-head">
      <span class="detail-chip">
        <i class="bi bi-clipboard-data"></i>
        事件详情 · {{ event ? event.id : "暂无事件" }}
      </span>
      <div class="detail-nav">
        <button type="button" :disabled="!event" @click="$emit('prev')">
          <i class="bi bi-chevron-left"></i>
        </button>
        <button type="button" :disabled="!event" @click="$emit('next')">
          <i class="bi bi-chevron-right"></i>
        </button>
      </div>
    </header>

    <template v-if="event">
      <div class="rev-timeline">
        <div class="tl-node">
          <span class="tl-icon blue"><i class="bi bi-clock"></i></span>
          <span class="tl-body">
            <span class="tl-time">{{ event.detail.from.time }}</span>
            <span class="tl-label">{{ event.detail.from.label }}</span>
            <span class="tl-sub">{{ event.detail.from.sub }}</span>
          </span>
        </div>
        <div class="tl-arrow"></div>
        <div class="tl-node">
          <span class="tl-icon purple"><i class="bi bi-battery-charging"></i></span>
          <span class="tl-body">
            <span class="tl-time">{{ event.detail.to.time }}</span>
            <span class="tl-label">{{ event.detail.to.label }}</span>
            <span class="tl-sub">{{ event.detail.to.sub }}</span>
          </span>
        </div>
      </div>

      <div class="rev-calc">
        <div class="calc-title">收益计算（示例）</div>
        <div class="calc-line">
          <template v-for="(token, i) in event.detail.calc" :key="i">
            <span v-if="token.op" class="calc-op">{{ token.op }}</span>
            <span v-else class="calc-item" :class="{ strong: token.strong }">
              {{ token.label }} <b>{{ token.value }}</b>
            </span>
          </template>
        </div>
        <p class="calc-note">
          <i class="bi bi-info-circle"></i>{{ event.detail.note }}
        </p>
      </div>

      <div class="rev-detail-tabs">
        <button
          v-for="tab in tabs"
          :key="tab.key"
          type="button"
          :class="{ active: activeTab === tab.key }"
          @click="activeTab = tab.key"
        >
          <i :class="tab.icon"></i>{{ tab.label }}
        </button>
      </div>

      <!-- 计量曲线 -->
      <div v-if="activeTab === 'curve'" class="rev-chart-wrap">
        <template v-if="chart">
          <div class="rev-chart-tooltip" v-if="hoverData" :style="tooltipStyle">
            <div class="tip-label">{{ timeText }}</div>
            <div
              class="tip-row"
              v-for="item in hoverData.items"
              :key="item.name"
            >
              <i class="rev-dot" :style="{ background: item.color }"></i>
              {{ item.name }}
              <b>{{ item.value.toLocaleString("zh-CN") }} {{ chart.unit }}</b>
            </div>
          </div>
          <svg :viewBox="`0 0 ${chart.W} ${chart.H}`" class="rev-chart">
            <defs>
              <linearGradient id="revAreaFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#2f7de1" stop-opacity="0.28" />
                <stop offset="100%" stop-color="#2f7de1" stop-opacity="0.02" />
              </linearGradient>
            </defs>

            <g class="chart-grid">
              <g v-for="tick in chart.ticks" :key="`g-${tick.v}`">
                <line
                  :x1="chart.padL"
                  :x2="chart.W - chart.padR"
                  :y1="tick.y"
                  :y2="tick.y"
                />
                <text :x="chart.padL - 8" :y="tick.y + 3" text-anchor="end">
                  {{ Math.round(tick.v).toLocaleString("zh-CN") }}
                </text>
              </g>
            </g>

            <path :d="chart.area" fill="url(#revAreaFill)" />

            <g v-for="line in chart.lines" :key="line.name">
              <path
                :d="line.d"
                fill="none"
                :stroke="line.color"
                stroke-width="2"
                stroke-linejoin="round"
                stroke-linecap="round"
                :stroke-dasharray="line === chart.lines[0] ? '' : '5 4'"
              />
            </g>

            <line
              v-if="hoverData"
              :x1="hoverData.x"
              :x2="hoverData.x"
              :y1="chart.padT"
              :y2="chart.bottom"
              class="chart-cursor"
            />
            <g v-if="hoverData">
              <circle
                v-for="item in hoverData.items"
                :key="`dot-${item.name}`"
                :cx="hoverData.x"
                :cy="item.y"
                r="3.5"
                :fill="item.color"
                stroke="#fff"
                stroke-width="1.5"
              />
            </g>

            <g class="chart-x">
              <text
                v-for="tick in chart.xTicks"
                :key="`x-${tick.label}`"
                :x="tick.x"
                :y="chart.H - 7"
                text-anchor="middle"
              >
                {{ tick.label }}
              </text>
            </g>

            <rect
              :x="chart.padL"
              :y="chart.padT"
              :width="chart.plotW"
              :height="chart.plotH"
              fill="transparent"
              @mousemove="onMove"
              @mouseleave="hoverIndex = null"
            />
          </svg>

          <div class="rev-chart-legend">
            <span v-for="line in chart.lines" :key="line.name">
              <i class="rev-dot" :style="{ background: line.color }"></i>
              {{ line.name }}
            </span>
            <span class="unit-note">单位：{{ chart.unit }}</span>
          </div>
        </template>
        <div v-else class="rev-empty">暂无计量曲线数据</div>
      </div>

      <!-- 调度日志 -->
      <table v-else-if="activeTab === 'logs'" class="rev-table rev-mini-table">
        <thead>
          <tr>
            <th>时间</th>
            <th>动作</th>
            <th>记录</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(log, i) in event.detail.logs" :key="i">
            <td>{{ log.time }}</td>
            <td>{{ log.action }}</td>
            <td>{{ log.power || log.note || "—" }}</td>
          </tr>
        </tbody>
      </table>

      <!-- 计算明细 -->
      <table v-else class="rev-table rev-mini-table">
        <thead>
          <tr>
            <th>计算项</th>
            <th>取值</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in event.detail.breakdown" :key="row.item">
            <td>{{ row.item }}</td>
            <td>{{ row.value }}</td>
          </tr>
        </tbody>
      </table>
    </template>

    <div v-else class="rev-empty detail-empty">当前筛选条件下暂无可追溯事件</div>
  </section>
</template>

<script setup>
import { computed, ref, watch } from "vue";

const props = defineProps({
  event: {
    type: Object,
    default: null,
  },
});

defineEmits(["prev", "next"]);

const tabs = [
  { key: "curve", label: "计量曲线", icon: "bi bi-activity" },
  { key: "logs", label: "调度日志", icon: "bi bi-list-check" },
  { key: "breakdown", label: "计算明细", icon: "bi bi-table" },
];

const activeTab = ref("curve");
const hoverIndex = ref(null);

watch(
  () => props.event,
  () => {
    activeTab.value = "curve";
    hoverIndex.value = null;
  },
);

const chart = computed(() => {
  const curve = props.event?.detail?.curve;
  if (!curve || !curve.series?.length) return null;

  const W = 620;
  const H = 168;
  const padL = 44;
  const padR = 14;
  const padT = 12;
  const padB = 24;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const bottom = padT + plotH;
  const { labels, series, unit } = curve;
  const maxVal = Math.max(1, ...series.flatMap((s) => s.values));
  const step = labels.length > 1 ? plotW / (labels.length - 1) : plotW;
  const x = (i) => padL + i * step;
  const y = (v) => bottom - (v / maxVal) * plotH;

  const lines = series.map((s) => ({
    name: s.name,
    color: s.color,
    points: s.values.map((v, i) => ({ v, x: x(i), y: y(v) })),
    d: s.values
      .map((v, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(v).toFixed(1)}`)
      .join(" "),
  }));

  const first = lines[0];
  const area = `${first.d} L${x(labels.length - 1).toFixed(1)},${bottom} L${x(0).toFixed(
    1,
  )},${bottom} Z`;

  const ticks = [maxVal, maxVal / 2, 0].map((v) => ({ v, y: y(v) }));
  const tickEvery = labels.length > 16 ? 4 : labels.length > 8 ? 3 : 1;
  const tickIndexes = new Set();
  labels.forEach((_, i) => {
    if (i % tickEvery === 0 || i === labels.length - 1) tickIndexes.add(i);
  });
  const xTicks = [...tickIndexes].map((i) => ({ label: labels[i], x: x(i) }));

  return {
    W,
    H,
    padL,
    padR,
    padT,
    padB,
    plotW,
    plotH,
    bottom,
    maxVal,
    unit,
    labels,
    lines,
    area,
    ticks,
    xTicks,
    step,
  };
});

const hoverData = computed(() => {
  if (hoverIndex.value === null || !chart.value) return null;
  const index = hoverIndex.value;
  return {
    x: chart.value.padL + index * chart.value.step,
    items: chart.value.lines.map((line) => ({
      name: line.name,
      color: line.color,
      value: line.points[index].v,
      y: line.points[index].y,
    })),
  };
});

const timeText = computed(() => {
  if (!chart.value || hoverIndex.value === null) return "";
  const label = chart.value.labels[hoverIndex.value];
  return chart.value.labels.length === 8 ? `${label} 日` : `${label}:00`;
});

const tooltipStyle = computed(() => {
  if (!hoverData.value) return {};
  const pct = Math.min(88, Math.max(12, (hoverData.value.x / chart.value.W) * 100));
  return { left: `${pct}%` };
});

const onMove = (event) => {
  if (!chart.value) return;
  const rect = event.currentTarget.getBoundingClientRect();
  const px = ((event.clientX - rect.left) / rect.width) * chart.value.W;
  const count = chart.value.labels.length;
  const index = Math.round((px - chart.value.padL) / chart.value.step);
  hoverIndex.value = Math.max(0, Math.min(count - 1, index));
};
</script>
