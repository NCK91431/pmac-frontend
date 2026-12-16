<template>
    <div class="bond-page">
        <PageHeader
            title="履约保函测算"
            subtitle="售电公司 / 负荷类虚拟电厂与发电类虚拟电厂履约保函快速试算"
            icon="bi bi-shield-check"
        />

        <el-card shadow="never" class="section-card">
            <template #header>
                <div class="card-head">
                    <div class="head-main">
                        <div class="title-row">
                            <span class="card-title">履约保函测算</span>
                            <el-tag type="info" size="small" effect="light">小工具</el-tag>
                        </div>
                        <span class="card-desc">
                            参数仅用于本地试算，实时联动结果，不保存到数据库
                        </span>
                    </div>
                </div>
            </template>

            <div class="bond-section">
                <div class="bond-section-head">
                    <span class="bond-section-title">售电公司 / 负荷类虚拟电厂</span>
                    <span class="bond-section-sub">按预计年售电量测算</span>
                </div>

                <div class="bond-fields">
                    <div class="bond-field">
                        <label>年售电量（12 个月累计）</label>
                        <el-input v-model.number="bondForm.retail.qty" type="number" min="0" step="1000">
                            <template #suffix>万kWh</template>
                        </el-input>
                    </div>
                    <div class="bond-field">
                        <label>信用评价等级</label>
                        <el-select v-model="bondForm.retail.grade">
                            <el-option
                                v-for="item in BOND_GRADES"
                                :key="item.value"
                                :label="item.label"
                                :value="item.value"
                            />
                        </el-select>
                    </div>
                    <div class="bond-field">
                        <label>调整系数</label>
                        <el-input v-model.number="bondForm.retail.k" type="number" min="0" step="0.1">
                            <template #suffix>倍</template>
                        </el-input>
                    </div>
                </div>

                <div class="bond-results">
                    <div
                        v-for="item in retailItems"
                        :key="item.label"
                        class="bond-result"
                        :class="{ primary: item.primary }"
                    >
                        <span class="bond-result-label">{{ item.label }}</span>
                        <b class="bond-result-value">
                            {{ item.value }}
                            <small>{{ item.unit }}</small>
                        </b>
                        <span class="bond-result-desc">{{ item.desc }}</span>
                    </div>
                </div>
            </div>

            <div class="bond-section">
                <div class="bond-section-head">
                    <span class="bond-section-title">发电类虚拟电厂</span>
                    <span class="bond-section-sub">按代理新能源项目装机容量测算</span>
                </div>

                <div class="bond-fields">
                    <div class="bond-field">
                        <label>代理新能源项目装机容量</label>
                        <el-input v-model.number="bondForm.vpp.cap" type="number" min="0" step="1">
                            <template #suffix>MW</template>
                        </el-input>
                    </div>
                    <div class="bond-field">
                        <label>全省同类项目年平均发电小时数</label>
                        <el-input v-model.number="bondForm.vpp.hours" type="number" min="0" step="10">
                            <template #suffix>小时/年</template>
                        </el-input>
                    </div>
                    <div class="bond-field">
                        <label>信用评价等级</label>
                        <el-select v-model="bondForm.vpp.grade">
                            <el-option
                                v-for="item in BOND_GRADES"
                                :key="item.value"
                                :label="item.label"
                                :value="item.value"
                            />
                        </el-select>
                    </div>
                </div>

                <div class="bond-results">
                    <div
                        v-for="item in vppItems"
                        :key="item.label"
                        class="bond-result"
                        :class="{ primary: item.primary }"
                    >
                        <span class="bond-result-label">{{ item.label }}</span>
                        <b class="bond-result-value">
                            {{ item.value }}
                            <small>{{ item.unit }}</small>
                        </b>
                        <span class="bond-result-desc">{{ item.desc }}</span>
                    </div>
                </div>
            </div>

            <p class="bond-note">
                信用率按各类别所选信用等级计算；初始额度低于 200 万元时按 200 万元计。
                <span v-if="retailResult.hitMin || vppResult.hitMin" class="bond-min-tip">
                    部分口径已触及最低额度
                </span>
            </p>
        </el-card>
    </div>
</template>

<script setup>
import { computed, reactive } from "vue";
import {
    BOND_GRADES,
    BOND_GRADE_MAP,
    calcBondRetail,
    calcBondVpp,
} from "@/utils/bondCalculator";
import { DEFAULT_BOND } from "@/store/signingConfig";
import PageHeader from "@/components/PageHeader.vue";

const bondForm = reactive({
    retail: { ...DEFAULT_BOND.retail },
    vpp: { ...DEFAULT_BOND.vpp },
});

const gradeInfo = (grade) => BOND_GRADE_MAP[grade] || { rate: 0 };
const gradeName = (grade) => (grade === "AAA3" ? "AAA 连续三年" : grade);
const gradeRate = (grade) => `${Math.round(gradeInfo(grade).rate * 100)}%`;

const retailResult = computed(() => calcBondRetail(bondForm.retail));
const vppResult = computed(() => calcBondVpp(bondForm.vpp));

