<template>
    <div class="microgrid-page">
        <AnimatedBackground />
        <MicrogridNav />
        <div class="page-container">
            <!-- 页头 -->
            <section class="sim-hero">
                <h1 class="hero-title">微电网<span class="gradient-text">收益模拟</span></h1>
                <p class="hero-subtitle">
                    填写储能参数并上传电费单与负荷数据，一键测算储能优化调度的收益提升
                </p>
            </section>

            <!-- 步骤条 -->
            <section class="mg-section steps-section">
                <div class="mg-container">
                    <div class="steps-bar">
                        <div
                            v-for="(s, i) in steps"
                            :key="s.title"
                            class="step-item"
                            :class="{ done: activeStep > i + 1, active: activeStep === i + 1 }"
                        >
                            <div class="step-index">
                                <i v-if="activeStep > i + 1" class="bi bi-check-lg"></i>
                                <span v-else>{{ i + 1 }}</span>
                            </div>
                            <div class="step-copy">
                                <div class="step-name">{{ s.title }}</div>
                                <div class="step-hint">{{ s.hint }}</div>
                            </div>
                            <i v-if="i < steps.length - 1" class="bi bi-chevron-right step-arrow"></i>
                        </div>
                    </div>
                </div>
            </section>

            <!-- Step 1 参数配置 -->
            <section class="mg-section" id="sim-params">
                <div class="mg-container">
                    <h2 class="mg-title">STEP 1 · <span class="gradient-text">参数配置</span></h2>
                    <p class="mg-subtitle">储能与电价参数，默认值可参考示例站点</p>
                    <div class="panel">
                        <div class="form-grid">
                            <div class="form-item" v-for="f in fields" :key="f.key">
                                <label class="form-label">{{ f.label }}</label>
                                <select v-if="f.type === 'select'" v-model="form[f.key]" class="form-input">
                                    <option v-for="opt in f.options" :key="opt.value" :value="opt.value">
                                        {{ opt.label }}
                                    </option>
                                </select>
                                <input
                                    v-else
                                    v-model="form[f.key]"
                                    class="form-input"
                                    type="number"
                                    :step="f.step || 'any'"
                                    :min="f.min"
                                    :max="f.max"
                                />
                            </div>
                        </div>
                        <div class="check-row">
                            <label class="check-item">
                                <input type="checkbox" v-model="form.allowPooling" />
                                <span>多路共用结算点，允许按汇总系统互济优化</span>
                            </label>
                            <label class="check-item">
                                <input type="checkbox" v-model="form.dailyTerminal" />
                                <span>每天末SOC回到当天初始值</span>
                            </label>
                        </div>
                        <p class="form-tip">
                            容量从收资表自动读取；已确认站点优先使用记忆参数。<br />
                            不将变压器kVA直接视为市电kW上限。
                        </p>
                        <button class="btn btn-primary btn-glow save-btn" @click="saveParams">
                            保存参数
                        </button>
                        <p class="status-tip" v-if="saveTip">
                            <i class="bi bi-check-circle-fill"></i>{{ saveTip }}
                        </p>
                    </div>
                </div>
            </section>

            <!-- Step 2 上传资料 -->
            <section class="mg-section section-alt" id="sim-upload">
                <div class="mg-container">
                    <h2 class="mg-title">STEP 2 · <span class="gradient-text">上传资料</span></h2>
                    <p class="mg-subtitle">电费单用于校核电价口径，负荷报表用于还原运行曲线</p>
                    <div class="upload-grid">
                        <!-- 电费单图片 -->
                        <div class="upload-card" :class="{ filled: billFile }">
                            <div class="upload-head">
                                <div class="upload-icon"><i class="bi bi-receipt"></i></div>
                                <div>
                                    <h3 class="upload-title">电费单图片</h3>
                                    <p class="upload-desc">支持 JPG / PNG，用于校核分时电价与基本电费</p>
                                </div>
                            </div>
                            <div class="bill-preview" v-if="billPreview">
                                <img :src="billPreview" alt="电费单预览" />
                            </div>
                            <label class="upload-drop">
                                <input type="file" accept="image/*" @change="onBillChange" />
                                <i class="bi bi-cloud-arrow-up"></i>
                                <span>{{ billFile ? billFile.name : "点击选择电费单图片" }}</span>
                            </label>
                            <p class="upload-status" v-if="billFile">
                                <i class="bi bi-check-circle-fill"></i>已识别电费单：大工业用电 · 两部制
                            </p>
                        </div>

                        <!-- 负荷数据 Excel -->
                        <div class="upload-card" :class="{ filled: excelFile }">
                            <div class="upload-head">
                                <div class="upload-icon green"><i class="bi bi-file-earmark-spreadsheet"></i></div>
                                <div>
                                    <h3 class="upload-title">负荷监测报表</h3>
                                    <p class="upload-desc">支持 .xls / .xlsx，需包含记录时间、储能功率、电网功率、负载功率</p>
                                </div>
                            </div>
                            <div class="excel-preview" v-if="excelFile">
                                <div class="excel-row">
                                    <i class="bi bi-file-earmark-excel"></i>
                                    <div class="excel-meta">
                                        <div class="excel-name">{{ excelFile.name }}</div>
                                        <div class="excel-size">{{ (excelFile.size / 1024).toFixed(1) }} KB · 解析成功 2,880 条记录</div>
                                    </div>
                                </div>
                            </div>
                            <label class="upload-drop">
                                <input type="file" accept=".xls,.xlsx" @change="onExcelChange" />
                                <i class="bi bi-cloud-arrow-up"></i>
                                <span>{{ excelFile ? excelFile.name : "点击选择负荷监测报表" }}</span>
                            </label>
                            <p class="upload-status" v-if="excelFile">
                                <i class="bi bi-check-circle-fill"></i>已解析：负荷监测报表(4#ESC微网控制器)
                            </p>
                        </div>
                    </div>
                </div>
            </section>

            <!-- Step 3 生成报告 -->
            <section class="mg-section" id="sim-report">
                <div class="mg-container">
                    <h2 class="mg-title">STEP 3 · <span class="gradient-text">收益报告</span></h2>
                    <p class="mg-subtitle">生成后可查看完整测算明细，并支持打印留档</p>

                    <div class="generate-bar" v-if="!generated">
                        <button class="btn btn-primary btn-glow" @click="generateReport">
                            <i class="bi bi-stars"></i>生成收益报告
                        </button>
                        <p class="generate-tip" v-if="generateTip">
                            <i class="bi bi-info-circle"></i>{{ generateTip }}
                        </p>
                    </div>

                    <div class="report-toolbar" v-else>
                        <span class="done-tip">
                            <i class="bi bi-check-circle-fill"></i>报告已生成（演示数据）
                        </span>
                        <div class="toolbar-btns">
                            <button class="btn btn-outline" @click="resetReport">重新测算</button>
                            <button class="btn btn-outline" @click="printReport">
                                <i class="bi bi-printer"></i>打印报告
                            </button>
                        </div>
                    </div>

                    <ReportView ref="reportRef" v-if="generated" />
                </div>
            </section>

            <SiteFooter />
        </div>
    </div>
</template>

<script setup>
import { onMounted, onUnmounted, reactive, ref, nextTick } from "vue";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import AnimatedBackground from "../components/AnimatedBackground.vue";
import MicrogridNav from "../components/MicrogridNav.vue";
import SiteFooter from "../components/SiteFooter.vue";
import ReportView from "./ReportView.vue";

gsap.registerPlugin(ScrollTrigger);

const steps = [
    { title: "参数配置", hint: "储能 / 电价参数" },
    { title: "上传资料", hint: "电费单 + 负荷报表" },
    { title: "生成报告", hint: "收益汇总与明细" },
];
const activeStep = ref(1);

const fields = [
    { key: "powerKw", label: "储能额定功率（kW）" },
    { key: "energyKwh", label: "储能额定容量（kWh）" },
    { key: "gridLimitKw", label: "市电功率上限（kW）" },
    { key: "efficiency", label: "往返效率（0~1）", step: "0.01", min: 0, max: 1 },
    { key: "initialSoc", label: "初始SOC（0~1）", step: "0.01", min: 0, max: 1 },
    { key: "socMin", label: "SOC下限（0~1）", step: "0.01", min: 0, max: 1 },
    { key: "socMax", label: "SOC上限（0~1）", step: "0.01", min: 0, max: 1 },
    { key: "userFlat", label: "用户平段电价（元/kWh）", step: "0.00001" },
    { key: "balanceFlat", label: "平衡机制平段基准价", step: "0.00001" },
    { key: "annualPrice", label: "年度交易均价", step: "0.00001" },
    { key: "maxGapMinutes", label: "允许线性补齐的最长空缺（分钟）", step: "0.1" },
    {
        key: "limitMode",
        label: "市电上限适用范围",
        type: "select",
        options: [
            { label: "仅充电时", value: "charging" },
            { label: "全时段", value: "always" },
        ],
    },
];

const form = reactive({
    powerKw: 1300.0,
    energyKwh: 2610.0,
    gridLimitKw: 1800.0,
    efficiency: 0.88,
    initialSoc: 0.0,
    socMin: 0.0,
    socMax: 1.0,
    userFlat: 0.56,
    balanceFlat: 0.375,
    annualPrice: 0.37214,
    maxGapMinutes: 5.0,
    limitMode: "charging",
    allowPooling: true,
    dailyTerminal: false,
});

const saveTip = ref("");
const saveParams = () => {
    saveTip.value = "参数已保存，将用于本次收益测算";
    activeStep.value = Math.max(activeStep.value, 2);
    setTimeout(() => (saveTip.value = ""), 3000);
};

/* ---------------- 上传 ---------------- */
const billFile = ref(null);
const billPreview = ref("");
const excelFile = ref(null);

const onBillChange = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (billPreview.value) URL.revokeObjectURL(billPreview.value);
    billFile.value = file;
    billPreview.value = URL.createObjectURL(file);
};

