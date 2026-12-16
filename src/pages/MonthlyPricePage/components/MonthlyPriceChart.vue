<template>
  <div ref="chartRef" :style="{ width: '100%', height: `${height}px` }" />
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import * as echarts from "echarts";

const props = defineProps({
    labels: { type: Array, default: () => [] },
    // [{ name, color, data: (number|null)[] }]
    series: { type: Array, default: () => [] },
    extStartIndex: { type: Number, default: -1 },
    height: { type: Number, default: 360 },
});

const chartRef = ref(null);
let chart = null;
let observer = null;

function buildOption() {
    const values = props.series.flatMap((item) => item.data).filter((v) => v != null);
    let min = Math.min(...values);
    let max = Math.max(...values);
    if (!values.length) {
        min = 0;
        max = 1;
    }
    const pad = (max - min) * 0.12 || 10;
    max = Math.ceil(max + pad);
    min = Math.max(0, Math.floor(min - pad));

    const series = props.series.map((item, index) => {
        const base = {
            name: item.name,
            type: "line",
            data: item.data,
            connectNulls: false,
            symbol: "circle",
            symbolSize: 5,
            lineStyle: { width: 2.2, color: item.color },
            itemStyle: { color: item.color },
            emphasis: { focus: "series" },
            label: { show: false },
        };
        if (
            index === 0 &&
            props.extStartIndex >= 0 &&
            props.extStartIndex < props.labels.length
        ) {
            base.markArea = {
                silent: true,
                itemStyle: { color: "#fff8ea" },
                label: {
                    show: true,
                    position: "insideTop",
                    color: "#b07a1c",
                    fontSize: 11,
                    fontWeight: 700,
                    formatter: "外推区",
                },
                data: [
                    [
                        { xAxis: props.extStartIndex - 0.5 },
                        { xAxis: props.labels.length - 0.5 },
                    ],
                ],
            };
        }
        return base;
    });

    return {
        grid: { left: 68, right: 24, top: 60, bottom: 46 },
        tooltip: {
            trigger: "axis",
            valueFormatter: (v) => (v == null ? "—" : `${Number(v).toFixed(2)} 元/MWh`),
        },
        legend: {
            top: 0,
            left: "center",
            type: "scroll",
            itemGap: 14,
            textStyle: { color: "#41505f", fontSize: 11.5 },
        },
        xAxis: {
            type: "category",
            data: props.labels,
            boundaryGap: false,
            axisLine: { lineStyle: { color: "#e3e9f0" } },
            axisLabel: { color: "#8a97a5", hideOverlap: true, margin: 12 },
        },
        yAxis: {
            type: "value",
            min,
            max,
            name: "元/MWh",
            nameLocation: "end",
            nameGap: 14,
            nameTextStyle: { color: "#8a97a5", fontSize: 11, align: "left" },
            axisLabel: {
                color: "#8a97a5",
                formatter: (value) => `${Number(value).toFixed(0)}`,
            },
            splitLine: { lineStyle: { color: "#eef2f7" } },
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
    () => [props.labels, props.series, props.extStartIndex],
    render,
    { deep: true }
);

onBeforeUnmount(() => {
    observer?.disconnect();
    chart?.dispose();
    chart = null;
});
</script>
