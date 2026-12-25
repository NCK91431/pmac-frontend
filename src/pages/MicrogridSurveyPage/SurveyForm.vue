<template>
    <div class="survey-form">
        <div v-if="succeeded" class="success-card">
            <div class="success-icon"><i class="bi bi-check2-circle"></i></div>
            <h3>提交成功</h3>
            <p>
                我们会尽快联系你，安排专人帮园区做优化。
                如需再登记一个园区，可继续填写。
            </p>
            <div class="success-actions">
                <el-button type="primary" @click="resetForm">再填一份</el-button>
                <el-button @click="emit('view-records')">查看我的提交</el-button>
            </div>
        </div>

        <el-form
            v-else
            ref="formRef"
            :model="form"
            :rules="rules"
            label-position="top"
            class="form-body"
            @submit.prevent
        >
            <div class="form-intro progress-panel">
                <div class="progress-head">
                    <div>
                        <h3>9 个勾选，已完成 <b>{{ answeredCount }}</b>/9</h3>
                        <p>{{ stepHint }}</p>
                    </div>
                    <span class="identity-chip">
                        <i class="bi bi-person-check"></i>{{ identityLabel }}
                    </span>
                </div>
                <div class="progress-track">
                    <div v-for="group in 3" :key="group" class="progress-group">
                        <span
                            v-for="index in 3"
                            :key="index"
                            class="progress-seg"
                            :class="{ done: (group - 1) * 3 + index <= answeredCount }"
                        ></span>
                    </div>
                </div>
            </div>

            <div ref="stepWrap" class="step-wrap">
                <section v-if="step <= 2" class="form-card">
                    <div class="card-head">
                        <h4>{{ currentSection.title }}</h4>
                        <span class="card-sub">{{ currentSection.subtitle }}</span>
                        <span class="step-chip">第 {{ step + 1 }} / 3 组</span>
                    </div>

                    <template v-for="question in currentSection.questions" :key="question.field">
                        <div class="question">
                            <div class="q-title-row">
                                <span class="q-no">{{ question.no }}</span>
                                <span class="q-text">{{ question.text }}</span>
                                <span v-if="question.tag" class="q-tag">{{ question.tag }}</span>
                            </div>
                            <el-form-item
                                :prop="question.field"
                                :rules="rulesFor(question)"
                                class="q-form-item"
                            >
                                <ChoiceGroup
                                    v-model="form[question.field]"
                                    :options="question.options"
                                    :multiple="Boolean(question.multiple)"
                                    :disabled="isQuestionDisabled(question)"
                                    :columns="question.options.length"
                                />
                            </el-form-item>
                            <p v-if="isQuestionDisabled(question)" class="q-skip">
                                第 04 题选了“没有光伏”，本题自动跳过。
                            </p>
                        </div>
                    </template>
                </section>

                <section v-else class="form-card">
                    <div class="card-head">
                        <h4>最后一步：留个园区信息</h4>
                        <span class="card-sub">约 20 秒</span>
                        <span class="step-chip">9 / 9 已完成</span>
                    </div>
                    <div class="grid-2">
                        <el-form-item label="园区叫什么名字？" prop="park_name">
                            <el-input v-model="form.park_name" maxlength="128" placeholder="园区或企业名称" />
                        </el-form-item>
                        <el-form-item label="在哪个城市？" prop="city">
                            <el-input v-model="form.city" maxlength="64" placeholder="如：深圳市" />
                        </el-form-item>
                        <el-form-item label="储能多大（kWh）？" prop="storage_kwh">
                            <el-input v-model="form.storage_kwh" type="number" min="0" placeholder="不确定可留空" />
                        </el-form-item>
                        <el-form-item label="光伏多大（kWp）？" prop="pv_kwp">
                            <el-input v-model="form.pv_kwp" type="number" min="0" placeholder="没有填 0" />
                        </el-form-item>
                    </div>
                    <div v-if="showContact" class="grid-2">
                        <el-form-item label="填写人及电话/微信" prop="contact_name">
                            <el-input v-model="form.contact_name" maxlength="64" placeholder="姓名或称呼" />
                        </el-form-item>
                        <el-form-item label="联系电话 / 微信" prop="contact_phone">
                            <el-input v-model="form.contact_phone" maxlength="32" placeholder="手机号或微信号" />
                        </el-form-item>
                    </div>
                    <el-form-item label="你是哪一方？" prop="respondent_role">
                        <ChoiceGroup
                            v-model="form.respondent_role"
                            :options="OPTIONS.respondent_role"
                            :columns="3"
                        />
                    </el-form-item>
                    <p class="form-tip">
                        <i class="bi bi-shield-check"></i>
                        不产生任何费用或采购义务。后续如需查看数据、接入设备或调计划，均须另行征得贵方同意。
                    </p>
                </section>
            </div>

            <div class="step-nav">
                <el-button v-if="step > 0" text @click="goStep(step - 1)">
                    <i class="bi bi-arrow-left"></i> 上一组
                </el-button>
                <span v-else class="step-hint">勾完这 3 题，自动进入下一组</span>

                <template v-if="step <= 2">
                    <span class="step-hint">
                        {{ groupDone(step) ? "本组已完成" : `还差 ${remainingInStep} 题` }}
                    </span>
                    <el-button type="primary" plain :disabled="!groupDone(step)" @click="goStep(step + 1)">
                        下一组
                    </el-button>
                </template>
            </div>

            <div v-if="step === 3" class="form-actions">
                <el-button type="primary" size="large" :loading="submitting" @click="onSubmit">
                    提交，等我们联系你
                </el-button>
                <el-button size="large" :disabled="submitting" @click="resetForm">重置</el-button>
            </div>
        </el-form>

        <div v-if="showCelebration" ref="celebrateRef" class="celebrate-mask">
            <span
                v-for="dot in 12"
                :key="dot"
                class="celebrate-dot"
                :style="dotStyle(dot)"
            ></span>
            <div class="celebrate-card">
                <div class="celebrate-icon"><i class="bi bi-patch-check-fill"></i></div>
                <h3>{{ celebration.title }}</h3>
                <p>{{ celebration.subtitle }}</p>
                <div class="celebrate-progress">已完成 {{ answeredCount }} / 9</div>
            </div>
        </div>
    </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from "vue";
