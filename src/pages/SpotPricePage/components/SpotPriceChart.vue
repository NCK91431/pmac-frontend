<template>
    <div ref="chartRef" :style="{ width: '100%', height: `${height}px` }" />
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import * as echarts from "echarts";

const props = defineProps({
    // buildHourRows 生成的行：[{ hour, timeLabel, segLabel, segColor, yuan, raw }]
    points: { type: Array, default: () => [] },
    height: { type: Number, default: 320 },
});

const chartRef = ref(null);
let chart = null;
let observer = null;

function buildOption() {
    const points = props.points || [];
    return {
        grid: { left: 58, right: 18, top: 22, bottom: 42 },
        tooltip: {
            trigger: "axis",
            axisPointer: { type: "shadow" },
            formatter: (params) => {
                const point = points[params?.[0]?.dataIndex];
                if (!point) return "";
                if (point.yuan == null) return `${point.timeLabel} · 暂无数据`;
                return [
                    `<b>${point.timeLabel}</b> · ${point.segLabel}时段`,
                    `日前价：${Number(point.yuan).toFixed(4)} 元/kWh`,
                    `原始值：${Number(point.raw).toFixed(2)} 厘/kWh`,
                ].join("<br/>");
            },
        },
        xAxis: {
            type: "category",
            data: points.map((point) => `${point.hour}`),
            axisTick: { show: false },
            axisLine: { lineStyle: { color: "#e3e9f0" } },
            axisLabel: { color: "#8a97a5", interval: 0, fontSize: 11 },
        },
        yAxis: {
            type: "value",
            min: 0,
            name: "元/kWh",
            nameTextStyle: { color: "#8a97a5", fontSize: 11, padding: [0, 0, 0, -34] },
            axisLabel: { color: "#8a97a5", fontSize: 11, formatter: (v) => Number(v).toFixed(3) },
            splitLine: { lineStyle: { color: "#eef2f7" } },
        },
        series: [
            {
                type: "bar",
                data: points.map((point) => point.yuan),
                barMaxWidth: 26,
                itemStyle: {
                    borderRadius: [3, 3, 0, 0],
                    color: (params) => points[params.dataIndex]?.segColor || "#2f6fd0",
                },
                emphasis: { itemStyle: { opacity: 0.82 } },
            },
        ],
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

watch(() => props.points, render, { deep: true });

onBeforeUnmount(() => {
    observer?.disconnect();
    chart?.dispose();
    chart = null;
});
</script>
