<template>
    <el-card shadow="never" class="section-card" v-loading="configStore.signingParamsLoading">
        <template #header>
            <div class="card-head">
                <span class="card-title">签约指导参数</span>
                <el-tag type="info" size="small" effect="light" class="scope-tag scope-global">
                    全局配置
                </el-tag>
                <span class="status-text">{{ editing ? "编辑中" : "已保存" }}</span>
                <span class="param-updated">
                    最近更新：{{ configStore.signingParamsUpdatedAt || "尚未保存" }}
                </span>
                <div class="param-actions">
                    <template v-if="editing">
                        <el-button
                            size="small"
                            :disabled="configStore.signingParamsSaving"
                            @click="handleCancel"
                        >
                            取消
                        </el-button>
                        <el-button
                            type="primary"
                            size="small"
                            :loading="configStore.signingParamsSaving"
                            :disabled="!form"
                            @click="handleSave"
                        >
                            保存配置
                        </el-button>
                    </template>
                    <el-button
                        v-else
                        type="primary"
                        size="small"
                        :disabled="!form"
                        @click="handleEdit"
                    >
                        <i class="bi bi-pencil" />修改
                    </el-button>
                </div>
            </div>
        </template>

        <el-form
            v-if="form"
            :disabled="!editing"
            size="small"
            class="param-form"
            :class="{ 'is-view': !editing }"
            @submit.prevent
        >
            <div class="param-block">
                <div class="param-head">
                    <span>标准平价</span>
                    <small>年度标准平价按「年度批发用户电能量结算均价 × 比例」；月度按 80% 月度 + 20% 日前</small>
                </div>
                <div class="param-grid">
                    <div class="param-field">
                        <label>默认标准平价类型</label>
                        <el-select v-if="editing" v-model="form.std.type">
                            <el-option label="月度标准平价" value="month" />
                            <el-option label="年度标准平价" value="year" />
                        </el-select>
                        <span v-else class="param-value">
                            {{ STD_TYPE_LABELS[form.std.type] || form.std.type }}
                        </span>
                    </div>
                    <div class="param-field">
                        <label>年度结算均价取数年份</label>
                        <el-input
                            v-model.number="form.data.stdSettleYear"
                            type="number"
                            min="2000"
                            max="2100"
                            step="1"
                        />
                    </div>
                    <div class="param-field readonly span-2">
                        <label>年度结算均价计算口径</label>
                        <div class="readonly-value">
                            {{ form.data.stdSettleYear || "—" }} 年 1~12 月结算月批发均价，按各月电量加权；缺失月由后端接口外推
                        </div>
                    </div>
                    <div class="param-field readonly">
                        <label>月度 / 日前占比</label>
                        <div class="readonly-value">{{ form.std.monRatio }}% / {{ form.std.spotRatio }}%</div>
                    </div>
                    <div class="param-field readonly">
                        <label>月度基准价字段</label>
                        <div class="readonly-value">curve（月度集中竞争曲线）</div>
                    </div>
                </div>
            </div>

            <div class="param-block">
                <div class="param-head">
                    <span>竞价套餐</span>
                    <small>固定价 50~60%、联动月度 20~30%、联动现货 15~25%，合计 100%</small>
                </div>
                <div class="param-grid">
                    <div class="param-field">
                        <label>固定价占比 α（50~60%）</label>
                        <el-input v-model.number="form.bid.fixRatio" type="number" min="50" max="60" step="1" />
                    </div>
                    <div class="param-field">
                        <label>联动月度占比 β（20~30%）</label>
                        <el-input v-model.number="form.bid.bidMonRatio" type="number" min="20" max="30" step="1" />
                    </div>
                    <div class="param-field">
                        <label>联动现货占比 γ（15~25%）</label>
                        <el-input v-model.number="form.bid.spotRatio" type="number" min="15" max="25" step="1" />
                    </div>
                    <div class="param-field">
                        <label>逐月固定价（也称批量固定价）</label>
                        <el-input
                            v-model.number="form.bid.fixPrice"
                            type="number"
                            :min="form.bid.fixMin"
                            :max="form.bid.fixMax"
                            step="1"
                        />
                    </div>
                    <div class="param-field">
                        <label>约定价差（元/MWh）</label>
                        <el-input v-model.number="form.bid.spread" type="number" step="0.1" />
                    </div>
                    <div class="param-field">
                        <label>煤电联动开关</label>
                        <el-switch v-if="editing" v-model="form.bid.coalOn" />
                        <span
                            v-else
                            class="param-value state"
                            :class="form.bid.coalOn ? 'on' : 'off'"
                        >
                            {{ form.bid.coalOn ? "开启" : "关闭" }}
                        </span>
                    </div>
                    <div class="param-field">
                        <label>煤电联动单价（元/MWh）</label>
                        <el-input v-model.number="form.bid.coalUnit" type="number" min="0" max="50" step="1" />
                    </div>
                    <div class="param-field">
                        <label>CECI 签约 / 结算指数</label>
                        <div class="inline-inputs">
                            <el-input v-model.number="form.bid.ceciSign" type="number" step="1" />
                            <span>/</span>
                            <el-input v-model.number="form.bid.ceciSettle" type="number" step="1" />
                        </div>
                    </div>
                    <div class="param-field">
                        <label>固定价模式</label>
                        <el-select v-if="editing" v-model="form.bid.fixMode">
                            <el-option label="逐月固定价" value="monthly" />
                            <el-option label="批量固定价" value="batch" />
                        </el-select>
                        <span v-else class="param-value">
                            {{ FIX_MODE_LABELS[form.bid.fixMode] || form.bid.fixMode }}
                        </span>
                    </div>
                    <div class="param-field">
                        <label>曲线模式</label>
                        <el-select v-if="editing" v-model="form.bid.curveMode">
                            <el-option label="标准曲线" value="std" />
                            <el-option label="自定义曲线" value="custom" />
                        </el-select>
                        <span v-else class="param-value">
                            {{ CURVE_MODE_LABELS[form.bid.curveMode] || form.bid.curveMode }}
                        </span>
                    </div>
                    <div class="param-field readonly">
                        <label>占比合计 / 竞价上限</label>
                        <div class="readonly-value">
                            {{ bidTotal }}% / {{ form.bid.capRatio }}%
                        </div>
                    </div>
                    <div class="param-field readonly">
                        <label>固定价范围</label>
                        <div class="readonly-value">{{ form.bid.fixMin }} ~ {{ form.bid.fixMax }} 元/MWh</div>
                    </div>
                </div>
            </div>

            <div class="param-block">
                <div class="param-head">
                    <span>成本测算</span>
                    <small>年度/月度覆盖率之和不超过 100%；年度双边/集中固定价部分受上下限约束（政策：基准价 0.453 元/kWh，上浮 20%、下浮 30%）</small>
                </div>
                <div class="param-grid">
                    <div class="param-field">
                        <label>年度合约覆盖率（%）</label>
                        <el-input v-model.number="form.cost.covAnnual" type="number" min="0" max="100" step="1" />
                    </div>
                    <div class="param-field">
                        <label>月度合约覆盖率（%）</label>
                        <el-input v-model.number="form.cost.covMonth" type="number" min="0" max="100" step="1" />
                    </div>
                    <div class="param-field">
                        <label>年度双边占比（%，≤40）</label>
                        <el-input v-model.number="form.cost.bilShare" type="number" min="0" max="40" step="1" />
                    </div>
                    <div class="param-field">
                        <label>年度双边价（元/MWh，&gt;0）</label>
                        <el-input v-model.number="form.cost.priceBil" type="number" min="0.01" step="1" />
                    </div>
                    <div class="param-field">
                        <label>年度集中价（元/MWh，&gt;0）</label>
                        <el-input v-model.number="form.cost.priceCent" type="number" min="0.01" step="1" />
                    </div>
                    <div class="param-field">
                        <label>年度固定价下限（元/MWh）</label>
                        <el-input v-model.number="form.cost.annualFixMin" type="number" min="0" step="1" />
                    </div>
                    <div class="param-field">
                        <label>年度固定价上限（元/MWh）</label>
                        <el-input v-model.number="form.cost.annualFixMax" type="number" min="0" step="1" />
                    </div>
                    <div class="param-field">
                        <label>双边分解方式</label>
                        <el-select v-if="editing" v-model="form.cost.bilCurve">
                            <el-option label="按平段分解" value="flat" />
                            <el-option label="按曲线分解" value="curve" />
                        </el-select>
                        <span v-else class="param-value">
                            {{ BIL_CURVE_LABELS[form.cost.bilCurve] || form.cost.bilCurve }}
                        </span>
                    </div>
                </div>
            </div>

            <div class="param-block">
                <div class="param-head">
                    <span>电量调整</span>
                    <small>{{ form.data.targetYear }} 电量 = {{ form.data.usageYear }} 实测 × 电量系数；客户级覆盖优先于全局默认</small>
                </div>
                <div class="param-grid">
                    <div class="param-field">
                        <label>默认电量系数（%）</label>
                        <el-input
                            v-model.number="form.qtyScale.default"
                            type="number"
                            :min="form.qtyScale.min"
                            :step="form.qtyScale.step"
                        />
                    </div>
                    <div class="param-field">
                        <label>调整步长（%）</label>
                        <el-input v-model.number="form.qtyScale.step" type="number" min="0.01" step="1" />
                    </div>
                    <div class="param-field">
                        <label>最小值（%）</label>
                        <el-input v-model.number="form.qtyScale.min" type="number" min="0" step="1" />
                    </div>
                    <div class="param-field">
                        <label>建议区间下限 / 上限（%）</label>
                        <div class="inline-inputs">
                            <el-input v-model.number="form.qtyScale.warnMin" type="number" min="0" step="1" />
                            <span>~</span>
                            <el-input v-model.number="form.qtyScale.warnMax" type="number" min="0" step="1" />
                        </div>
                    </div>
                    <div class="param-field readonly span-2">
                        <label>客户级覆盖</label>
                        <div class="readonly-value">
                            已预留结构（{{ overrideCount }} 个客户覆盖），按客户编码优先取值
                        </div>
                    </div>
                    <div class="param-field readonly span-2">
                        <label>取值规则</label>
                        <div class="readonly-value">客户覆盖 → 全局默认；超出建议区间仅提示，不拦截</div>
                    </div>
                </div>
            </div>

            <div class="param-block">
                <div class="param-head">
                    <span>年份配置</span>
                    <small>客户用电年份与电价年份独立配置；跨年时电价按同月同日对齐到用电年日期；目标年份仅用于页面与规则文案；用电外推月份默认 11、12 月</small>
                    <span class="year-scope">
                        用电 {{ form.data.usageYear }} 年 · 电价 {{ form.data.priceYear }} 年 · 结算 {{ form.data.stdSettleYear }} 年
                        {{ form.data.usageYear !== form.data.priceYear ? "（跨年对齐）" : "（同年）" }}
                    </span>
                </div>
                <div class="param-grid">
                    <div class="param-field">
                        <label>客户用电取数年份</label>
                        <el-select v-if="editing" v-model.number="form.data.usageYear">
                            <el-option
                                v-for="year in baseYearOptions"
                                :key="year"
                                :label="`${year} 年`"
                                :value="year"
                            />
                        </el-select>
                        <span v-else class="param-value">{{ form.data.usageYear }} 年</span>
                    </div>
                    <div class="param-field">
                        <label>电价取数年份</label>
                        <el-select v-if="editing" v-model.number="form.data.priceYear">
                            <el-option
                                v-for="year in baseYearOptions"
                                :key="year"
                                :label="`${year} 年`"
                                :value="year"
                            />
                        </el-select>
                        <span v-else class="param-value">{{ form.data.priceYear }} 年</span>
                    </div>
                    <div class="param-field">
                        <label>签约指导目标年份</label>
                        <el-select v-if="editing" v-model.number="form.data.targetYear">
                            <el-option
                                v-for="year in baseYearOptions"
                                :key="year"
                                :label="`${year} 年`"
                                :value="year"
                            />
                        </el-select>
                        <span v-else class="param-value">{{ form.data.targetYear }} 年</span>
                    </div>
                    <div class="param-field">
                        <label>跨年对齐方式</label>
                        <el-select v-if="editing" v-model="form.data.crossYearAlign">
                            <el-option
                                v-for="(label, value) in CROSS_YEAR_ALIGN_LABELS"
                                :key="value"
                                :label="label"
                                :value="value"
                            />
                        </el-select>
                        <span v-else class="param-value">
                            {{ CROSS_YEAR_ALIGN_LABELS[form.data.crossYearAlign] || form.data.crossYearAlign }}
                        </span>
                    </div>
                    <div class="param-field">
                        <label>曲线可选年份范围</label>
                        <div v-if="editing" class="inline-inputs">
                            <el-select
                                v-model.number="form.data.curveYearRange[0]"
                                style="flex: 1"
                            >
                                <el-option
                                    v-for="year in baseYearOptions"
                                    :key="year"
                                    :label="`${year} 年`"
                                    :value="year"
                                />
                            </el-select>
                            <span>~</span>
                            <el-select
                                v-model.number="form.data.curveYearRange[1]"
                                style="flex: 1"
                            >
                                <el-option
                                    v-for="year in baseYearOptions"
                                    :key="year"
                                    :label="`${year} 年`"
                                    :value="year"
                                />
                            </el-select>
                        </div>
                        <span v-else class="param-value">
                            {{ form.data.curveYearRange[0] }} 年 ~ {{ form.data.curveYearRange[1] }} 年
                        </span>
                    </div>
                    <div class="param-field">
                        <label>用电外推月份</label>
                        <el-select
                            v-if="editing"
                            v-model="form.data.usageExtrapolateMonths"
                            multiple
                            collapse-tags
                            collapse-tags-tooltip
                            placeholder="不勾选表示不外推"
                        >
                            <el-option
                                v-for="month in 12"
                                :key="month"
                                :label="`${month} 月`"
                                :value="month"
                            />
                        </el-select>
                        <span v-else class="param-value">{{ usageMonthsText }}</span>
                    </div>
                </div>
            </div>

            <div class="param-block">
                <div class="param-head">
                    <span>校验与数据规则</span>
                    <small>容差只影响导入校验，不改变 24 点之和、100% 合计等硬性检查</small>
                </div>
                <div class="param-grid">
                    <div class="param-field">
                        <label>占比合计容差</label>
                        <el-input v-model.number="form.validation.ratioTolerance" type="number" step="0.001" />
                    </div>
                    <div class="param-field">
                        <label>自定义曲线容差</label>
                        <el-input v-model.number="form.validation.customSumTolerance" type="number" step="0.01" />
                    </div>
                    <div class="param-field">
                        <label>价格上限（元/MWh）</label>
                        <el-input v-model.number="form.validation.priceMax" type="number" min="0" step="1" />
                    </div>
                    <div class="param-field">
                        <label>约定价差范围</label>
                        <div class="inline-inputs">
                            <el-input v-model.number="form.validation.spreadMin" type="number" step="0.1" />
                            <span>~</span>
                            <el-input v-model.number="form.validation.spreadMax" type="number" step="0.1" />
                        </div>
                    </div>
                </div>
            </div>
        </el-form>
    </el-card>
