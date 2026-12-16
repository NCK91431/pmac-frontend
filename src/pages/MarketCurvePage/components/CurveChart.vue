<template>
  <div ref="chartRef" :style="{ width: '100%', height: `${height}px` }" />
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import * as echarts from "echarts";

const props = defineProps({
    // [{ name, color, data: number[] }]
    series: { type: Array, default: () => [] },
    // line: x 轴 0-23；bar: x 轴 1-12 月
    type: { type: String, default: "line" },
    height: { type: Number, default: 340 },
    yMin: { type: Number, default: 0.5 },
    yMax: { type: Number, default: 1.5 },
    // 自适应 Y 轴：0 ~ max(data) × 1.15（逐日占全年 % 场景使用）
    yAuto: { type: Boolean, default: false },
    // 是否绘制 y=1 基准虚线（日型 / 月度曲线使用）
    baseline: { type: Boolean, default: true },
    suffix: { type: String, default: "" },
    digits: { type: Number, default: 3 },
});

const chartRef = ref(null);
let chart = null;
let observer = null;

function dataMax() {
    let max = 0;
    props.series.forEach((item) => {
        (item.data || []).forEach((v) => {
            const num = Number(v);
            if (Number.isFinite(num) && num > max) max = num;
        });
    });
    return max;
}

function buildOption() {
    const isBar = props.type === "bar";
    const xAxis = isBar
        ? {
              type: "category",
              data: Array.from({ length: 12 }, (_, i) => `${i + 1}月`),
              axisLine: { lineStyle: { color: "#e3e9f0" } },
              axisLabel: { color: "#8a97a5" },
          }
        : {
              type: "category",
              data: Array.from({ length: 24 }, (_, i) => `${i}时`),
              boundaryGap: false,
              axisLine: { lineStyle: { color: "#e3e9f0" } },
              axisLabel: { color: "#8a97a5", interval: 1 },
          };

    const series = props.series.map((item) => ({
        name: item.name,
        type: props.type,
        data: item.data,
        smooth: false,
        symbol: isBar ? "none" : "circle",
        symbolSize: 5,
        lineStyle: { width: 2, color: item.color },
        itemStyle: { color: item.color },
        barMaxWidth: 26,
        emphasis: { focus: "series" },
        label: isBar
            ? {
                  show: true,
                  position: "top",
                  fontSize: 11,
                  fontWeight: 700,
                  color: "#1d4f9e",
                  formatter: (p) => `${Number(p.value).toFixed(2)}${props.suffix}`,
              }
            : { show: false },
    }));

    if (!isBar && props.baseline && !props.yAuto && series.length) {
        series[0].markLine = {
            symbol: "none",
            silent: true,
            lineStyle: { color: "#b9c6d4", type: "dashed" },
            data: [{ yAxis: 1 }],
            label: { show: false },
        };
    }

    return {
        grid: { left: 52, right: 20, top: 36, bottom: 34 },
        color: props.series.map((item) => item.color),
        tooltip: {
            trigger: "axis",
            valueFormatter: (v) =>
                `${Number(v).toFixed(props.digits)}${props.suffix}`,
        },
        legend: { top: 0, type: "scroll", textStyle: { color: "#41505f", fontSize: 12 } },
        xAxis,
        yAxis: {
            type: "value",
            min: isBar || props.yAuto ? 0 : props.yMin,
            max: props.yAuto ? Number((dataMax() * 1.15).toFixed(6)) : isBar ? undefined : props.yMax,
            axisLabel: {
                color: "#8a97a5",
                formatter: props.yAuto && !isBar ? (v) => Number(v).toFixed(4) : undefined,
            },
            splitLine: {
                lineStyle: { color: "#eef2f7" },
            },
        },
        series,
    };
}

function render() {
    if (!chart) return;
    chart.setOption(buildOption(), true);
}

onMounted(() => {
    chart = echarts.init(chartRef.value);
    render();
    observer = new ResizeObserver(() => chart && chart.resize());
    observer.observe(chartRef.value);
});

watch(
    () => [props.series, props.type, props.yMin, props.yMax, props.yAuto, props.baseline, props.suffix, props.digits],
    render,
    { deep: true }
);

onBeforeUnmount(() => {
    observer?.disconnect();
    chart?.dispose();
    chart = null;
});
</script>