const onExcelChange = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    excelFile.value = file;
};

/* ---------------- 生成报告 ---------------- */
const generated = ref(false);
const generateTip = ref("");
const reportRef = ref(null);

const generateReport = () => {
    if (!billFile.value || !excelFile.value) {
        generateTip.value = "请先上传电费单图片与负荷监测报表";
        return;
    }
    generateTip.value = "";
    generated.value = true;
    activeStep.value = 3;
    nextTick(() => {
        reportRef.value && reportRef.value.$el.scrollIntoView({ behavior: "smooth", block: "start" });
        ScrollTrigger.refresh();
    });
};

const resetReport = () => {
    generated.value = false;
    activeStep.value = 1;
    document.getElementById("sim-params")?.scrollIntoView({ behavior: "smooth" });
};

const printReport = () => window.print();

onMounted(() => {
    gsap.utils.toArray(".mg-section").forEach((el) => {
        gsap.from(el, {
            scrollTrigger: {
                trigger: el,
                start: "top 85%",
                toggleActions: "play none none reverse",
            },
            y: 50,
            opacity: 0,
            duration: 0.9,
        });
    });
});

onUnmounted(() => {
    if (billPreview.value) URL.revokeObjectURL(billPreview.value);
});
</script>

<style scoped>
.microgrid-page {
    position: relative;
    overflow-x: hidden;
    background: #ffffff;
    color: #1e293b;
    min-height: 100vh;
}