</template>

<script setup>
import { computed, onMounted, ref, watch } from "vue";
import { ElMessage } from "element-plus";
import { useSigningConfigStore } from "@/store/signingConfig";
import { useSigningGuidanceStore } from "@/store/signingGuidance";

const configStore = useSigningConfigStore();
const guidanceStore = useSigningGuidanceStore();
const form = ref(null);
const editing = ref(false);
const baseYearOptions = Array.from({ length: 16 }, (_, index) => 2020 + index);

const STD_TYPE_LABELS = { month: "月度标准平价", year: "年度标准平价" };
const FIX_MODE_LABELS = { monthly: "逐月固定价", batch: "批量固定价" };
const CURVE_MODE_LABELS = { std: "标准曲线", custom: "自定义曲线" };
const BIL_CURVE_LABELS = { flat: "按平段分解", curve: "按曲线分解" };
const CROSS_YEAR_ALIGN_LABELS = {
    same_month_day: "同月同日对齐",
    none: "不允许跨年",
};

const clone = (value) => JSON.parse(JSON.stringify(value));

const QTY_SCALE_DEFAULT = {
    default: 100,
    step: 5,
    min: 0,
    warnMin: 50,
    warnMax: 200,
    customerOverrides: {},
};

const syncForm = () => {
    form.value = configStore.signingParams ? clone(configStore.signingParams) : null;
    if (form.value) {
        form.value.qtyScale = {
            ...QTY_SCALE_DEFAULT,
            ...(form.value.qtyScale || {}),
        };
        // 年份配置兜底：旧数据或后端未回填时按测算基准年推导，避免控件为空
        const data = form.value.data || {};
        const baseYear = Number(data.baseYear) || 2026;
        form.value.data = {
            ...data,
            usageYear: Number(data.usageYear) || baseYear,
            priceYear: Number(data.priceYear) || baseYear,
            targetYear: Number(data.targetYear) || baseYear + 1,
            stdSettleYear: Number(data.stdSettleYear) || baseYear,
            // 曲线可选年份统一为 [起始年, 结束年] 数组
            curveYearRange: Array.isArray(data.curveYearRange)
                ? [
                      Number(data.curveYearRange[0]) || baseYear,
                      Number(data.curveYearRange[1]) || baseYear + 1,
                  ]
                : [
                      Number(data.curveYearStart) || baseYear,
                      Number(data.curveYearEnd) || baseYear + 1,
                  ],
            crossYearAlign: data.crossYearAlign || "same_month_day",
            // 用电外推月份：默认 11、12 月；空数组表示不外推
            usageExtrapolateMonths: Array.isArray(data.usageExtrapolateMonths)
                ? data.usageExtrapolateMonths
                      .map(Number)
                      .filter(
                          (month) =>
                              Number.isInteger(month) && month >= 1 && month <= 12
                      )
                : [11, 12],
        };
        delete form.value.data.curveYearStart;
        delete form.value.data.curveYearEnd;
    }
};