import gsap from "gsap";
import { ElMessage } from "element-plus";
import { submitSurvey } from "./api";
import { identityParams } from "./identity";
import { SECTIONS, OPTIONS, ANSWER_FIELDS } from "./options";
import ChoiceGroup from "./ChoiceGroup.vue";

const props = defineProps({
    identityLabel: { type: String, default: "匿名填写" },
    hasIdentity: { type: Boolean, default: false },
});

const emit = defineEmits(["submitted", "view-records"]);

const CELEBRATIONS = [
    { title: "太棒了！", subtitle: "第一组完成，园区的底子已经摸清。" },
    { title: "太好了！", subtitle: "第二组完成，增收空间有数了。" },
    { title: "全部搞定！", subtitle: "9 个问题完成，最后留个园区信息，我们马上安排人联系你。" },
];

const DOT_COLORS = ["#2f6fd0", "#00c6ff", "#43e97b", "#ffd166", "#ff8fab", "#7c5cff"];

function createInitialForm() {
    return {
        park_name: "",
        city: "",
        storage_kwh: "",
        pv_kwp: 0,
        q1_storage_status: "",
        q2_investor_same: "",
        q3_dispatch_mode: "",
        q4_pv_surplus: "",
        q5_pv_export: "",
        q6_demand_billing: "",
        q7_beneficiary: [],
        q8_dispatch_right: "",
        q9_pilot_cooperation: "",
        contact_name: "",
        contact_phone: "",
        respondent_role: "",
    };
}

const formRef = ref(null);
const stepWrap = ref(null);
const celebrateRef = ref(null);
const form = reactive(createInitialForm());
const submitting = ref(false);
const succeeded = ref(false);
const step = ref(0);
const showCelebration = ref(false);
const celebration = ref({ title: "", subtitle: "" });
const celebrated = ref([]);
let celebrationTimer = null;

const currentSection = computed(() => SECTIONS[step.value] || SECTIONS[0]);

function isAnsweredField(field) {
    if (field === "q5_pv_export" && form.q4_pv_surplus === "no_pv") return true;
    const value = form[field];
    return Array.isArray(value) ? value.length > 0 : Boolean(value);
}

const answeredCount = computed(() => ANSWER_FIELDS.filter((field) => isAnsweredField(field)).length);

function groupDone(index) {
    const section = SECTIONS[index];
    if (!section) return false;
    return section.questions.every((question) => isAnsweredField(question.field));
}

const remainingInStep = computed(() => {
    const section = SECTIONS[step.value];
    if (!section) return 0;
    return section.questions.filter((question) => !isAnsweredField(question.field)).length;
});

