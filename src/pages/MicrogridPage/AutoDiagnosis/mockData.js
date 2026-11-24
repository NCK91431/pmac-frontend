// 自动诊断页面 · 模拟数据
// 所有内容均为演示数据，不代表真实系统已实现或真实运营结果

export const steps = [
  { no: "01", title: "发现异常", target: "dg-queue" },
  { no: "02", title: "分析可能原因", target: "dg-cause" },
  { no: "03", title: "估算收益影响", target: "dg-impact" },
  { no: "04", title: "给出处置建议", target: "dg-action" },
  { no: "05", title: "跟踪恢复结果", target: "dg-recovery" },
];

export const factoryFilterOptions = ["全部工厂", "A厂", "B厂", "C厂"];

export const kpiMeta = [
  {
    key: "factories",
    label: "纳入持续巡检",
    unit: "家工厂",
    note: "12 家在巡，当前 3 家有异常",
    tone: "blue",
  },
  {
    key: "pending",
    label: "需人工复核",
    unit: "项",
    note: "按收益影响与紧急程度排序",
    tone: "warn",
  },
  {
    key: "impact",
    label: "待核查收益影响",
    unit: "元",
    note: "估算值，待计量与结算复核",
    tone: "orange",
  },
  {
    key: "recovered",
    label: "恢复收益（演示）",
    unit: "元",
    note: "恢复后时段单独核算",
    tone: "green",
  },
];

const recoveryEvidence = (list) => list;