const overrideCount = computed(() =>
    Object.keys(form.value?.qtyScale?.customerOverrides || {}).length
);

const usageMonthsText = computed(() => {
    const months = form.value?.data?.usageExtrapolateMonths;
    if (!Array.isArray(months) || !months.length) return "不外推";
    return `${[...months].sort((a, b) => a - b).join("、")} 月`;
});

const bidTotal = computed(() => {
    if (!form.value) return 0;
    const { fixRatio, bidMonRatio, spotRatio } = form.value.bid;
    return Number(fixRatio || 0) + Number(bidMonRatio || 0) + Number(spotRatio || 0);
});

const handleEdit = () => {
    editing.value = true;
};

const handleCancel = () => {
    syncForm();
    editing.value = false;
};

const YEAR_FIELDS = [
    ["usageYear", "客户用电取数年份"],
    ["priceYear", "电价取数年份"],
    ["targetYear", "签约指导目标年份"],
    ["stdSettleYear", "年度结算均价取数年份"],
];

const validateYears = () => {
    const data = form.value?.data || {};
    for (const [key, label] of YEAR_FIELDS) {
        const value = Number(data[key]);
        if (!Number.isInteger(value) || value < 2000 || value > 2100) {
            return `${label}必须为 2000~2100 的整数`;
        }
    }
    const curveRange = Array.isArray(data.curveYearRange) ? data.curveYearRange : [];
    if (curveRange.length !== 2) {
        return "曲线可选年份范围必须为 [起始年, 结束年]";
    }
    const [curveStart, curveEnd] = curveRange.map(Number);
    if (
        !Number.isInteger(curveStart) ||
        !Number.isInteger(curveEnd) ||
        curveStart < 2000 ||
        curveStart > 2100 ||
        curveEnd < 2000 ||
        curveEnd > 2100
    ) {
        return "曲线可选年份必须为 2000~2100 的整数";
    }
    if (curveStart > curveEnd) {
        return "曲线可选起始年份不能大于结束年份";
    }
    if (
        data.crossYearAlign === "none" &&
        Number(data.usageYear) !== Number(data.priceYear)
    ) {
        return "跨年对齐方式为「不允许跨年」时，客户用电年份与电价年份必须一致";
    }
    const usageMonths = data.usageExtrapolateMonths;
    if (!Array.isArray(usageMonths)) {
        return "用电外推月份必须为数组";
    }
    if (
        usageMonths.some((month) => {
            const value = Number(month);
            return !Number.isInteger(value) || value < 1 || value > 12;
        })
    ) {
        return "用电外推月份必须为 1~12 的整数";
    }
    return "";
};

