<template>
  <div ref="container" class="echart" :style="{ height }" />
</template>

<script setup>
import * as echarts from "echarts";
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from "vue";

const props = defineProps({
    option: { type: Object, default: null },
    height: { type: String, default: "280px" },
});

const container = ref(null);
const chart = shallowRef(null);
let observer = null;

const render = () => {
    if (!chart.value || !props.option) return;
    chart.value.setOption(props.option, true);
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

watch(
    () => props.option,
    () => render(),
    { deep: true }
);

onBeforeUnmount(() => {
    observer?.disconnect();
    observer = null;
    chart.value?.dispose();
    chart.value = null;
});
</script>

<style scoped>
.echart {
    width: 100%;
    min-height: 160px;
}
</style>
