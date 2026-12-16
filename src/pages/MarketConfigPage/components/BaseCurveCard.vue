<template>
    <el-card shadow="never" class="section-card">
        <template #header>
            <div class="card-head">
                <div class="head-main">
                    <div class="title-row">
                        <span class="card-title">基准分时比例曲线</span>
                        <el-tag type="info" size="small" effect="light" class="scope-tag scope-company">
                            年度配置
                        </el-tag>
                    </div>
                    <span class="card-desc">
                        24 点标幺、合计 24；签约指导优先使用目标年或之后最近一年的配置
                    </span>
                </div>
                <div class="head-actions">
                    <el-select
                        v-model="year"
                        size="small"
                        style="width: 120px"
                        :disabled="editing || loading"
                        :loading="yearsLoading"
                        @change="load"
                    >
                        <el-option
                            v-for="item in YEAR_OPTIONS"
                            :key="item"
                            :label="`${item} 年`"
                            :value="item"
                            :disabled="!availableYears.includes(item)"
                        />
                    </el-select>
                    <template v-if="editing">
                        <el-button size="small" @click="cancelEdit">取消</el-button>
                        <el-button type="primary" size="small" :loading="saving" @click="save">
                            保存
                        </el-button>
                    </template>
                    <el-button
                        v-else
                        type="primary"
                        plain
                        size="small"
                        @click="startEdit"
                    >
                        <i class="bi bi-pencil" />修改
                    </el-button>
                </div>
            </div>
        </template>

        <div class="curve-grid">
            <div v-for="hour in 24" :key="hour" class="curve-cell">
                <span class="curve-hour">{{ hour - 1 }} 时</span>
                <el-input-number
                    v-if="editing"
                    v-model="draft[hour - 1]"
                    :min="0"
                    :max="3"
                    :step="0.01"
                    :precision="2"
                    controls-position="right"
                />
                <span v-else class="curve-value">{{ displayValue(draft[hour - 1]) }}</span>
            </div>
        </div>

        <div class="curve-foot">
            <span class="curve-sum" :class="{ bad: filled && !sumValid }">
                合计 {{ sumText }}
            </span>
            <span v-if="updatedAt" class="curve-time">最近更新：{{ updatedAt }}</span>
            <span v-else class="curve-time">该年份尚未配置</span>
        </div>
    </el-card>
</template>

<script setup>
import { computed, onMounted, ref } from "vue";
import { ElMessage } from "element-plus";
import { getBaseCurve, getBaseCurveYears, saveBaseCurve } from "../api";
import { useSigningConfigStore } from "@/store/signingConfig";
import { resolveCurveYearRange } from "@/utils/yearRange";

const configStore = useSigningConfigStore();
// 年份可选范围由参数配置的曲线年份起止决定
const yearRange = computed(() => resolveCurveYearRange(configStore.signingParams));
const YEAR_OPTIONS = computed(() => yearRange.value.options);
const year = ref(null);
const availableYears = ref([]);
const yearsLoading = ref(false);
const draft = ref(new Array(24).fill(null));
const savedDraft = ref(new Array(24).fill(null));
const editing = ref(false);
const loading = ref(false);
const saving = ref(false);
const updatedAt = ref("");

const displayValue = (value) => {
    if (value === null || value === undefined || value === "") return "—";
    const number = Number(value);
    return Number.isFinite(number) ? number.toFixed(2) : "—";
};

const filled = computed(() =>
    draft.value.every((value) => value !== null && value !== "" && Number.isFinite(Number(value)))
);
const sum = computed(() => draft.value.reduce((total, value) => total + (Number(value) || 0), 0));
const sumValid = computed(() => Math.abs(sum.value - 24) <= 0.02);
const sumText = computed(() => (filled.value ? sum.value.toFixed(2) : "—"));

async function load() {
    loading.value = true;
    try {
        const res = await getBaseCurve(year.value);
        const data = res.data?.data || {};
        draft.value =
            Array.isArray(data.curve) && data.curve.length === 24
                ? data.curve.map((value) => Number(value))
                : new Array(24).fill(null);
        savedDraft.value = [...draft.value];
        editing.value = false;
        updatedAt.value = data.updated_at || "";
    } catch (err) {
        ElMessage.error(err.response?.data?.error || err.message || "基准曲线加载失败");
    } finally {
        loading.value = false;
    }
}

