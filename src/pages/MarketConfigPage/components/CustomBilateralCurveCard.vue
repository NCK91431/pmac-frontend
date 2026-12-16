<template>
    <el-card shadow="never" class="section-card">
        <template #header>
            <div class="card-head">
                <span class="card-title">市场用户自定义贴近曲线数据导入</span>
                <el-tag type="info" size="small" effect="light" class="scope-tag">全局配置</el-tag>
                <span
                    class="curve-summary"
                    :class="{
                        invalid: state && state.source && state.valid === false,
                        adopted: state && state.valid,
                    }"
                >
                    <i
                        class="bi"
                        :class="state && state.valid ? 'bi-check-circle-fill' : 'bi-calendar3'"
                    />
                    {{ summaryText }}
                </span>
            </div>
        </template>

        <CurveImportPanel
            type="custom"
            :adopted-type="adoptedYear ? 'custom' : ''"
            :adopted-year="adoptedYear"
            :adopting="adopting"
            @adopt="handleAdopt"
            @changed="loadSource"
        />
    </el-card>
</template>

<script setup>
import { computed, onMounted, ref } from "vue";
import { ElMessage } from "element-plus";
import { useSigningGuidanceStore } from "@/store/signingGuidance";
import { getCustomBilateralCurve, saveCustomBilateralCurve } from "../api";
import CurveImportPanel from "./CurveImportPanel.vue";

const guidanceStore = useSigningGuidanceStore();
const state = ref(null);
const adopting = ref(false);

const adoptedYear = computed(() => Number(state.value?.source?.year) || null);

const summaryText = computed(() => {
    if (!state.value) return "取用来源：加载中…";
    if (!state.value.source) return "未取用：选择年份并上传后点击「取用」";
    if (state.value.valid === false) {
        return `来源不可用（${state.value.reason || "数据异常"}）`;
    }
    return `已取用：${adoptedYear.value} 年 市场用户自定义贴近曲线（年度双边分解）`;
});

async function loadSource() {
    try {
        const res = await getCustomBilateralCurve();
        state.value = res.data?.data || null;
    } catch (error) {
        state.value = {
            valid: false,
            reason: error?.response?.data?.error || "加载取用来源失败",
        };
        ElMessage.error(error?.response?.data?.error || "加载取用来源失败");
    }
}

async function handleAdopt({ year }) {
    adopting.value = true;
    try {
        const res = await saveCustomBilateralCurve({ year: Number(year) });
        state.value = res.data?.data || null;
        guidanceStore.invalidateBase();
        ElMessage.success("已取用为年度双边分解曲线来源");
    } catch (error) {
        ElMessage.error(error?.response?.data?.error || "设置取用来源失败");
    } finally {
        adopting.value = false;
    }
}

onMounted(loadSource);
</script>

<style scoped>
.card-head {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
}

.curve-summary {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 5px 12px;
    border-radius: 999px;
    background: #eef4ff;
    border: 1px solid #d6e4ff;
    font-size: 12.5px;
    font-weight: 600;
    color: #1d4ed8;
}

.curve-summary.invalid {
    background: #fef2f2;
    border-color: #fecaca;
    color: #b91c1c;
}

.curve-summary.adopted {
    background: #ecfdf5;
    border-color: #86efac;
    color: #15803d;
}
</style>