const stepHint = computed(() => {
    if (step.value === 3 || answeredCount.value === 9) {
        return "9/9 完成！最后补一下园区信息就能提交。";
    }
    return `第 ${step.value + 1} 组 / 共 3 组，只勾选项、不用打字。`;
});

function isQuestionDisabled(question) {
    return question.field === "q5_pv_export" && form.q4_pv_surplus === "no_pv";
}

// 已登录 / 微信授权用户免填联系人；身份失效时可回退为手动填写
const forceContact = ref(false);
const showContact = computed(() => !props.hasIdentity || forceContact.value);

const rules = {
    park_name: [{ required: true, message: "请填写园区/企业名称", trigger: "blur" }],
    city: [{ required: true, message: "请填写所在城市", trigger: "blur" }],
    pv_kwp: [
        {
            validator: (rule, value, callback) => {
                if (form.q4_pv_surplus && form.q4_pv_surplus !== "no_pv" && Number(value) <= 0) {
                    callback(new Error("请填光伏容量，或第 04 题选“没有光伏”"));
                    return;
                }
                callback();
            },
            trigger: "blur",
        },
    ],
    contact_name: [{ required: true, message: "请填写填写人", trigger: "blur" }],
    contact_phone: [{ required: true, message: "请填写联系电话或微信", trigger: "blur" }],
    respondent_role: [{ required: true, message: "请选择填表方身份", trigger: "change" }],
};

function rulesFor(question) {
    if (isQuestionDisabled(question)) return [];
    if (question.multiple) {
        return [
            {
                type: "array",
                required: true,
                min: 1,
                message: "请至少选择一项",
                trigger: "change",
            },
        ];
    }
    return [{ required: true, message: "请选择一项", trigger: "change" }];
}

function dotStyle(index) {
    const size = 6 + (index % 4) * 2;
    return {
        width: `${size}px`,
        height: `${size}px`,
        background: DOT_COLORS[index % DOT_COLORS.length],
    };
}

function animateCelebration() {
    const root = celebrateRef.value;
    if (!root) return;
    const card = root.querySelector(".celebrate-card");
    const icon = root.querySelector(".celebrate-icon");
    const dots = root.querySelectorAll(".celebrate-dot");

    if (card) {
        gsap.fromTo(
            card,
            { opacity: 0, scale: 0.7, y: 24 },
            { opacity: 1, scale: 1, y: 0, duration: 0.5, ease: "back.out(1.8)" }
        );
    }
    if (icon) {
        gsap.fromTo(
            icon,
            { rotate: -18, scale: 0.6 },
            { rotate: 0, scale: 1, duration: 0.65, delay: 0.1, ease: "elastic.out(1, 0.5)" }
        );
    }
    if (dots.length) {
        gsap.fromTo(
            dots,
            { opacity: 1, x: 0, y: 0 },
            {
                opacity: 0,
                x: () => gsap.utils.random(-110, 110),
                y: () => gsap.utils.random(-140, -60),
                duration: 1.1,
                stagger: 0.015,
                ease: "power1.out",
            }
        );
    }
}

function goStep(next) {
    if (next < 0 || next > 3 || next === step.value) return;
    if (celebrationTimer) {
        clearTimeout(celebrationTimer);
        celebrationTimer = null;
    }
    showCelebration.value = false;

    const direction = next > step.value ? 1 : -1;
    const element = stepWrap.value;
    if (!element) {
        step.value = next;
        return;
    }

    gsap.killTweensOf(element);
    gsap.to(element, {
        opacity: 0,
        x: -26 * direction,
        duration: 0.16,
        ease: "power1.in",
        onComplete: () => {
            step.value = next;
            nextTick(() => {
                gsap.fromTo(
                    element,
                    { opacity: 0, x: 26 * direction },
                    { opacity: 1, x: 0, duration: 0.34, ease: "power2.out" }
                );
            });
        },
    });
}

watch(
    () => ANSWER_FIELDS.map((field) => form[field]),
    () => {
        if (showCelebration.value || step.value > 2) return;
        const index = step.value;
        if (!groupDone(index) || celebrated.value.includes(index)) return;

        celebrated.value.push(index);
        celebration.value = CELEBRATIONS[index];
        showCelebration.value = true;
        nextTick(() => animateCelebration());

        celebrationTimer = setTimeout(() => {
            celebrationTimer = null;
            showCelebration.value = false;
            goStep(index + 1);
        }, 1800);
    },
    { deep: true }
);