export const cases = [
  {
    id: "c1",
    factory: "A厂",
    title: "储能未按计划放电",
    time: "10:00—10:30",
    impact: 320,
    recovered: 160,
    pending: true,
    summary: "指令回执缺失，需核查设备与策略",
    eventId: "ESS-A-01",
    date: "2026-10-30",
    window: "10:00—10:30",
    plan: "储能计划 V3",
    status: { label: "已恢复 · 待人工验收", tone: "green" },
    chart: {
      title: "放电功率与当时工况下的合理预期",
      unit: "kW",
      actualLabel: "实际放电",
      yTicks: [500, 1000],
      yMax: 1200,
      xLabels: ["10:00", "10:15", "10:30", "10:45"],
      expected: [
        1000, 1000, 1000, 1000, 1000, 1000, 1000, 1000, 1000, 1000, 1000,
        1000, 1000,
      ],
      actual: [
        200, 190, 210, 195, 205, 200, 190, 205, 200, 1000, 1000, 1000, 1000,
      ],
      recoveredFrom: 9,
      marker: { from: 0, to: 8, label: "少放电 400 kWh" },
      footnote:
        "基准按天气、生产负荷、电价、SOC 及设备可用状态校正，不只对比昨日收益",
    },
    calc: {
      total: 320,
      rows: [
        "(1,000−200) kW × 0.5 h = 400 kWh",
        "400 kWh × 0.80 元/kWh = 320 元",
      ],
      note: "0.80 为扣除充电成本及损耗后的边际收益",
      disclaimer: "估算值，待计量与结算复核",
    },
    causes: [
      { cause: "天气变化", finding: "光伏实测与预测一致" },
      { cause: "生产变化", finding: "负荷稳定，未录得异常" },
      { cause: "电价变化", finding: "当日价表无调整" },
      { cause: "设备 / 策略", finding: "SOC 充足，指令回执缺失" },
    ],
    causeNote: "原因未确认：优先查询调度日志、通信链路、PCS 告警",
    actions: [
      "核对调度指令、回执与 PCS 状态",
      "满足安全约束后，由运营人员审批补发",
      "恢复后连续监测，并复核收益",
    ],
    recovery: {
      headline: "恢复后15分钟：实际与合理预期偏差 < 5%，挽回收益约 ¥160",
      note: "恢复前损失估算 ¥320；挽回收益按恢复后时段单独核算",
      milestones: [
        { time: "10:05", label: "发现偏差" },
        { time: "10:12", label: "日志核查" },
        { time: "10:30", label: "人工确认并补发" },
        { time: "10:45", label: "连续15分钟稳定在 1,000 kW", done: true },
      ],
    },
    evidence: recoveryEvidence([
      "调度计划 V3 与指令回执记录",
      "PCS 运行状态与告警明细",
      "电表 15 分钟功率曲线",
      "SOC 与充放电记录",
      "当日电价表",
      "人工审批与操作记录",
    ]),
  },
  {
    id: "c2",
    factory: "B厂",
    title: "关口接近需量目标",
    time: "14:00—14:35",
    impact: 1083,
    recovered: 0,
    pending: true,
    summary: "生产增载叠加储能检修，需量短时超目标",
    eventId: "DEM-B-01",
    date: "2026-10-30",
    window: "14:00—14:35",
    plan: "需量控制策略 V2",
    status: { label: "处理中", tone: "blue" },
    chart: {
      title: "15分钟需量与需量目标",
      unit: "kW",
      actualLabel: "实际需量",
      expectedLabel: "需量目标",
      yTicks: [4700, 5000],
      yMax: 5200,
      xLabels: ["14:00", "14:15", "14:30", "14:45"],
      expected: [
        5000, 5000, 5000, 5000, 5000, 5000, 5000, 5000, 5000, 5000, 5000,
        5000, 5000,
      ],
      actual: [
        4380, 4510, 4680, 4890, 5030, 5010, 4940, 4860, 4790, 4740, 4730,
        4720, 4720,
      ],
      recoveredFrom: 9,
      marker: { from: 3, to: 5, label: "超出目标 30 kW" },
      footnote:
        "需量按 15 分钟滑窗计量；当月最高需量将影响月度容量费，需结合结算周期复核",
    },
    calc: {
      total: 1083,
      rows: [
        "(5,030−5,000) kW × 36.1 元/kW = 1,083 元",
        "超目标 30 kW，按需量电费 36.1 折算",
      ],
      note: "36.1 元/kW 为广东两部制需量电价，实际以结算单为准",
      disclaimer: "估算值，待计量与结算复核",
    },
    causes: [
      { cause: "天气变化", finding: "云量高于预报，光伏少发" },
      { cause: "生产变化", finding: "新增产线接入，负荷上移" },
      { cause: "电价变化", finding: "尖峰时段价格上调" },
      { cause: "设备 / 策略", finding: "储能检修未参与削峰" },
    ],
    causeNote: "原因待确认：核对检修计划与负荷接入记录",
    actions: [
      "核对需量目标与负荷接入计划",
      "调整储能削峰阈值，与检修窗口错开",
      "次日复核需量曲线与容量费",
    ],
    recovery: {
      headline: "调整后8分钟：需量回落至 4,720 kW，低于目标 280 kW",
      note: "恢复前风险估算 ¥1,083；按月度需量结算复核",
      milestones: [
        { time: "14:02", label: "发现偏差" },
        { time: "14:08", label: "负荷核对" },
        { time: "14:20", label: "调整削峰阈值" },
        { time: "14:35", label: "需量回落至 4,720 kW", done: true },
      ],
    },
    evidence: recoveryEvidence([
      "需量控制策略 V2 配置",
      "关口表 15 分钟需量曲线",
      "检修工单与储能可用状态",
      "产线接入与负荷记录",
      "容量费结算口径说明",
    ]),
  },
  {
    id: "c3",
    factory: "C厂",
    title: "收益低于合理预期",
    time: "全时段",
    impact: 960,
    recovered: 0,
    pending: true,
    summary: "天气、生产、电价变化已纳入合理预期",
    eventId: "REV-C-01",
    date: "2026-10-30",
    window: "00:00—24:00",
    plan: "收益基准 V4",
    status: { label: "待核实", tone: "amber" },
    chart: {
      title: "当日收益与合理预期",
      unit: "元",
      actualLabel: "实际收益",
      yTicks: [2000, 4000],
      yMax: 5200,
      xLabels: ["00:00", "08:00", "16:00", "24:00"],
      expected: [
        200, 500, 900, 1400, 1900, 2400, 2900, 3300, 3700, 4100, 4500, 4800,
        5000,
      ],
      actual: [
        150, 380, 700, 1100, 1500, 1900, 2300, 2650, 2950, 3250, 3550, 3800,
        4040,
      ],
      recoveredFrom: -1,
      marker: { from: 0, to: 12, label: "当日偏差 ¥960" },
      footnote:
        "合理预期已纳入天气、生产、电价与设备状态；偏差需结合现货结算明细复核",
    },
    calc: {
      total: 960,
      rows: [
        "合理预期 5,000 元 − 当日收益 4,040 元 = 960 元",
        "偏差主要来自白天光伏出力受限，待组串告警复核",
      ],
      note: "合理预期按同工况基准校正，不含政策性补贴",
      disclaimer: "估算值，待计量与结算复核",
    },
    causes: [
      { cause: "天气变化", finding: "辐照低于历史同日均值" },
      { cause: "生产变化", finding: "班次调整，用电下移" },
      { cause: "电价变化", finding: "现货价格低于预期" },
      { cause: "设备 / 策略", finding: "光伏组串告警，出力受限" },
    ],
    causeNote: "原因待确认：核对组串告警与现货结算明细",
    actions: [
      "核对组串告警与逆变器效率",
      "用实测辐照重算合理预期",
      "按现货结算明细复核偏差",
    ],
    recovery: {
      headline: "待核实：偏差原因尚未确认，暂不核算挽回收益",
      note: "偏差估算 ¥960；确认原因后按同口径重新核算",
      milestones: [
        { time: "16:30", label: "发现偏差" },
        { time: "17:00", label: "组串告警核查" },
        { time: "17:20", label: "辐照数据复核" },
        { time: "待定", label: "原因确认与整改", done: false },
      ],
    },
    evidence: recoveryEvidence([
      "收益基准 V4 与合理预期计算过程",
      "组串告警与逆变器效率曲线",
      "实测辐照与气象数据",
      "现货电价与结算明细",
      "生产班次与负荷记录",
    ]),
  },
];

export const footerNote =
  "本页为拟交付能力演示：全部数据与处置过程均为演示，不代表系统已实现或真实运营结果。";

export const factoryCount = 12;

// 全部工厂「待核查收益影响」= 队列中各异常影响之和（320 + 1,083 + 960）
export const impactTotal = 2363;
