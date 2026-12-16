<template>
    <section class="import-panel">
        <div class="panel-head">
            <div class="panel-title-row">
                <span class="panel-title">{{ source.name }}</span>
                <el-tag size="small" effect="plain">{{ source.short }}</el-tag>
                <el-tag
                    :type="status.complete ? 'success' : 'warning'"
                    size="small"
                    effect="plain"
                >
                    {{ status.complete ? "完整" : "不完整" }}
                </el-tag>
                <span class="head-spacer" />
                <el-select v-model="year" size="small" style="width: 96px">
                    <el-option
                        v-for="item in YEAR_OPTIONS"
                        :key="item"
                        :label="`${item} 年`"
                        :value="item"
                    />
                </el-select>
                <el-tag
                    v-if="isAdopted"
                    type="success"
                    size="small"
                    effect="dark"
                    class="head-adopt-tag"
                >
                    <i class="bi bi-check-circle-fill" />已取用
                </el-tag>
                <el-button
                    v-else-if="status.complete"
                    type="primary"
                    size="small"
                    :loading="props.adopting"
                    @click="handleAdoptClick"
                >
                    取用
                </el-button>
            </div>
            <span class="panel-desc">{{ source.desc }}</span>
        </div>

        <el-upload
            v-if="status.days === 0"
            ref="uploadRef"
            class="import-upload"
            drag
            :auto-upload="false"
            :show-file-list="false"
            :limit="1"
            accept=".xlsx,.xls"
            :on-change="handleFileChange"
            :on-exceed="handleExceed"
        >
            <div class="upload-inner">
                <i class="bi bi-file-earmark-excel upload-icon" />
                <span>{{ file ? file.name : "点击或拖拽上传 Excel（.xlsx / .xls，≤10MB）" }}</span>
            </div>
        </el-upload>

        <div v-if="status.days === 0" class="panel-actions">
            <el-button
                type="primary"
                size="small"
                :loading="importing"
                :disabled="!file"
                @click="handleImport"
            >
                <i class="bi bi-cloud-arrow-up" />导入
            </el-button>
            <span class="panel-status">
                已导入 <b>0</b> / {{ status.expected_days || 365 }} 天
            </span>
        </div>

        <div v-else class="imported-row">
            <span class="panel-status">
                <b>{{ status.days }}</b> / {{ status.expected_days || 365 }} 天
                <template v-if="status.imported_at"> · {{ status.imported_at }}</template>
            </span>
            <span v-if="isAdopted" class="adopt-banner">
                <i class="bi bi-check-circle-fill" />
                {{ isCustom ? "已取用为年度双边分解曲线来源，数据已锁定不可删除" : "已取用为年分月权重 + 月度典型曲线来源，数据已锁定不可删除" }}
            </span>
            <span v-else class="panel-tip-inline">更换需先删除整年数据</span>
        </div>

        <div v-if="status.days > 0" class="preview-zone">
            <div class="preview-block">
                <div class="preview-head">
                    <span class="preview-title">已导入数据预览（按年月）</span>
                    <el-button
                        type="danger"
                        plain
                        size="small"
                        :loading="importing"
                        :disabled="isAdopted"
                        @click="handleDeleteYear"
                    >
                        <i class="bi bi-trash" />删除整年数据
                    </el-button>
                </div>
                <div v-if="previewRows.length" class="preview-table-wrap">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>月份</th>
                                <th>天数</th>
                                <th>月占全年 %</th>
                                <th v-if="!isCustom" :class="['weight-col', { 'adopted-col': isAdopted }]">
                                    年分月权重
                                    <el-tag
                                        v-if="isAdopted"
                                        type="success"
                                        size="small"
                                        effect="light"
                                        class="adopt-tag"
                                    >
                                        被取用
                                    </el-tag>
                                </th>
                                <th>状态</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="row in previewRows" :key="row.month">
                                <td><b>{{ row.month }} 月</b></td>
                                <td>{{ row.days }} / {{ row.expected }}</td>
                                <td>{{ row.share.toFixed(2) }}%</td>
                                <td v-if="!isCustom" :class="['weight-col', { 'adopted-col': isAdopted }]">
                                    {{ row.share.toFixed(2) }}%
                                </td>
                                <td>
                                    <el-tag
                                        :type="row.complete ? 'success' : 'warning'"
                                        size="small"
                                        effect="plain"
                                    >
                                        {{ row.complete ? "完整" : "不完整" }}
                                    </el-tag>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>

            <div class="curve-block" :class="{ 'is-adopted': isAdopted && !isCustom }">
                <div class="preview-head">
                    <span class="preview-title">
                        {{ isCustom ? "月度逐时预览（12 月 × 24 点，标幺）" : "月度典型曲线预览（12 月 × 24 点，标幺）" }}
                    </span>
                    <span class="curve-note" :class="{ adopted: isAdopted && !isCustom }">
                        {{
                            isCustom
                                ? "仅用于数据核对，不影响年分月权重"
                                : isAdopted
                                  ? "已取用为月度典型曲线"
                                  : "取用后同时作为月度典型曲线来源"
                        }}
                    </span>
                </div>
                <div class="preview-table-wrap curve-wrap">
                    <table class="data-table curve-table">
                        <thead>
                            <tr>
                                <th>月份</th>
                                <th v-for="hour in 24" :key="hour">
                                    {{ String(hour - 1).padStart(2, "0") }}
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="row in curveRows" :key="row.month">
                                <td><b>{{ row.month }} 月</b></td>
                                <td v-for="(value, hour) in row.curve" :key="hour">
                                    {{ value === null ? "—" : Number(value).toFixed(4) }}
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>

        <el-alert
            v-if="errors.length"
            class="import-alert"
            type="error"
            :closable="false"
            show-icon
            title="Excel 校验未通过"
        >
            <div v-for="(item, index) in errors" :key="index" class="error-line">
                {{ item.row ? `第 ${item.row} 行：` : "" }}{{ item.message }}
            </div>
        </el-alert>
    </section>