.page-container {
    position: relative;
    z-index: 10;
    padding-top: 64px;
}

/* ===== 通用 ===== */
.mg-section {
    padding: 90px 40px;
    position: relative;
}

.section-alt {
    background: linear-gradient(145deg, #f0f5fe 0%, #e9f0fa 100%);
}

.mg-container {
    max-width: 1400px;
    margin: 0 auto;
}

.mg-title {
    font-size: 2.4rem;
    font-weight: 800;
    color: #13294b;
    text-align: center;
    margin-bottom: 16px;
}

.gradient-text {
    background: linear-gradient(120deg, #0072ff, #00c6ff, #667eea);
    background-size: 200% auto;
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
    animation: gradientShift 4s ease infinite;
}

@keyframes gradientShift {
    0% { background-position: 0% center; }
    50% { background-position: 100% center; }
    100% { background-position: 0% center; }
}

.mg-subtitle {
    text-align: center;
    color: #5a6b8c;
    margin-bottom: 48px;
    font-size: 1.1rem;
}

/* ===== 页头 ===== */
.sim-hero {
    padding: 100px 40px 20px;
    text-align: center;
    background: linear-gradient(145deg, #f0f5fe 0%, #e9f0fa 100%);
}

.hero-title {
    font-size: 3rem;
    font-weight: 800;
    color: #13294b;
    margin-bottom: 18px;
}

.hero-subtitle {
    font-size: 1.1rem;
    color: #475569;
    line-height: 1.8;
    max-width: 760px;
    margin: 0 auto;
}

/* ===== 步骤条 ===== */
.steps-section {
    padding: 40px 40px 0;
}

.steps-bar {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 18px;
    background: rgba(255, 255, 255, 0.7);
    backdrop-filter: blur(8px);
    border: 1px solid rgba(255, 255, 255, 0.9);
    border-radius: 20px;
    padding: 18px 26px;
    box-shadow: 0 15px 30px -10px rgba(0, 60, 130, 0.2);
}

.step-item {
    display: flex;
    align-items: center;
    gap: 12px;
    flex: 1;
}

.step-index {
    width: 38px;
    height: 38px;
    border-radius: 12px;
    background: #e8eff9;
    color: #5a6b8c;
    font-weight: 800;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    transition: all 0.3s;
}

.step-item.active .step-index {
    background: linear-gradient(135deg, #00c6ff, #0072ff);
    color: #fff;
    box-shadow: 0 10px 20px -8px rgba(0, 114, 255, 0.6);
}

.step-item.done .step-index {
    background: linear-gradient(135deg, #34d399, #10b981);
    color: #fff;
}

.step-name {
    font-weight: 700;
    color: #13294b;
    font-size: 0.98rem;
}

.step-hint {
    font-size: 0.82rem;
    color: #8a9bb0;
    margin-top: 2px;
}

.step-arrow {
    color: #c3d0e0;
    margin-left: auto;
}

/* ===== 面板 ===== */
.panel {
    background: rgba(255, 255, 255, 0.72);
    backdrop-filter: blur(8px);
    border: 1px solid rgba(255, 255, 255, 0.9);
    border-radius: 25px;
    padding: 36px;
    box-shadow: 0 15px 30px -10px rgba(0, 60, 130, 0.2);
}

.form-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 18px 32px;
    max-width: 1100px;
    margin: 0 auto;
}

.form-item {
    display: flex;
    flex-direction: column;
    gap: 8px;
}

.form-label {
    font-size: 0.92rem;
    font-weight: 600;
    color: #2d4a74;
}

.form-input {
    width: 100%;
    padding: 10px 14px;
    border: 1px solid #dbe4f0;
    border-radius: 10px;
    background: #fff;
    color: #13294b;
    font-size: 0.95rem;
    outline: none;
    transition: border-color 0.25s, box-shadow 0.25s;
}

.form-input:focus {
    border-color: #0072ff;
    box-shadow: 0 0 0 3px rgba(0, 114, 255, 0.12);
}

.check-row {
    display: flex;
    flex-direction: column;
    gap: 12px;
    max-width: 1100px;
    margin: 24px auto 0;
    padding-top: 22px;
    border-top: 1px dashed rgba(0, 114, 255, 0.18);
}

.check-item {
    display: flex;
    align-items: center;
    gap: 10px;
    color: #2d4a74;
    font-size: 0.92rem;
    cursor: pointer;
}

.check-item input {
    width: 16px;
    height: 16px;
    accent-color: #0072ff;
}

.form-tip {
    max-width: 1100px;
    margin: 18px auto 0;
    color: #8a9bb0;
    font-size: 0.85rem;
    line-height: 1.7;
}

.save-btn {
    display: block;
    width: 100%;
    max-width: 1100px;
    margin: 24px auto 0;
    justify-content: center;
}

.status-tip {
    text-align: center;
    color: #10b981;
    font-weight: 600;
    font-size: 0.9rem;
    margin: 12px 0 0;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
}

/* ===== 上传 ===== */
.upload-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 25px;
}

.upload-card {
    background: rgba(255, 255, 255, 0.75);
    backdrop-filter: blur(8px);
    border: 1px solid rgba(255, 255, 255, 0.9);
    border-radius: 25px;
    padding: 28px;
    box-shadow: 0 15px 30px -10px rgba(0, 60, 130, 0.2);
    transition: all 0.3s;
}

.upload-card.filled {
    border-color: rgba(0, 160, 255, 0.45);
}

.upload-head {
    display: flex;
    gap: 16px;
    align-items: flex-start;
    margin-bottom: 18px;
}

.upload-icon {
    width: 52px;
    height: 52px;
    border-radius: 16px;
    background: linear-gradient(135deg, #00c6ff, #0072ff);
    color: #fff;
    font-size: 22px;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    box-shadow: 0 12px 22px -8px rgba(0, 114, 255, 0.5);
}

.upload-icon.green {
    background: linear-gradient(135deg, #34d399, #059669);
    box-shadow: 0 12px 22px -8px rgba(16, 185, 129, 0.5);
}

.upload-title {
    font-size: 1.1rem;
    font-weight: 700;
    color: #13294b;
    margin: 0 0 6px;
}

.upload-desc {
    color: #8a9bb0;
    font-size: 0.85rem;
    line-height: 1.6;
    margin: 0;
}

.bill-preview {
    border-radius: 14px;
    overflow: hidden;
    margin-bottom: 16px;
    border: 1px solid #e0e7ed;
    max-height: 220px;
}

.bill-preview img {
    width: 100%;
    max-height: 220px;
    object-fit: cover;
    display: block;
}

.excel-preview {
    margin-bottom: 16px;
    background: #f7fafc;
    border-radius: 14px;
    padding: 18px;
    border: 1px solid #e0e7ed;
}

.excel-row {
    display: flex;
    align-items: center;
    gap: 14px;
}

.excel-row > i {
    font-size: 1.8rem;
    color: #059669;
}

.excel-name {
    font-weight: 700;
    color: #13294b;
    font-size: 0.92rem;
    word-break: break-all;
}

.excel-size {
    color: #8a9bb0;
    font-size: 0.82rem;
    margin-top: 4px;
}

.upload-drop {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    padding: 18px;
    border: 1.5px dashed #b9cbe0;
    border-radius: 14px;
    color: #0072ff;
    font-weight: 600;
    font-size: 0.92rem;
    cursor: pointer;
    transition: all 0.3s;
    text-align: center;
}

.upload-drop:hover {
    border-color: #0072ff;
    background: rgba(0, 114, 255, 0.04);
}

.upload-drop input {
    display: none;
}

.upload-drop i {
    font-size: 1.2rem;
    flex-shrink: 0;
}

.upload-status {
    margin: 14px 0 0;
    color: #10b981;
    font-size: 0.85rem;
    font-weight: 600;
    display: flex;
    align-items: center;
    gap: 6px;
}

/* ===== 生成 ===== */
.generate-bar {
    text-align: center;
}

.generate-bar .btn {
    padding: 16px 40px;
    font-size: 1.05rem;
}

.generate-tip {
    margin-top: 16px;
    color: #f59e0b;
    font-weight: 600;
    font-size: 0.9rem;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
}

.report-toolbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 18px;
    flex-wrap: wrap;
    margin-bottom: 28px;
    background: rgba(255, 255, 255, 0.7);
    border: 1px solid rgba(255, 255, 255, 0.9);
    border-radius: 18px;
    padding: 16px 24px;
    box-shadow: 0 15px 30px -10px rgba(0, 60, 130, 0.15);
}

.done-tip {
    color: #10b981;
    font-weight: 700;
    display: flex;
    align-items: center;
    gap: 8px;
}

.toolbar-btns {
    display: flex;
    gap: 12px;
}

/* ===== 按钮 ===== */
.btn {
    padding: 12px 26px;
    border-radius: 50px;
    font-weight: 600;
    font-size: 0.95rem;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    transition: all 0.3s ease;
    border: none;
    cursor: pointer;
}

.btn-primary {
    background: linear-gradient(135deg, #00c6ff 0%, #0072ff 100%);
    color: #fff;
    box-shadow: 0 12px 24px -10px rgba(0, 114, 255, 0.6);
}

.btn-primary:hover {
    transform: translateY(-3px);
    box-shadow: 0 18px 32px -12px rgba(0, 114, 255, 0.7);
}

.btn-outline {
    background: transparent;
    color: #0072ff;
    border: 2px solid #0072ff;
}

.btn-outline:hover {
    background: rgba(0, 114, 255, 0.05);
}

/* ===== 响应式 ===== */
@media (max-width: 992px) {
    .form-grid,
    .upload-grid {
        grid-template-columns: 1fr;
    }
    .steps-bar {
        flex-direction: column;
        align-items: flex-start;
    }
    .step-item {
        width: 100%;
    }
    .step-arrow {
        display: none;
    }
}

@media (max-width: 768px) {
    .mg-section {
        padding: 60px 20px;
    }
    .mg-title {
        font-size: 1.8rem;
    }
    .sim-hero {
        padding: 70px 20px 10px;
    }
    .hero-title {
        font-size: 2rem;
    }
    .steps-section {
        padding: 30px 20px 0;
    }
    .panel {
        padding: 22px 18px;
    }
    .report-toolbar {
        flex-direction: column;
        align-items: flex-start;
    }
}
</style>