watch(
    () => form.q4_pv_surplus,
    (value) => {
        if (value === "no_pv") form.q5_pv_export = "";
    }
);

watch(
    () => form.pv_kwp,
    (value) => {
        // 填了光伏容量后，Q4 的“没有光伏”自动失效
        if (Number(value) > 0 && form.q4_pv_surplus === "no_pv") {
            form.q4_pv_surplus = "";
        }
    }
);

onBeforeUnmount(() => {
    if (celebrationTimer) clearTimeout(celebrationTimer);
});

function resetForm() {
    if (celebrationTimer) {
        clearTimeout(celebrationTimer);
        celebrationTimer = null;
    }
    Object.assign(form, createInitialForm());
    celebrated.value = [];
    showCelebration.value = false;
    step.value = 0;
    succeeded.value = false;
    if (formRef.value) formRef.value.clearValidate();
}

async function onSubmit() {
    if (!formRef.value) return;
    if (!form.q4_pv_surplus) {
        ElMessage.warning("请先回到第二组完成第 04 题");
        goStep(1);
        return;
    }
    try {
        await formRef.value.validate();
    } catch (error) {
        ElMessage.warning("请先完成必填项");
        return;
    }

    submitting.value = true;
    try {
        const noPv = form.q4_pv_surplus === "no_pv";
        const payload = {
            ...form,
            storage_kwh:
                form.storage_kwh === "" || form.storage_kwh === null ? null : Number(form.storage_kwh),
            pv_kwp: noPv ? 0 : Number(form.pv_kwp || 0),
            q4_pv_surplus: form.q4_pv_surplus,
            q5_pv_export: noPv ? null : form.q5_pv_export,
            q7_beneficiary: Array.isArray(form.q7_beneficiary) ? form.q7_beneficiary : [],
            ...identityParams(),
        };
        const res = await submitSurvey(payload);
        if (res.data && res.data.success) {
            succeeded.value = true;
            emit("submitted", res.data.data);
        } else {
            ElMessage.error((res.data && res.data.error) || "提交失败，请稍后重试");
        }
    } catch (error) {
        const data = error.response && error.response.data;
        if (data && Array.isArray(data.details) && data.details.length) {
            if (props.hasIdentity) forceContact.value = true;
            ElMessage.error(data.details[0]);
            return;
        }
        ElMessage.error(data && data.error ? data.error : "提交失败，请稍后重试");
    } finally {
        submitting.value = false;
    }
}
</script>

<style scoped>
.survey-form {
    width: 100%;
    overflow-x: hidden;
}

.form-body {
    display: flex;
    flex-direction: column;
    gap: 14px;
}

.form-intro {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 16px 20px;
    border-radius: 16px;
    background: linear-gradient(120deg, #f2f8ff 0%, #e8f3ff 100%);
    border: 1px solid rgba(47, 125, 225, 0.14);
}

.progress-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
}

.form-intro h3 {
    margin: 0 0 4px;
    font-size: 18px;
    font-weight: 700;
    color: #13294b;
}

.form-intro h3 b {
    color: #2f6fd0;
    font-size: 22px;
}

.form-intro p {
    margin: 0;
    font-size: 13px;
    color: #5a6b8c;
}

.progress-track {
    display: flex;
    gap: 14px;
}

.progress-group {
    flex: 1;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 5px;
}

.progress-seg {
    height: 6px;
    border-radius: 999px;
    background: #dbeafe;
    transition: background 0.25s ease;
}