const handleSave = async () => {
    if (bidTotal.value !== 100) {
        ElMessage.warning("固定价、联动月度、联动现货占比之和必须为 100%");
        return;
    }
    const yearError = validateYears();
    if (yearError) {
        ElMessage.warning(yearError);
        return;
    }
    const qtyScale = form.value?.qtyScale;
    if (qtyScale) {
        const def = Number(qtyScale.default);
        const min = Number(qtyScale.min);
        if (!Number.isFinite(def) || def < min) {
            ElMessage.warning(`默认电量系数不能小于最小值 ${min}%`);
            return;
        }
        const warnMin = Number(qtyScale.warnMin);
        const warnMax = Number(qtyScale.warnMax);
        if (Number.isFinite(warnMin) && Number.isFinite(warnMax) && (def < warnMin || def > warnMax)) {
            ElMessage.warning(`电量系数 ${def}% 超出建议区间 ${warnMin}~${warnMax}%，请确认`);
        }
    }
    try {
        await configStore.saveSigningParams(form.value);
        guidanceStore.invalidateBase();
        syncForm();
        editing.value = false;
        ElMessage.success("签约指导参数已保存");
    } catch (error) {
        ElMessage.error(error?.response?.data?.error || "保存签约指导参数失败");
    }
};

watch(() => configStore.signingParams, syncForm, { deep: true });

