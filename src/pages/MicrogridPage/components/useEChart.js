import { onMounted, onBeforeUnmount, shallowRef } from "vue";
import * as echarts from "echarts";

// 在目标 DOM 上初始化 echarts，返回绑定的 ref；自动处理 resize 与销毁
export const useEChart = (getOption) => {
    const chartEl = shallowRef(null);
    let chart = null;
    const resizeHandler = () => chart && chart.resize();

    onMounted(() => {
        chart = echarts.init(chartEl.value);
        chart.setOption(getOption());
        window.addEventListener("resize", resizeHandler);
    });

    onBeforeUnmount(() => {
        window.removeEventListener("resize", resizeHandler);
        chart && chart.dispose();
    });

    return chartEl;
};
