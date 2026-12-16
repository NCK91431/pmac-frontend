<template>
    <el-card shadow="never" class="section-card">
        <template #header>
            <div class="card-head">
                <span class="card-title">市场比例曲线数据导入</span>
                <el-tag type="info" size="small" effect="light" class="scope-tag scope-global">
                    全局配置
                </el-tag>
                <span
                    class="weight-summary"
                    :class="{
                        invalid: state && state.valid === false,
                        adopted: state && state.valid,
                    }"
                >
                    <i
                        class="bi"
                        :class="state && state.valid ? 'bi-check-circle-fill' : 'bi-calendar3'"
                    />
                    {{ summaryText }}
                </span>
                <router-link class="curve-link" to="/signing-guidance/market-curve">
                    <i class="bi bi-graph-up" />查看市场曲线分析
                    <i class="bi bi-arrow-right" />
                </router-link>
            </div>
        </template>

        <div class="import-columns">
            <CurveImportPanel
                type="bil"
                :adopted-type="adopted?.type || ''"
                :adopted-year="adopted?.year || null"
                :adopting="adopting"
                @adopt="handleAdopt"
                @changed="loadSource"
            />
            <CurveImportPanel
                type="cent"
                :adopted-type="adopted?.type || ''"
                :adopted-year="adopted?.year || null"
                :adopting="adopting"
                @adopt="handleAdopt"
                @changed="loadSource"
            />
        </div>
    </el-card>
</template>

<script setup>
import { computed, onMounted, ref } from "vue";
import { ElMessage } from "element-plus";
import { useSigningGuidanceStore } from "@/store/signingGuidance";
import { getAnnualMonthWeight, saveAnnualMonthWeight } from "../api";
import CurveImportPanel from "./CurveImportPanel.vue";

const TYPE_LABELS = { bil: "统调分时比例曲线", cent: "市场用户分时比例曲线" };

const guidanceStore = useSigningGuidanceStore();
const state = ref(null);
const adopting = ref(false);

// 只有已取用且权重有效时才标记「被取用」，默认值不算
const adopted = computed(() =>
    state.value?.valid && state.value.source ? state.value.source : null
);

const summaryText = computed(() => {
    if (!state.value) return "年分月权重 / 月度典型曲线：加载中…";
    if (state.value.valid === false) {
        return `来源不可用${state.value.reason ? `（${state.value.reason}）` : ""}`;
    }
    const source = state.value.source || {};
    return `已取用：${source.year} 年 ${TYPE_LABELS[source.type] || source.type} · 年分月权重 + 月度典型曲线 · 权重合计 ${state.value.total}%`;
});

async function loadSource() {
    try {
        const res = await getAnnualMonthWeight();
        state.value = res.data?.data || null;
    } catch (error) {
        state.value = {
            valid: false,
            reason: error?.response?.data?.error || "加载年分月权重来源失败",
        };
        ElMessage.error(error?.response?.data?.error || "加载年分月权重来源失败");
    }
}

async function handleAdopt({ type, year }) {
    adopting.value = true;
    try {
        const res = await saveAnnualMonthWeight({ type, year: Number(year) });
        state.value = res.data?.data || null;
        guidanceStore.invalidateBase();
        ElMessage.success("已取用为年分月权重及月度典型曲线来源");
    } catch (error) {
        ElMessage.error(error?.response?.data?.error || "设置年分月权重来源失败");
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

.weight-summary {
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

.weight-summary.invalid {
    background: #fef2f2;
    border-color: #fecaca;
    color: #b91c1c;
}

.weight-summary.adopted {
    background: #ecfdf5;
    border-color: #86efac;
    color: #15803d;
}

.curve-link {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    margin-left: auto;
    font-size: 12.5px;
    font-weight: 600;
    color: #2563eb;
    text-decoration: none;
    white-space: nowrap;
}

.curve-link:hover {
    color: #1d4ed8;
    text-decoration: underline;
}

.curve-link .bi {
    font-size: 12px;
}

.import-columns {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
}

@media (max-width: 900px) {
    .import-columns {
        grid-template-columns: minmax(0, 1fr);
    }
}
</style>