onMounted(async () => {
    try {
        await configStore.loadSigningParams();
        syncForm();
        // 尚未保存过则直接进入编辑态，保存过则默认只读预览
        editing.value = !configStore.signingParamsUpdatedAt;
    } catch (error) {
        ElMessage.error(error?.response?.data?.error || "加载签约指导参数失败");
    }
});
</script>

<style scoped>
.card-head {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
}

.param-actions {
    margin-left: auto;
    display: flex;
    align-items: center;
    gap: 8px;
}

.param-updated {
    font-size: 12px;
    color: #98a2b3;
    white-space: nowrap;
}

.param-block {
    padding: 12px 0;
    border-top: 1px solid #eef2f7;
}

.param-block:first-of-type {
    border-top: none;
    padding-top: 0;
}

.param-head {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 10px;
    padding: 6px 10px;
    border-left: 3px solid #2563eb;
    border-radius: 7px;
    background: linear-gradient(90deg, #eef4ff 0%, #f8fafc 72%);
    flex-wrap: wrap;
}

.param-head > span {
    font-size: 13.5px;
    font-weight: 700;
    letter-spacing: 0.2px;
    color: #1d4ed8;
}

.param-head small {
    font-size: 11.5px;
    line-height: 1.45;
    color: #7a8698;
}

/* 年份取数口径：仅展示，固定在最右侧 */
.year-scope {
    margin-left: auto;
    display: inline-flex;
    align-items: center;
    padding: 3px 10px;
    border-radius: 999px;
    background: #eef4ff;
    border: 1px solid #d6e4ff;
    font-size: 12px;
    font-weight: 600;
    line-height: 1.4;
    color: #1d4ed8;
    white-space: nowrap;
}

.param-grid {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 10px 12px;
}

.param-field {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
    padding: 8px 10px;
    border: 1px solid #edf1f7;
    border-radius: 8px;
    background: #f8fafc;
    transition: border-color 0.15s ease, background 0.15s ease;
}

.param-field:hover {
    border-color: #d8e3f2;
}

.param-field:focus-within {
    border-color: #bfdbfe;
    background: #ffffff;
}

.param-field label {
    font-size: 12px;
    font-weight: 500;
    line-height: 1.35;
    color: #7a8698;
}

.param-field.readonly .readonly-value {
    display: flex;
    align-items: center;
    min-height: 20px;
    color: #334155;
    font-size: 13px;
    font-weight: 500;
    line-height: 1.5;
}

.param-value {
    display: flex;
    align-items: center;
    min-height: 20px;
    font-size: 14px;
    font-weight: 600;
    color: #0f172a;
    font-variant-numeric: tabular-nums;
}

.param-value.state::before {
    content: "";
    width: 6px;
    height: 6px;
    margin-right: 6px;
    border-radius: 50%;
    background: currentColor;
}

.param-value.state.on {
    color: #0f766e;
}

.param-value.state.off {
    color: #94a3b8;
}

.span-2 {
    grid-column: span 2;
}

.inline-inputs {
    display: flex;
    align-items: center;
    gap: 6px;
    color: #8a94a6;
}

/* 已保存状态：控件收成纯文本，不呈现禁用灰底 */
.param-form.is-view :deep(.el-input.is-disabled .el-input__wrapper) {
    padding: 0;
    background: transparent;
    box-shadow: none;
    cursor: default;
}

.param-form.is-view :deep(.el-input.is-disabled .el-input__inner) {
    color: #0f172a;
    -webkit-text-fill-color: #0f172a;
    font-size: 14px;
    font-weight: 600;
    cursor: default;
}

.param-form.is-view :deep(.el-input.is-disabled .el-input__suffix),
.param-form.is-view :deep(.el-input.is-disabled .el-input__prefix) {
    display: none;
}

@media (max-width: 1280px) {
    .param-grid {
        grid-template-columns: repeat(4, minmax(0, 1fr));
    }
}

@media (max-width: 1024px) {
    .param-grid {
        grid-template-columns: repeat(3, minmax(0, 1fr));
    }
}

@media (max-width: 860px) {
    .param-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
}

@media (max-width: 560px) {
    .param-grid {
        grid-template-columns: 1fr;
    }

    .span-2 {
        grid-column: span 1;
    }
}
</style>