function startEdit() {
    draft.value = [...savedDraft.value];
    editing.value = true;
}

function cancelEdit() {
    draft.value = [...savedDraft.value];
    editing.value = false;
}

async function save() {
    if (!filled.value) {
        ElMessage.warning("请先填写 24 个时点的基准比例");
        return;
    }
    if (!sumValid.value) {
        ElMessage.warning(`24 点合计应约为 24，当前为 ${sumText.value}`);
        return;
    }
    saving.value = true;
    try {
        const res = await saveBaseCurve({
            year: year.value,
            curve: draft.value.map((value) => Number(value)),
        });
        const data = res.data?.data || {};
        if (Array.isArray(data.curve) && data.curve.length === 24) {
            draft.value = data.curve.map((value) => Number(value));
        }
        savedDraft.value = [...draft.value];
        editing.value = false;
        updatedAt.value = data.updated_at || "";
        ElMessage.success("基准曲线已保存");
    } catch (err) {
        ElMessage.error(err.response?.data?.error || err.message || "基准曲线保存失败");
    } finally {
        saving.value = false;
    }
}

onMounted(async () => {
    await configStore.loadSigningParams().catch(() => {});
    yearsLoading.value = true;
    try {
        const res = await getBaseCurveYears();
        const options = YEAR_OPTIONS.value;
        availableYears.value = (Array.isArray(res.data?.data) ? res.data.data : [])
            .map((item) => Number(item))
            .filter((item) => options.includes(item));
    } catch (err) {
        availableYears.value = [];
    } finally {
        yearsLoading.value = false;
    }
    // 默认选有数据的最近年份；都没有时取可选范围最后一年
    const options = YEAR_OPTIONS.value;
    year.value =
        [...options].reverse().find((item) => availableYears.value.includes(item)) ??
        options[options.length - 1];
    await load();
});
</script>

<style scoped>
.card-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 16px;
    flex-wrap: wrap;
}

.head-main {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
}

.title-row {
    display: flex;
    align-items: center;
    gap: 8px;
}

.card-title {
    font-size: 15px;
    font-weight: 600;
    color: #1f2937;
}

.card-desc {
    font-size: 12px;
    color: #6b7280;
    line-height: 1.5;
}

.head-actions {
    display: flex;
    align-items: center;
    gap: 8px;
    flex: none;
}

.curve-grid {
    display: grid;
    grid-template-columns: repeat(12, minmax(0, 1fr));
    gap: 8px;
}

.curve-cell {
    display: flex;
    flex-direction: column;
    gap: 5px;
    min-width: 0;
    padding: 8px 7px;
    border: 1px solid #eef2f7;
    border-radius: 8px;
    background: #f8fafc;
    transition: border-color 0.15s ease, background 0.15s ease;
}

.curve-cell:hover {
    border-color: #c7d7ee;
    background: #f4f8ff;
}

.curve-hour {
    font-size: 11.5px;
    color: #64748b;
    text-align: center;
}

.curve-cell :deep(.el-input-number) {
    width: 100%;
}

.curve-cell :deep(.el-input__wrapper) {
    padding: 0 6px;
}

.curve-cell :deep(.el-input__inner) {
    text-align: center;
    font-variant-numeric: tabular-nums;
}

.curve-value {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 32px;
    font-size: 13.5px;
    font-weight: 600;
    color: #1f2937;
    font-variant-numeric: tabular-nums;
}

.curve-foot {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 12px;
    margin-top: 14px;
    padding-top: 12px;
    border-top: 1px dashed #e2e8f0;
    font-size: 12px;
    color: #64748b;
}

.curve-sum {
    padding: 3px 10px;
    border-radius: 999px;
    background: #eff6ff;
    font-size: 12.5px;
    font-weight: 600;
    color: #2563eb;
    font-variant-numeric: tabular-nums;
}

.curve-sum.bad {
    background: #fef2f2;
    color: #dc2626;
}

@media (max-width: 1200px) {
    .curve-grid {
        grid-template-columns: repeat(8, minmax(0, 1fr));
    }
}

@media (max-width: 720px) {
    .curve-grid {
        grid-template-columns: repeat(4, minmax(0, 1fr));
    }
}
</style>