const buildBondItems = (result, isVpp, grade) => {
    const rate = gradeRate(grade);
    return [
        {
            label: "初始信用额度要求",
            value: result.req.toFixed(2),
            unit: "万元",
            desc: "电量 × 1 分/kWh × 系数，下限 200 万元",
        },
        {
            label: "无担保信用额度",
            value: result.free.toFixed(2),
            unit: "万元",
            desc: `担保额度 × ${rate}（${gradeName(grade)}）`,
        },
        {
            label: "需提交履约保函",
            value: result.need.toFixed(2),
            unit: "万元",
            primary: true,
            desc: result.hitMin ? `按 200 万元下限 ÷（1＋${rate}）` : `要求 ÷（1＋${rate}）`,
        },
        {
            label: result.unitName,
            value: result.unit.toFixed(2),
            unit: result.unitLabel,
            desc: isVpp ? "保函 ÷ 年发电量，数值同 厘/kWh" : "保函 ÷ 年售电量",
        },
    ];
};

const retailItems = computed(() =>
    buildBondItems(retailResult.value, false, bondForm.retail.grade)
);

const vppItems = computed(() =>
    buildBondItems(vppResult.value, true, bondForm.vpp.grade)
);
</script>

<style scoped>
.bond-page {
    padding: 20px 24px 48px;
    min-height: inherit;
    background:
        radial-gradient(900px 340px at 0% 0%, rgba(219, 234, 254, 0.6), rgba(219, 234, 254, 0) 70%),
        linear-gradient(180deg, #f7f9fc 0%, #edf1f7 100%);
}

.section-card {
    border-top: 2px solid #0f766e;
}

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
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-size: 15px;
    font-weight: 700;
    letter-spacing: 0.2px;
    color: #115e59;
}

.card-title::before {
    content: "";
    width: 4px;
    height: 16px;
    border-radius: 3px;
    background: linear-gradient(180deg, #0f766e, #22c55e);
    box-shadow: 0 0 0 3px rgba(15, 118, 110, 0.12);
}

.card-desc {
    font-size: 12px;
    color: #64748b;
    line-height: 1.5;
}

.card-head :deep(.el-tag) {
    display: inline-flex;
    align-items: center;
    height: 22px;
    padding: 0 10px;
    border-radius: 999px;
    font-size: 11.5px;
    font-weight: 600;
    letter-spacing: 0.2px;
    color: #0f766e;
    background: #f0fdfa;
    border-color: #a7f3d0;
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
}

.card-head :deep(.el-tag)::before {
    content: "";
    width: 5px;
    height: 5px;
    margin-right: 5px;
    border-radius: 50%;
    background: currentColor;
    opacity: 0.75;
}

.bond-section + .bond-section {
    margin-top: 18px;
    padding-top: 16px;
    border-top: 1px dashed #e2e8f0;
}

.bond-section-head {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 10px;
}

.bond-section-title {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12.5px;
    font-weight: 600;
    color: #334155;
}

.bond-section-title::before {
    content: "";
    width: 3px;
    height: 12px;
    border-radius: 2px;
    background: #0f766e;
}

.bond-section-sub {
    font-size: 11.5px;
    color: #94a3b8;
}

.bond-fields {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px 16px;
}

.bond-field label {
    display: block;
    margin-bottom: 6px;
    font-size: 12px;
    font-weight: 600;
    color: #475569;
}

.bond-results {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 12px;
    margin-top: 16px;
}

.bond-result {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 12px 14px;
    border: 1px solid #eef2f7;
    border-radius: 10px;
    background: #f8fafc;
}

.bond-result.primary {
    border-color: #bfe6df;
    background: linear-gradient(135deg, #f0fdfa 0%, #f7fefc 100%);
}

.bond-result-label {
    font-size: 11.5px;
    font-weight: 600;
    color: #64748b;
}

.bond-result-value {
    font-size: 20px;
    font-weight: 700;
    letter-spacing: -0.3px;
    color: #0f172a;
    font-variant-numeric: tabular-nums;
}

.bond-result.primary .bond-result-value {
    color: #0f766e;
}

.bond-result-value small {
    margin-left: 3px;
    font-size: 11.5px;
    font-weight: 500;
    color: #94a3b8;
}

.bond-result-desc {
    font-size: 11px;
    color: #9aa5b5;
}

.bond-note {
    margin: 12px 0 0;
    padding-top: 12px;
    border-top: 1px dashed #e2e8f0;
    font-size: 11.5px;
    color: #8b95a5;
}

.bond-min-tip {
    color: #b45309;
    margin-left: 8px;
}

@media (max-width: 1100px) {
    .bond-fields {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .bond-results {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
}

:deep(.el-card) {
    border: 1px solid #dfe7f1;
    border-radius: 12px;
    box-shadow:
        0 1px 2px rgba(15, 23, 42, 0.05),
        0 8px 24px -12px rgba(15, 23, 42, 0.18);
}

:deep(.el-card__header) {
    padding: 13px 18px;
    background: linear-gradient(90deg, #e8f6f4 0%, #f6fbfa 55%, #ffffff 100%);
    border-bottom: 1px solid #d9eeea;
}
</style>