</template>

<script setup>
import { computed, ref, watch } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { useMarketCurveStore } from "@/store/marketCurve";
import { useSigningConfigStore } from "@/store/signingConfig";
import { getRatioStatus, getRatioCurve } from "@/pages/MarketCurvePage/api";
import { CURVE_SOURCES } from "@/utils/marketCurveConstants";
import { buildMonthlyCurves } from "@/utils/marketCurveEngine";
import { resolveCurveYearRange } from "@/utils/yearRange";

const props = defineProps({
    type: { type: String, required: true },
    adoptedType: { type: String, default: "" },
    adoptedYear: { type: [Number, String], default: null },
    adopting: { type: Boolean, default: false },
});
const emit = defineEmits(["changed", "adopt"]);

const configStore = useSigningConfigStore();
// 年份可选范围由参数配置的曲线年份起止决定
const YEAR_OPTIONS = computed(() => resolveCurveYearRange(configStore.signingParams).options);
const store = useMarketCurveStore();
const year = ref(Number(store.year) || 2026);
const uploadRef = ref(null);
const file = ref(null);
const importing = ref(false);
const status = ref({ days: 0, expected_days: 365, complete: false });
const preview = ref([]);
const errors = ref([]);

const source = computed(() => CURVE_SOURCES[props.type]);
const isCustom = computed(() => props.type === "custom");

const isAdopted = computed(
    () =>
        props.adoptedType === props.type &&
        Number(props.adoptedYear) === Number(year.value)
);

const daysInMonth = (year, month) => new Date(year, month, 0).getDate();

const previewRows = computed(() => {
    const rows = [];
    for (let month = 1; month <= 12; month += 1) {
        const list = preview.value.filter(
            (day) => Number(day.date.slice(5, 7)) === month
        );
        if (!list.length) continue;
        const expected = daysInMonth(year.value, month);
        rows.push({
            month,
            days: list.length,
            expected,
            complete: list.length === expected,
            share: list.reduce(
                (sum, day) => sum + day.shares.reduce((s, v) => s + Number(v || 0), 0),
                0
            ),
        });
    }
    return rows;
});