.progress-seg.done {
    background: linear-gradient(90deg, #00c6ff, #2f6fd0);
}

.identity-chip {
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 12px;
    border-radius: 999px;
    background: #ffffff;
    border: 1px solid rgba(47, 125, 225, 0.2);
    color: #2f6fd0;
    font-size: 12px;
    font-weight: 600;
}

.step-wrap {
    width: 100%;
}

.form-card {
    padding: 20px 22px 8px;
    border-radius: 18px;
    background: #ffffff;
    border: 1px solid #e6eef8;
    box-shadow: 0 12px 28px -22px rgba(19, 41, 75, 0.35);
}

.card-head {
    display: flex;
    align-items: baseline;
    gap: 10px;
    margin-bottom: 14px;
}

.card-head h4 {
    margin: 0;
    font-size: 17px;
    font-weight: 700;
    color: #13294b;
}

.card-sub {
    font-size: 12px;
    color: #8a9bb0;
}

.step-chip {
    margin-left: auto;
    padding: 2px 10px;
    border-radius: 999px;
    background: #eef6ff;
    color: #2f6fd0;
    font-size: 12px;
    font-weight: 600;
}

.grid-2 {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0 18px;
}

.question {
    padding: 14px 0 6px;
    border-top: 1px dashed #e6eef8;
}

.q-title-row {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    margin-bottom: 10px;
}

.q-no {
    flex: none;
    margin-top: 3px;
    padding: 1px 7px;
    border-radius: 6px;
    background: #eef6ff;
    color: #2f6fd0;
    font-size: 13px;
    font-weight: 700;
}

.q-text {
    font-size: 18px;
    line-height: 1.55;
    color: #13294b;
    font-weight: 700;
}

.q-tag {
    flex: none;
    margin-top: 2px;
    padding: 1px 8px;
    border-radius: 999px;
    background: #fff4e8;
    border: 1px solid #ffd7ad;
    color: #d97706;
    font-size: 11px;
}

.q-form-item {
    margin-bottom: 6px;
}

.q-form-item :deep(.el-form-item__content) {
    display: block;
}

.q-skip {
    margin: 2px 0 8px 34px;
    color: #8a9bb0;
    font-size: 12.5px;
}

.form-tip {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    margin: 4px 0 12px;
    padding: 12px 14px;
    border-radius: 12px;
    background: #f7fbff;
    color: #5a6b8c;
    font-size: 12.5px;
    line-height: 1.7;
}

.form-tip i {
    color: #2f6fd0;
    margin-top: 2px;
}

.step-nav {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 2px 4px;
}

.step-hint {
    color: #8a9bb0;
    font-size: 12.5px;
}

.form-actions {
    display: flex;
    justify-content: center;
    gap: 12px;
    padding: 10px 0 30px;
}

.success-card {
    max-width: 560px;
    margin: 40px auto;
    padding: 40px 32px;
    border-radius: 20px;
    background: #ffffff;
    border: 1px solid #e6eef8;
    box-shadow: 0 20px 40px -30px rgba(19, 41, 75, 0.5);
    text-align: center;
}

.success-icon {
    width: 64px;
    height: 64px;
    margin: 0 auto 18px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    background: linear-gradient(135deg, #43e97b 0%, #38f9d7 100%);
    color: #ffffff;
    font-size: 32px;
}

.success-card h3 {
    margin: 0 0 10px;
    color: #13294b;
    font-size: 20px;
}

.success-card p {
    margin: 0 0 22px;
    color: #5a6b8c;
    font-size: 14px;
    line-height: 1.7;
}

.success-actions {
    display: flex;
    justify-content: center;
    gap: 12px;
}

.celebrate-mask {
    position: fixed;
    inset: 0;
    z-index: 3000;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(9, 25, 45, 0.42);
    backdrop-filter: blur(3px);
}

.celebrate-dot {
    position: absolute;
    left: 50%;
    top: 46%;
    border-radius: 50%;
    pointer-events: none;
}

.celebrate-card {
    position: relative;
    width: min(360px, 86vw);
    padding: 34px 30px 30px;
    border-radius: 24px;
    background: #ffffff;
    box-shadow: 0 30px 60px -30px rgba(9, 25, 45, 0.6);
    text-align: center;
}

.celebrate-icon {
    width: 72px;
    height: 72px;
    margin: 0 auto 16px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    background: linear-gradient(135deg, #43e97b 0%, #38f9d7 100%);
    color: #ffffff;
    font-size: 36px;
    box-shadow: 0 14px 28px -16px rgba(67, 233, 123, 0.9);
}

.celebrate-card h3 {
    margin: 0 0 8px;
    font-size: 24px;
    font-weight: 800;
    color: #13294b;
}

.celebrate-card p {
    margin: 0 0 16px;
    color: #5a6b8c;
    font-size: 13.5px;
    line-height: 1.6;
}

.celebrate-progress {
    display: inline-block;
    padding: 4px 14px;
    border-radius: 999px;
    background: #eef6ff;
    color: #2f6fd0;
    font-size: 12.5px;
    font-weight: 600;
}

@media (max-width: 768px) {
    .form-card {
        padding: 18px 16px 6px;
    }
    .grid-2 {
        grid-template-columns: minmax(0, 1fr);
    }
    .form-intro {
        align-items: flex-start;
    }
    .progress-head {
        flex-direction: column;
        align-items: flex-start;
        gap: 8px;
    }
}
</style>
