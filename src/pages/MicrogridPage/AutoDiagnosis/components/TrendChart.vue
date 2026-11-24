<template>
  <div class="dg-chart">
    <div class="dg-chart-head">
      <h4 class="dg-chart-title">{{ chart.title }}</h4>
      <div class="dg-chart-legend">
        <span class="legend-item">
          <i class="legend-line legend-expected"></i>
          {{ chart.expectedLabel || "合理预期" }}
        </span>
        <span class="legend-item">
          <i class="legend-line legend-actual"></i>
          {{ chart.actualLabel || "实际" }}
        </span>
      </div>
    </div>

    <svg
      class="dg-chart-svg"
      :viewBox="`0 0 ${W} ${H}`"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      :aria-label="chart.title"
    >
      <!-- 网格与 Y 轴刻度 -->
      <g class="dg-axis">
        <line
          v-for="tick in chart.yTicks"
          :key="`t${tick}`"
          :x1="padL"
          :x2="W - padR"
          :y1="y(tick)"
          :y2="y(tick)"
          class="axis-line"
        />
        <text
          v-for="tick in chart.yTicks"
          :key="`l${tick}`"
          :x="padL - 8"
          :y="y(tick) + 4"
          class="axis-text"
          text-anchor="end"
        >
          {{ tick }}
        </text>
        <text :x="padL - 8" :y="padT - 4" class="axis-text" text-anchor="end">
          {{ chart.unit }}
        </text>
        <text
          v-for="(tick, i) in xTicks"
          :key="`xt-${i}`"
          :x="tick.x"
          :y="H - 8"
          class="axis-text"
          text-anchor="middle"
        >
          {{ tick.label }}
        </text>
      </g>

      <!-- 偏差区间 -->
      <rect
        v-if="chart.marker"
        :x="x(chart.marker.from)"
        :y="padT"
        :width="Math.max(x(chart.marker.to) - x(chart.marker.from), 4)"
        :height="H - padT - padB"
        class="dg-chart-band"
      />
      <text
        v-if="chart.marker"
        :x="(x(chart.marker.from) + x(chart.marker.to)) / 2"
        :y="y(chart.yMax * 0.42)"
        class="dg-chart-band-text"
        text-anchor="middle"
      >
        {{ chart.marker.label }}
      </text>

      <!-- 合理预期：虚线 -->
      <polyline :points="expectedPoints" class="dg-line-expected" />

      <!-- 实际值 -->
      <polyline :points="actualPoints" class="dg-line-actual" />
      <polyline
        v-if="recoveredPoints"
        :points="recoveredPoints"
        class="dg-line-recovered"
      />
      <line
        v-if="chart.recoveredFrom >= 0"
        :x1="x(chart.recoveredFrom - 1)"
        :x2="x(chart.recoveredFrom - 1)"
        :y1="padT"
        :y2="H - padB"
        class="dg-recover-mark"
      />
    </svg>

    <p class="dg-chart-foot">{{ chart.footnote }}</p>
  </div>
</template>

<script setup>
import { computed } from "vue";

const props = defineProps({
  chart: { type: Object, required: true },
});

const W = 640;
const H = 210;
const padL = 52;
const padR = 14;
const padT = 14;
const padB = 26;

const count = computed(() => props.chart.actual.length);
const step = computed(() => count.value - 1);
const xLabelStep = computed(() => (count.value - 1) / 3);

const x = (i) => padL + (i / step.value) * (W - padL - padR);
const y = (value) =>
  padT + (1 - value / props.chart.yMax) * (H - padT - padB);

const toPoints = (series, offset = 0) =>
  series
    .map((v, i) => `${x(i + offset).toFixed(1)},${y(v).toFixed(1)}`)
    .join(" ");

const expectedPoints = computed(() => toPoints(props.chart.expected));
const actualPoints = computed(() => toPoints(props.chart.actual));

const recoveredPoints = computed(() => {
  if (props.chart.recoveredFrom < 0) return "";
  const start = Math.max(props.chart.recoveredFrom - 1, 0);
  return toPoints(props.chart.actual.slice(start), start);
});

// 4 个等距 X 轴刻度标签
const xTicks = computed(() => {
  const labels = props.chart.xLabels;
  return [0, 1, 2, 3].map((k) => {
    const i = Math.round(k * xLabelStep.value);
    return { label: labels[Math.min(k, labels.length - 1)], x: x(i) };
  });
});
</script>
