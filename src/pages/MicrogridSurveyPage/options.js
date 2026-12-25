/* 工商业微电网优化试用调查问卷：题目与选项（前端唯一来源） */

export const OPTIONS = {
    q1_storage_status: [
        { value: "running", label: "一直在用" },
        { value: "paused", label: "已经停了" },
        { value: "building", label: "在建或还没装" },
    ],
    q2_investor_same: [
        { value: "same", label: "是，同一家" },
        { value: "different", label: "不是，两家" },
        { value: "no_pv", label: "没有光伏" },
    ],
    q3_dispatch_mode: [
        { value: "fixed", label: "固定时间充放（带基础保护）" },
        { value: "fixed_manual", label: "固定为主，偶尔手动调" },
        { value: "auto_forecast", label: "按天气和电价自动排" },
    ],
    q4_pv_surplus: [
        { value: "often", label: "经常有（限发或低价上网）" },
        { value: "occasionally", label: "偶尔有（周末、节假日）" },
        { value: "none", label: "几乎没有" },
        { value: "no_pv", label: "没有光伏（跳过 05）" },
    ],
    q5_pv_export: [
        { value: "allowed_high", label: "能卖，有时比自用更划算" },
        { value: "allowed_low", label: "能卖，但价格一直比自用低" },
        { value: "not_allowed", label: "不能卖，只能自用" },
    ],
    q6_demand_billing: [
        { value: "demand_peak", label: "按最大需量，常有尖峰" },
        { value: "demand_flat", label: "按最大需量，负荷平稳" },
        { value: "capacity", label: "按变压器容量" },
    ],
    q7_beneficiary: [
        { value: "owner", label: "用电企业（业主）" },
        { value: "investor_storage", label: "储能投资方" },
        { value: "investor_pv", label: "光伏投资方" },
        { value: "shared", label: "双方按比例分" },
    ],
    q8_dispatch_right: [
        { value: "has_open", label: "能调度，也愿意开放接口" },
        { value: "has_no_open", label: "能调度，但拿不到接口" },
        { value: "none", label: "说不上话" },
    ],
    q9_pilot_cooperation: [
        { value: "can_arrange", label: "随时可以" },
        { value: "need_coordinate", label: "要协调业主或原厂家" },
        { value: "not_now", label: "暂时不方便" },
    ],
    respondent_role: [
        { value: "owner", label: "业主" },
        { value: "investor", label: "投资方" },
        { value: "ops", label: "运维/渠道" },
    ],
};

export const SECTIONS = [
    {
        title: "一、能不能做",
        subtitle: "约 20 秒",
        questions: [
            {
                no: "01",
                field: "q1_storage_status",
                text: "储能现在还在正常用吗？",
                options: OPTIONS.q1_storage_status,
            },
            {
                no: "02",
                field: "q2_investor_same",
                text: "光伏和储能，是同一个老板投的吗？",
                options: OPTIONS.q2_investor_same,
            },
            {
                no: "03",
                field: "q3_dispatch_mode",
                text: "储能每天怎么充放电？",
                options: OPTIONS.q3_dispatch_mode,
            },
        ],
    },
    {
        title: "二、能多赚多少",
        subtitle: "约 20 秒",
        questions: [
            {
                no: "04",
                field: "q4_pv_surplus",
                text: "中午光伏电用不完、电池又满了，这种情况多吗？",
                options: OPTIONS.q4_pv_surplus,
                pvOnly: true,
                tag: "没有光伏选最后一项",
            },
            {
                no: "05",
                field: "q5_pv_export",
                text: "余电能上网卖吗？卖电价比园区自己用更划算吗？",
                options: OPTIONS.q5_pv_export,
                pvOnly: true,
                tag: "没有光伏自动跳过",
            },
            {
                no: "06",
                field: "q6_demand_billing",
                text: "电费单里的基本电费怎么算？会被短时用电高峰抬高吗？",
                options: OPTIONS.q6_demand_billing,
            },
        ],
    },
    {
        title: "三、能不能落地",
        subtitle: "约 20 秒",
        questions: [
            {
                no: "07",
                field: "q7_beneficiary",
                text: "优化省下的钱，主要归谁？（可多选）",
                options: OPTIONS.q7_beneficiary,
                multiple: true,
            },
            {
                no: "08",
                field: "q8_dispatch_right",
                text: "储能你们说得上话吗？厂家愿意开放接口吗？",
                options: OPTIONS.q8_dispatch_right,
            },
            {
                no: "09",
                field: "q9_pilot_cooperation",
                text: "如果评估有得赚，后续配合试用方便吗？",
                options: OPTIONS.q9_pilot_cooperation,
            },
        ],
    },
];

export const ANSWER_FIELDS = [
    "q1_storage_status",
    "q2_investor_same",
    "q3_dispatch_mode",
    "q4_pv_surplus",
    "q5_pv_export",
    "q6_demand_billing",
    "q7_beneficiary",
    "q8_dispatch_right",
    "q9_pilot_cooperation",
];

/** 枚举值 → 中文文案（记录详情用） */
export function labelOf(field, value) {
    if (Array.isArray(value)) {
        const labels = value.map((item) => labelOf(field, item)).filter(Boolean);
        return labels.length ? labels.join("、") : "—";
    }
    if (value === null || value === undefined || value === "") return "—";
    const options = OPTIONS[field] || [];
    const hit = options.find((item) => item.value === value);
    return hit ? hit.label : String(value);
}
