<template>
  <div ref="container" class="load-chart" />
</template>

<script setup>
import * as echarts from "echarts";
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from "vue";

const props = defineProps({
  hours: { type: Array, default: () => [] },
  today: { type: Array, default: () => [] },
  baseline: { type: Array, default: () => [] },
});

const container = ref(null);
const chart = shallowRef(null);
let observer = null;

const buildOption = () => ({
  grid: { left: 4, right: 8, top: 34, bottom: 4, containLabel: true },
  tooltip: {
    trigger: "axis",
    axisPointer: { type: "shadow" },
    valueFormatter: (v) => (v == null ? "—" : Number(v).toFixed(1)),
  },
  legend: {
    right: 0,
    top: 0,
    itemWidth: 10,
    itemHeight: 10,
    textStyle: { fontSize: 11, color: "#6b7a8c" },
  },
  xAxis: {
    type: "category",
    data: props.hours,
    axisTick: { show: false },
    axisLine: { lineStyle: { color: "#e3e8ef" } },
    axisLabel: { fontSize: 10, color: "#8a97a6", interval: 3 },
  },
  yAxis: {
    type: "value",
    axisLabel: { fontSize: 10, color: "#8a97a6" },
    splitLine: { lineStyle: { color: "#eef2f7" } },
  },
  series: [
    {
      name: "当天实际",
      type: "bar",
      data: props.today,
      barMaxWidth: 10,
      itemStyle: { color: "#2f6fd0", borderRadius: [2, 2, 0, 0] },
    },
    {
      name: "本周已过工作日均值",
      type: "bar",
      data: props.baseline,
      barMaxWidth: 10,
      itemStyle: { color: "#cbd5e1", borderRadius: [2, 2, 0, 0] },
    },
  ],
});

const render = () => {
  if (!chart.value) return;
  chart.value.setOption(buildOption(), true);
};

onMounted(() => {
  if (!container.value) return;
  chart.value = echarts.init(container.value);
  render();
  if (typeof ResizeObserver !== "undefined") {
    observer = new ResizeObserver(() => chart.value?.resize());
    observer.observe(container.value);
  }
});

watch(() => [props.hours, props.today, props.baseline], render, {
  deep: true,
});

onBeforeUnmount(() => {
  observer?.disconnect();
  observer = null;
  chart.value?.dispose();
  chart.value = null;
});
</script>

<style scoped>
.load-chart {
  width: 100%;
  height: 190px;
}
</style>