// 月度典型曲线与签约指导计算同算法：当月逐小时累加后归一化到 24 点合计 24
const curveRows = computed(() => {
    const curves = buildMonthlyCurves(preview.value);
    return curves.map((curve, index) => ({
        month: index + 1,
        curve: curve || new Array(24).fill(null),
    }));
});

async function loadStatus() {
    errors.value = [];
    try {
        const [statusRes, previewRes] = await Promise.all([
            getRatioStatus(year.value, props.type),
            getRatioCurve(year.value, props.type),
        ]);
        status.value =
            statusRes.data?.data || { days: 0, expected_days: 365, complete: false };
        preview.value = previewRes.data?.data?.days || [];
    } catch {
        status.value = { days: 0, expected_days: 365, complete: false };
        preview.value = [];
    }
}

function handleFileChange(uploadFile) {
    errors.value = [];
    file.value = uploadFile.raw || null;
}

function handleExceed(files) {
    uploadRef.value?.clearFiles();
    const raw = files[0];
    uploadRef.value?.handleStart(raw);
    file.value = raw;
}

async function handleImport() {
    if (!file.value) return;
    if (status.value.days > 0) {
        ElMessage.warning("该类型已有数据，如需更换请先删除整年数据");
        return;
    }
    errors.value = [];
    importing.value = true;
    try {
        const result = await store.importExcel(file.value, props.type, year.value);
        ElMessage.success(
            `导入成功：${year.value} 年 ${source.value.short} ${result?.days || 365} 天 / ${
                result?.rows || 8760
            } 行，全年合计 ${result?.annual_sum ?? 100}`
        );
        file.value = null;
        uploadRef.value?.clearFiles();
        await loadStatus();
        emit("changed");
    } catch (error) {
        const payload = error.response?.data;
        if (payload?.errors?.length) {
            errors.value = payload.errors;
            ElMessage.error(payload.error || "Excel 校验未通过");
        } else {
            ElMessage.error(payload?.error || "导入失败");
        }
    } finally {
        importing.value = false;
    }
}

async function handleAdoptClick() {
    try {
        await ElMessageBox.confirm(
            isCustom.value
                ? `确认取用 ${year.value} 年${source.value.name}？取用后将作为年度双边逐日分解曲线来源，且该年份数据不可删除。`
                : `确认取用 ${year.value} 年${source.value.name}？取用后将同时作为年分月权重与月度典型曲线来源，且该年份数据不可删除。`,
            "取用比例曲线",
            { type: "warning", confirmButtonText: "取用", cancelButtonText: "取消" }
        );
    } catch {
        return;
    }
    emit("adopt", { type: props.type, year: year.value });
}

async function handleDeleteYear() {
    try {
        await ElMessageBox.confirm(
            `确认删除${year.value}年的${source.value.name}`,
            "删除整年数据",
            { type: "warning", confirmButtonText: "删除", cancelButtonText: "取消" }
        );
    } catch {
        return;
    }
    importing.value = true;
    try {
        await store.removeYear(year.value, props.type);
        ElMessage.success("整年数据已删除");
        await loadStatus();
        emit("changed");
    } catch (error) {
        ElMessage.error(error.response?.data?.error || "删除失败");
    } finally {
        importing.value = false;
    }
}

watch(year, () => {
    file.value = null;
    uploadRef.value?.clearFiles();
    loadStatus();
});

async function bootstrap() {
    await configStore.loadSigningParams().catch(() => {});
    if (!YEAR_OPTIONS.value.includes(Number(year.value))) {
        year.value = YEAR_OPTIONS.value[0];
    }
    try {
        const res = await getRatioStatus(year.value, props.type);
        if (res.data?.data?.days > 0) {
            loadStatus();
            return;
        }
        const fallback = YEAR_OPTIONS.value.find((item) => item !== year.value);
        if (fallback) {
            const fallbackRes = await getRatioStatus(fallback, props.type);
            if (fallbackRes.data?.data?.days > 0) {
                year.value = fallback;
                return;
            }
        }
    } catch {
        // 忽略探测失败，按当前年份加载
    }
    loadStatus();
}

bootstrap();
</script>

<style scoped>
.import-panel {
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-width: 0;
    padding: 14px;
    border: 1px solid #e8eef6;
    border-radius: 10px;
    background: #ffffff;
}

.panel-head {
    display: flex;
    flex-direction: column;
    gap: 4px;
}

.panel-title-row {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
}

.panel-title {
    font-size: 13.5px;
    font-weight: 700;
    color: #1e3a8a;
}

.head-spacer {
    flex: 1;
}

.panel-desc {
    font-size: 11.5px;
    line-height: 1.5;
    color: #94a3b8;
}

.import-upload :deep(.el-upload),
.import-upload :deep(.el-upload-dragger) {
    width: 100%;
}

.import-upload :deep(.el-upload-dragger) {
    padding: 14px 10px;
    border-radius: 9px;
    background: #f8fafc;
}

.upload-inner {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    font-size: 12.5px;
    color: #475569;
}

.upload-icon {
    font-size: 18px;
    color: #2563eb;
}

.panel-actions,
.imported-row {
    display: flex;
    align-items: center;
    gap: 8px;
}

.imported-row {
    flex-wrap: wrap;
    white-space: nowrap;
    row-gap: 6px;
}

.adopt-banner {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 3px 10px;
    border: 1px solid #86efac;
    border-radius: 999px;
    background: #ecfdf5;
    color: #15803d;
    font-size: 11.5px;
    font-weight: 600;
}

.panel-status {
    font-size: 11.5px;
    color: #475569;
}

.panel-status b {
    color: #0f172a;
}

.panel-tip-inline {
    font-size: 11.5px;
    color: #b45309;
}

.head-adopt-tag {
    flex: none;
}

.head-adopt-tag :deep(.bi) {
    margin-right: 4px;
}

.preview-zone {
    display: flex;
    flex-direction: column;
    gap: 10px;
    border-radius: 10px;
}

.preview-block,
.curve-block {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding-top: 8px;
    border-top: 1px dashed #eef2f7;
}

.curve-note {
    font-size: 11.5px;
    color: #94a3b8;
}

.curve-note.adopted {
    font-weight: 600;
    color: #15803d;
}

/* 被取用的一侧：曲线预览表用绿色描边与表头底色区分 */
.curve-block.is-adopted {
    padding: 8px;
    border: 1px solid #86efac;
    border-radius: 8px;
}

.curve-block.is-adopted .preview-title {
    color: #15803d;
}

.curve-block.is-adopted .curve-table thead th {
    background: #dcfce7;
    color: #15803d;
}

.curve-wrap {
    max-height: 320px;
}

.curve-table th,
.curve-table td {
    padding: 5px 7px;
    font-variant-numeric: tabular-nums;
}

.preview-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: nowrap;
}

.preview-title {
    font-size: 12.5px;
    font-weight: 600;
    color: #475569;
}

.preview-table-wrap {
    max-height: 280px;
    overflow: auto;
    border: 1px solid #eef2f7;
    border-radius: 9px;
}

.data-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 12px;
}

.data-table th,
.data-table td {
    padding: 7px 9px;
    text-align: right;
    white-space: nowrap;
    border-bottom: 1px solid #eef2f7;
}

.data-table th:first-child,
.data-table td:first-child {
    text-align: left;
}

.weight-col {
    text-align: right;
}

.data-table th.adopted-col,
.data-table td.adopted-col {
    background: #ecfdf3;
}

.data-table th.adopted-col {
    color: #15803d;
}

.adopt-tag {
    margin-left: 6px;
}

.muted {
    color: #c0c8d2;
}

.data-table thead th {
    position: sticky;
    top: 0;
    z-index: 1;
    font-weight: 600;
    color: #64748b;
    background: #f8fafc;
}

.import-alert {
    margin-top: 2px;
}

.error-line {
    font-size: 12px;
    line-height: 1.7;
}
</style>
