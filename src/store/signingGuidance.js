import { defineStore } from "pinia";
import {
    normalizeBidRatios,
    validateBidRatios,
} from "@/utils/bidRatioRules";
import {
    getOverview,
    getTimeSegment,
    getSigningParams,
    getMonthlyPriceRange,
    getPeakValleyMonthly,
    getCostCurveDaily,
    getCostMonthlyAdjust,
} from "@/pages/SigningGuidancePage/api";
import {
    calcMonth,
    calcYear,
    calcClientYear,
    aggregateClientYears,
    calcCost,
    calcMargin,
    buildMonthlyMargin,
    resolveBcurve,
    yearSpotAvgFromMonthly,
    annualSettleFromMonthly,
    findCapFreePrice,
} from "@/utils/signingGuidanceEngine";
import {
    buildCustomCandidates,
    fitToBase,
    normalizeTo24,
    searchHalfCurve,
} from "@/utils/curveOptimizer";

function currentCompanyId() {
    try {
        const user = JSON.parse(localStorage.getItem("userInfo") || "null");
        const id = Number(user?.company_id);
        return Number.isInteger(id) && id > 0 ? id : null;
    } catch {
        return null;
    }
}

function storageKey() {
    const id = currentCompanyId();
    return id ? `signing_guidance_v1:${id}` : "signing_guidance_v1";
}

let seq = 0;

export const GROUP_COLORS = ["#2563eb", "#7c3aed", "#0891b2", "#ea580c", "#db2777", "#0ea5e9"];

export function groupColor(index) {
    return GROUP_COLORS[index % GROUP_COLORS.length];
}

// 新配置组的初始值来自全局签约参数（数据源），不在页面写死业务数值。
export function createDefaultGroupConfig(params = null) {
    const std = params?.std || {};
    const bid = params?.bid || {};
    const cost = params?.cost || {};
    const qtyScale = params?.qtyScale || {};
    const fixPrice = Number(bid.fixPrice);
    const defaultFix = Number.isFinite(fixPrice) ? fixPrice : 0;
    return {
        std: {
            type: std.type || "month",
            // 80/20 为政策写死口径：来源是 signing params，页面只读展示。
            monRatio: std.monRatio ?? 0,
            spotRatio: std.spotRatio ?? 0,
        },
        bid: {
            ...normalizeBidRatios({
                fixRatio: bid.fixRatio ?? 50,
                bidMonRatio: bid.bidMonRatio ?? 30,
                spotRatio: bid.spotRatio ?? 20,
            }),
            fixPrice: defaultFix,
            fixMode: bid.fixMode || "monthly",
            fixPrices: new Array(12).fill(defaultFix),
            fixCurveRefs: new Array(12).fill("cur"),
            coalOn: Boolean(bid.coalOn),
            ceciSign: bid.ceciSign ?? 1000,
            ceciSettle: bid.ceciSettle ?? 950,
            coalUnit: bid.coalUnit ?? 20,
            curveMode: bid.curveMode || "std",
            // 曲线来源：base = 基准曲线（可手动调整），best = 每家各自最优曲线（只读）
            curveSource: bid.curveSource === "best" ? "best" : "base",
            // 曲线力度：best = 最优曲线；half = 次优（50%）曲线
            curveIntensity: bid.curveIntensity === "half" ? "half" : "best",
            customCurve: new Array(24).fill(1),
            // 首次计算出的基准曲线快照，用于「恢复初始基准曲线」
            baseCurve0: null,
            // 封顶上限：按配置组独立开关；开启后可选政策口径或手动逐月价
            capEnabled: true,
            capMode: "policy",
            // 手动逐月上限价（元/MWh，含批发分摊传导单价）；policy 模式不使用
            capPrices: null,
        },
        cost: {
            covAnnual: cost.covAnnual ?? 60,
            covMonth: cost.covMonth ?? 30,
            bilShare: Math.min(40, Math.max(0, Number(cost.bilShare ?? 40))),
            priceBil: cost.priceBil ?? 0,
            priceCent: cost.priceCent ?? 0,
            bilCurve: ["residual", "custom"].includes(cost.bilCurve) ? cost.bilCurve : "tiao",
            // 灵活价格电量比例（政策：年度双边/集中各 25% 执行灵活价格）
            flexRatio: cost.flexRatio ?? 25,
        },
        adjust: {
            qtyScale: qtyScale.default ?? 100,
            spread: bid.spread ?? 0,
            wholesale: 0,
        },
        plan: "follow",
        // 每家各最优：客户级曲线覆盖 { [customerId]: { curveMode, fixCurveRefs, customCurve } }
        customerCurves: {},
        // 客户级签约套餐覆盖 { [customerId]: 'std' | 'bid' | 'follow' }；无键 = 继承组默认
        customerPlans: {},
        // 客户级标平口径覆盖 { [customerId]: 'year' | 'month' }；无键 = 继承组默认
        customerStdTypes: {},
        // 逐月签约底价：固定价方式 = breakeven 时按客户存储 12 个月求解结果
        customerFixPrices: {},
    };
}

// 逐月签约底价：客户级价格缺失的月份回退组内逐月固定价
function mergeFixPrices(customerPrices, groupPrices) {
    const base = Array.isArray(groupPrices) ? groupPrices : [];
    return new Array(12).fill(0).map((_, i) => {
        const value = Number(customerPrices?.[i]);
        return Number.isFinite(value) && value > 0 ? value : Number(base[i]) || 0;
    });
}

// 逐月签约底价容差：毛利（元）、返还单价（元/MWh）
const BREAKEVEN_GROSS_TOL = 1;
const BREAKEVEN_REFUND_TOL = 0.005;

function loadPersisted() {
    try {
        const raw = localStorage.getItem(storageKey());
        if (!raw) return null;
        const data = JSON.parse(raw);
        return Array.isArray(data.groups) ? data.groups : null;
    } catch {
        return null;
    }
}

function hydrateGroup(group) {
    const defaults = createDefaultGroupConfig();
    const saved = group.config || {};
    const config = { ...defaults, ...saved };
    Object.keys(defaults).forEach((key) => {
        const base = defaults[key];
        if (base && typeof base === "object" && !Array.isArray(base)) {
            config[key] = { ...base, ...(saved[key] || {}) };
        }
    });
    // 历史配置可能超出新规区间，载入时统一拉回
    config.bid = normalizeBidRatios(config.bid || {});
    // 峰谷口径已改为逐客户读取客户档案，配置组不再保存峰谷设置
    delete config.pv;
    // 客户级标平口径只允许年度/月度，非法值回退为跟随配置组
    config.customerStdTypes = Object.fromEntries(
        Object.entries(config.customerStdTypes || {}).filter(
            ([, value]) => value === "year" || value === "month"
        )
    );
    return { ...group, config };
}

function renumberGroups(groups) {
    groups.forEach((group, index) => {
        group.name = `配置组 ${index + 1}`;
    });
}

// 单月模式默认月份：优先选最近一个真实且完整的月份，避免默认落到外推月
function pickDefaultMonth(daily, year) {
    const list = Array.isArray(daily) ? daily : [];
    const complete = list.filter((item) => {
        const expected = new Date(Number(year), Number(item.month), 0).getDate();
        return !item.extrapolated && Number(item.days) >= expected && Array.isArray(item.avg24);
    });
    const pool = complete.length ? complete : list.filter((item) => Array.isArray(item.avg24));
    const months = pool.map((item) => Number(item.month)).filter(Number.isInteger);
    return months.length ? Math.max(...months) : 1;
}

export const useSigningGuidanceStore = defineStore("signingGuidance", {
    state: () => ({
        // 年份与月份均由配置/数据决定，加载后回填
        year: null,
        period: { mode: "year", month: null },
        loading: false,
        loaded: false,
        loadError: "",
        customers: [],
        market: { daily: [] },
        marketMonthly: [],
        // 年分月权重及月度典型曲线来源状态：{ year, type, valid, reason, is_default, total, days, expected_days }
        monthWeightSource: null,
        // 市场用户自定义贴近曲线取用状态：{ year, valid, reason }
        bilateralCurveSource: null,
        // 年份配置状态：{ usage_year, price_year, target_year, cross_year_align, valid, reason }
        yearConfig: null,
        // 售电成本侧月度分摊及返还电价：12 个月，元/MWh
        costMonthlyAdjust: new Array(12).fill(0),
        // 年度基准分时比例曲线：优先取参数配置页配置，缺失时按日前分时数据兜底
        baseCurve: null,
        baseCurveYear: null,
        baseCurveUpdatedAt: "",
        // 年度批发用户电能量结算均价：目标年 12 个月 settle 按各月电量权重加权的结果
        annualSettle: {
            year: null,
            value: null,
            months: 0,
            weightSum: 0,
            extrapolatedMonths: 0,
            missingMonths: 0,
        },
        signingParams: null,
        timeSegment: { sharp: [], peak: [], flat: [], valley: [] },
        pvSummary: { customers: [], year_spot_avg: null },
        groups: (() => {
            const groups = (loadPersisted() || []).map(hydrateGroup);
            renumberGroups(groups);
            return groups;
        })(),
        selection: [],
        curveDailyCache: {},
        curveDailyErrors: {},
        // 测算池：用户勾选后点击「开始测算」，只计算池内配置组
        calcPool: [],
        // 结果区「是否考虑峰谷因素」开关：关闭时忽略客户档案的是否峰谷，按无峰谷测算
        includePv: true,
        calcData: {
            results: [],
            blocked: [],
            totals: {
                q: 0,
                fee: 0,
                stdFee: 0,
                bidFee: 0,
                refund: 0,
                pvNet: 0,
                bidPreQ: 0,
                bidCappedQ: 0,
                cost: 0,
                costQ: 0,
                income: 0,
                avgPrice: 0,
                unitCost: 0,
                bidPre: 0,
                bidCapped: 0,
                winner: "tie",
                diff: 0,
                margin: null,
            },
        },
        lastCalcAt: null,
        calculating: false,
        // 每家各最优的展示结果，按配置组保存（不持久化，仅用于页面展示）
        lastCurveOpt: {},
        lastBreakEven: null,
        companyId: currentCompanyId(),
        _persistBound: false,
    }),
    getters: {
        monthWeightSourceError(state) {
            const source = state.monthWeightSource;
            if (!source || source.valid !== false) return "";
            return (
                source.reason ||
                "年分月权重来源不可用，请到参数配置页的市场比例曲线数据导入中重新选择"
            );
        },
        // 签约指导目标年份：仅用于报告/规则文案，不参与取数
        targetYear(state) {
            const configured = Number(state.signingParams?.data?.targetYear);
            if (Number.isInteger(configured)) return configured;
            const usageYear = Number(state.year);
            return Number.isInteger(usageYear) ? usageYear + 1 : null;
        },
        customerGroupMap(state) {
            const map = {};
            state.groups.forEach((g) => g.members.forEach((id) => (map[id] = g.id)));
            return map;
        },
        groupIndexMap(state) {
            const map = {};
            state.groups.forEach((g, i) => (map[g.id] = i));
            return map;
        },
        // 测算所需的全局参数：全部来自 signing params 与 time-segment 配置
        settings(state) {
            const params = state.signingParams;
            if (!params) return null;
            const segment = state.timeSegment || {};
            const annualSettleRaw = state.annualSettle?.value;
            const annualSettle =
                annualSettleRaw === null || annualSettleRaw === undefined || annualSettleRaw === ""
                    ? null
                    : Number.isFinite(Number(annualSettleRaw))
                      ? Number(annualSettleRaw)
                      : null;
            return {
                // 标准平价 80/20 来自全局配置；年度结算均价由月度接口加权计算
                std: {
                    monRatio: Number(params.std?.monRatio),
                    spotRatio: Number(params.std?.spotRatio),
                    annualSettle,
                },
                bid: {
                    fixMin: Number(params.bid?.fixMin),
                    fixMax: Number(params.bid?.fixMax),
                    capRatio: Number(params.bid?.capRatio),
                },
                // 年度交易固定价部分上下限（成本测算用）
                cost: {
                    annualFixMin: Number(params.cost?.annualFixMin),
                    annualFixMax: Number(params.cost?.annualFixMax),
                },
                pv: {
                    regions: params.pv?.regions || {},
                    peakHours: segment.peak?.length ? segment.peak : params.pv?.peakHours || [],
                    valleyHours: segment.valley?.length ? segment.valley : params.pv?.valleyHours || [],
                },
                yearSpotAvg: this.yearSpotAvg,
                baseYear: state.year,
            };
        },
        // 用电外推月份：参数配置页可配，默认 11、12 月；空数组表示不外推
        usageExtrapolateMonths(state) {
            const raw = state.signingParams?.data?.usageExtrapolateMonths;
            if (!Array.isArray(raw)) return [11, 12];
            if (!raw.length) return [];
            const months = [
                ...new Set(
                    raw
                        .map(Number)
                        .filter(
                            (month) =>
                                Number.isInteger(month) && month >= 1 && month <= 12
                        )
                ),
            ].sort((a, b) => a - b);
            return months.length ? months : [11, 12];
        },
        // 全年日均价：文档口径 = 12 个月月均价的简单平均（不是逐日天数加权）
        yearSpotAvg(state) {
            const fromMonthly = yearSpotAvgFromMonthly(state.market.daily || []);
            if (fromMonthly > 0) return fromMonthly;
            const fallback = Number(state.pvSummary?.year_spot_avg);
            return Number.isFinite(fallback) && fallback > 0 ? fallback : 0;
        },
        // 后端逐日成本系数（BIL/CENT 两套曲线齐全时才可用）
        costCoefficientMap(state) {
            if (!state.pvSummary?.cost_daily) return null;
            const map = new Map();
            (state.pvSummary?.customers || []).forEach((customer) => {
                const cost = customer.cost;
                if (cost && Array.isArray(cost.months) && cost.months.length) {
                    map.set(Number(customer.id), cost);
                }
            });
            return map.size ? map : null;
        },
        // 自定义贴近曲线口径的逐日成本系数（年度双边改用取用曲线）
        customCostCoefficientMap(state) {
            if (!state.pvSummary?.cost_daily) return null;
            const map = new Map();
            (state.pvSummary?.customers || []).forEach((customer) => {
                const cost = customer.cost;
                if (cost && Array.isArray(cost.custom_months) && cost.custom_months.length) {
                    map.set(Number(customer.id), { ...cost, months: cost.custom_months });
                }
            });
            return map.size ? map : null;
        },
        pvSummaryMap(state) {
            const map = {};
            (state.pvSummary?.customers || []).forEach((customer) => {
                const months = {};
                (customer.months || []).forEach((item) => {
                    months[item.month] = item;
                });
                map[customer.id] = months;
            });
            return map;
        },
        stats(state) {
            const mapped = state.groups.reduce((s, g) => s + g.members.length, 0);
            const lockedCustomers = state.groups
                .filter((g) => g.status === "locked")
                .reduce((s, g) => s + g.members.length, 0);
            return {
                total: state.customers.length,
                mapped,
                unmapped: state.customers.length - mapped,
                draft: state.groups.filter((g) => g.status === "draft").length,
                locked: state.groups.filter((g) => g.status === "locked").length,
                lockedCustomers,
                draftCustomers: mapped - lockedCustomers,
            };
        },
    },
    actions: {
        syncCompany() {
            const id = currentCompanyId();
            if (this.companyId === id) return;
            this.$reset();
            this.companyId = id;
            const groups = (loadPersisted() || []).map(hydrateGroup);
            renumberGroups(groups);
            this.groups = groups;
        },
        initPersistence() {
            this.syncCompany();
            if (this._persistBound) return;
            this._persistBound = true;
            this.$subscribe(
                () => {
                    localStorage.setItem(
                        storageKey(),
                        JSON.stringify({ year: this.year, groups: this.groups })
                    );
                },
                { detached: true, deep: true }
            );
        },
        // 参数配置页改动基础参数（如月电量权重、取数年份）后调用，下次进入页面重新取数
        invalidateBase() {
            this.loaded = false;
        },
        // 仅重新计算年度结算均价：用于数据补传后或切到年度口径时刷新缓存，避免沿用旧结果
        async refreshAnnualSettle() {
            try {
                const params = this.signingParams;
                const priceYear = Number(params?.data?.priceYear) || Number(params?.data?.baseYear) || Number(this.year);
                if (!Number.isInteger(priceYear)) return;
                const settleYear = Number(params?.data?.stdSettleYear) || priceYear;
                const res = await getMonthlyPriceRange(
                    `${settleYear}-01`,
                    `${settleYear}-12`,
                    settleYear
                );
                const months = res?.data?.data?.months || [];
                this.annualSettle = {
                    year: settleYear,
                    ...annualSettleFromMonthly(months),
                };
            } catch {
                // 请求失败时保留上一次有效结果，避免把已有年度均价清空
            }
        },
        async loadBase(force = false) {
            this.syncCompany();
            if (this.loaded && !force) return;
            this.loading = true;
            this.loadError = "";
            try {
                // 先读全局配置：测算基准年、时段、区域比价、固定价范围等
                const [segmentRes, paramsRes] = await Promise.all([
                    getTimeSegment(),
                    getSigningParams(),
                ]);
                const segment = segmentRes.data?.data?.value || {};
                this.timeSegment = {
                    sharp: [...(segment.sharp || [])],
                    peak: [...(segment.peak || [])],
                    flat: [...(segment.flat || [])],
                    valley: [...(segment.valley || [])],
                };
                this.signingParams = paramsRes.data?.data?.value || null;
                const configuredYear = Number(this.signingParams?.data?.baseYear);
                if (!Number.isInteger(configuredYear)) {
                    throw new Error("签约参数缺少测算基准年");
                }
                // 用电年 / 电价年 / 结算年独立配置，缺省均跟随测算基准年
                const usageYear = Number(this.signingParams?.data?.usageYear) || configuredYear;
                const priceYear = Number(this.signingParams?.data?.priceYear) || configuredYear;
                const settleYear = Number(this.signingParams?.data?.stdSettleYear) || priceYear;
                this.year = usageYear;
                const settlePromise =
                    settleYear === priceYear
                        ? null
                        : getMonthlyPriceRange(`${settleYear}-01`, `${settleYear}-12`, settleYear);
                // 分摊电价缺失不应阻断整个页面，失败按 0 处理
                const adjustPromise = getCostMonthlyAdjust().catch(() => null);

                const [overviewRes, monthlyRes, pvRes, settleRes, adjustRes] = await Promise.all([
                    getOverview(usageYear),
                    getMonthlyPriceRange(`${priceYear}-01`, `${priceYear}-12`, priceYear),
                    getPeakValleyMonthly(usageYear),
                    settlePromise,
                    adjustPromise,
                ]);
                const adjustMonths = adjustRes?.data?.data?.value?.months;
                this.costMonthlyAdjust =
                    Array.isArray(adjustMonths) && adjustMonths.length === 12
                        ? adjustMonths.map((value) => Number(value) || 0)
                        : new Array(12).fill(0);
                const data = overviewRes.data?.data || {};
                this.customers = data.customers || [];
                this.market = data.market || { daily: [] };
                this.marketMonthly = monthlyRes.data?.data?.months || [];
                this.monthWeightSource =
                    monthlyRes.data?.data?.month_weight_source || null;
                const baseCurve = monthlyRes.data?.data?.base_curve;
                this.baseCurve =
                    Array.isArray(baseCurve) && baseCurve.length === 24
                        ? baseCurve.map((value) => Number(value))
                        : null;
                this.baseCurveYear = monthlyRes.data?.data?.base_curve_year || null;
                this.baseCurveUpdatedAt = monthlyRes.data?.data?.base_curve_updated_at || "";
                this.pvSummary = pvRes.data?.data || { customers: [], year_spot_avg: null };
                this.bilateralCurveSource =
                    pvRes.data?.data?.bilateral_curve_source || null;
                // 年份配置校验结果：跨年对齐方式不允许时后端返回 valid=false，前端阻断测算
                this.yearConfig =
                    pvRes.data?.data?.year_config || data.years || null;
                // 缺失月的外推由后端月度接口按电价年份完成，这里只做电量加权
                const settleMonths =
                    settleYear === priceYear
                        ? this.marketMonthly
                        : settleRes?.data?.data?.months || [];
                this.annualSettle = {
                    year: settleYear,
                    ...annualSettleFromMonthly(settleMonths),
                };
                if (Number.isInteger(Number(data.year))) this.year = Number(data.year);
                this.period.month = pickDefaultMonth(this.market.daily, this.year);
                this.loaded = true;
            } catch (err) {
                this.loadError = err.response?.data?.error || err.message || "基础数据加载失败";
            } finally {
                this.loading = false;
            }
        },
        // 逐日成本曲线：按 year-month 缓存，失败返回 null（页面提示无逐日数据）
        async loadCurveDaily(month) {
            const m = Number(month);
            const year = Number(this.year);
            if (!Number.isInteger(m) || m < 1 || m > 12 || !Number.isInteger(year)) return null;
            const key = `${year}-${m}`;
            if (Object.prototype.hasOwnProperty.call(this.curveDailyCache, key)) {
                return this.curveDailyCache[key];
            }
            try {
                const res = await getCostCurveDaily(year, m);
                const data = res.data?.data || null;
                this.curveDailyCache[key] = data;
                this.curveDailyErrors[key] = "";
                return data;
            } catch (err) {
                // 失败不写缓存，切换月份后可重试；同时记录原因供页面区分「无数据」与「接口未就绪」
                this.curveDailyErrors[key] =
                    err.response?.status === 404
                        ? "接口未就绪（404），请重启后端服务"
                        : err.response?.data?.error || err.message || "请求失败";
                return null;
            }
        },
        createGroup(memberIds) {
            const taken = new Set(Object.keys(this.customerGroupMap).map(Number));
            const members = memberIds.filter((id) => !taken.has(id));
            if (!members.length) return null;
            seq += 1;
            const group = {
                id: `g${Date.now()}_${seq}`,
                name: `配置组 ${this.groups.length + 1}`,
                members,
                status: "draft",
                config: createDefaultGroupConfig(this.signingParams),
            };
            this.groups.push(group);
            renumberGroups(this.groups);
            this.selection = [];
            return group.id;
        },
        assignMember(groupId, customerId) {
            const group = this.groups.find((g) => g.id === groupId);
            if (!group || group.status !== "draft") return false;
            if (this.customerGroupMap[customerId]) return false;
            group.members.push(customerId);
            this.selection = this.selection.filter((id) => id !== customerId);
            return true;
        },
        releaseMember(groupId, customerId) {
            const group = this.groups.find((g) => g.id === groupId);
            if (!group || group.status !== "draft") return false;
            group.members = group.members.filter((id) => id !== customerId);
            return true;
        },
        lockGroup(groupId) {
            const group = this.groups.find((g) => g.id === groupId);
            if (!group || !group.members.length) return { ok: false, message: "配置组暂无成员" };
            const ratioError = validateBidRatios(group.config?.bid);
            if (ratioError) return { ok: false, message: ratioError };
            const capIssue = this.capConfigIssue(group.config);
            if (capIssue) return { ok: false, message: capIssue };
            group.status = "locked";
            return { ok: true };
        },
        // 测算池变化后统一刷新：池空清空结果，非空确保参数就绪后重算
        async refreshPool() {
            if (!this.calcPool.length) {
                this.calcData = this.aggregateResults([]);
                this.lastCalcAt = null;
                return { ok: true, results: [], blocked: [] };
            }
            if (!this.settings) {
                await this.loadBase(true);
            }
            if (!this.settings) {
                return {
                    ok: false,
                    message: this.loadError || "签约参数尚未加载完成，请稍后重试",
                };
            }
            try {
                const { results, blocked } = this.calculatePool();
                return { ok: true, results, blocked };
            } catch (error) {
                return {
                    ok: false,
                    message: error?.message || "测算失败，请查看控制台日志",
                };
            }
        },
        async unlockGroup(groupId) {
            const group = this.groups.find((g) => g.id === groupId);
            if (!group) return { ok: false, message: "配置组不存在" };
            group.status = "draft";
            const inPool = this.calcPool.includes(groupId);
            if (!inPool) return { ok: true, removedFromPool: false };
            this.calcPool = this.calcPool.filter((id) => id !== groupId);
            return { ...(await this.refreshPool()), removedFromPool: true };
        },
        async deleteGroup(groupId) {
            const inPool = this.calcPool.includes(groupId);
            this.groups = this.groups.filter((g) => g.id !== groupId);
            renumberGroups(this.groups);
            this.calcPool = this.calcPool.filter((id) => id !== groupId);
            if (!inPool) return { ok: true, removedFromPool: false };
            return { ...(await this.refreshPool()), removedFromPool: true };
        },
        async toggleCalcPool(groupId) {
            const group = this.groups.find((g) => g.id === groupId);
            if (!group) return { ok: false, message: "配置组不存在" };
            const inPool = this.calcPool.includes(groupId);
            if (!inPool && group.status !== "locked") {
                return { ok: false, message: "请先锁定配置后再加入测算池" };
            }
            if (inPool) {
                this.calcPool = this.calcPool.filter((id) => id !== groupId);
            } else {
                this.calcPool.push(groupId);
            }
            return { ...(await this.refreshPool()), added: !inPool };
        },
        toggleSelect(customerId) {
            if (this.customerGroupMap[customerId]) return;
            const idx = this.selection.indexOf(customerId);
            if (idx >= 0) this.selection.splice(idx, 1);
            else this.selection.push(customerId);
        },
        isComplete(customer) {
            const skip = new Set(this.usageExtrapolateMonths);
            return (customer.months || []).every(
                (m) => skip.has(Number(m.month)) || m.complete
            );
        },
        missingDays(customer) {
            const skip = new Set(this.usageExtrapolateMonths);
            return (customer.months || []).reduce(
                (s, m) =>
                    skip.has(Number(m.month))
                        ? s
                        : s + Math.max(0, (m.expected_days || 0) - (m.days || 0)),
                0
            );
        },
        // 外推月份数据统一由后端接口返回（含外推），前端不再自行补齐
        resolveCustomerMonths(customer) {
            return (customer.months || []).map((m) => ({
                ...m,
                extrapolated: Boolean(m.extrapolated),
            }));
        },
        // 市场月度参数：日前价来自 overview（真实+外推），
        // 月基准价/结算均价/月权重/典型曲线来自月度电价接口（真实+外推）
        resolveMarket() {
            const daily = this.market.daily || [];
            const monthlyMap = new Map(
                (this.marketMonthly || []).map((item) => [Number(item.month), item])
            );
            const map = new Map();
            for (let m = 1; m <= 12; m += 1) {
                const d = daily.find((x) => Number(x.month) === m);
                const p = monthlyMap.get(m);
                map.set(m, {
                    month: m,
                    month_base_price: p?.curve ?? d?.month_price ?? null,
                    settle_price: p?.settle ?? d?.settle ?? null,
                    month_weight: p?.month_weight ?? null,
                    typical_curve: p?.typical_curve ?? null,
                    avg24: d?.avg24 || null,
                    avg_price: d?.avg_price ?? null,
                    days: d?.days ?? 0,
                    extrapolated:
                        Boolean(d?.extrapolated) ||
                        Boolean(p?.ext) ||
                        p?.source === "extrapolated" ||
                        p?.source === "mixed",
                });
            }
            return map;
        },
        // 完整性阻断校验（电量只校验 1~10 月；峰谷逐日数据缺失时阻断）
        buildBlocked(members, marketMap, months, group) {
            const blocked = [];
            if (this.monthWeightSource?.valid === false) {
                blocked.push({
                    type: "param",
                    month: null,
                    reason:
                        this.monthWeightSource.reason ||
                        "年分月权重来源不可用，请到参数配置页重新选择",
                });
            }
            if (this.yearConfig?.valid === false) {
                blocked.push({
                    type: "param",
                    month: null,
                    reason:
                        this.yearConfig.reason ||
                        "年份配置不可用，请到参数配置页检查用电年份与电价年份",
                });
            }
            if ((group?.config?.cost?.bilCurve || "tiao") === "custom") {
                if (!this.bilateralCurveSource?.valid) {
                    blocked.push({
                        type: "param",
                        month: null,
                        reason:
                            this.bilateralCurveSource?.reason ||
                            "尚未取用市场用户自定义贴近曲线，请到参数配置页上传后点击「取用」",
                    });
                }
            }
            if (!this.settings) {
                blocked.push({ type: "param", month: null, reason: "签约参数未加载" });
            }
            // 年度标准平价按当月结算均价逐月计算；仅当月度数据缺失时才回退年度加权均价
            const annualSettle = this.settings?.std?.annualSettle;
            const annualMissing =
                annualSettle === null ||
                annualSettle === undefined ||
                !Number.isFinite(Number(annualSettle));
            const hasAnnualStd = members.some(
                (customer) => this.stdConfigFor(group?.config, customer.id).type === "year"
            );
            const settleMissing = months.some((month) => {
                const settle = marketMap.get(month)?.settle_price;
                return settle === null || settle === undefined || !Number.isFinite(Number(settle));
            });
            if (annualMissing && hasAnnualStd && settleMissing) {
                blocked.push({
                    type: "param",
                    month: null,
                    reason: "当月批发市场结算均价缺失，且年度结算均价无法回退（请检查取数年份的月度结算均价与月电量权重）",
                });
            }
            const capIssue = this.capConfigIssue(group?.config);
            if (capIssue) blocked.push({ type: "param", month: null, reason: capIssue });
            const pvOnFor = (customer) => this.pvConfigFor(customer).on;
            // 非外推月份必须真实完整；外推月份由后端补全
            const skipMonths = new Set(this.usageExtrapolateMonths);
            members.forEach((customer) => {
                const pvOn = pvOnFor(customer);
                if (pvOn && !this.settings?.pv?.regions?.[customer.pv_region]) {
                    blocked.push({
                        type: "param",
                        month: null,
                        reason: `峰谷地区 / 计量点缺失或无效（${customer.name}）`,
                    });
                }
                const resolved = this.resolveCustomerMonths(customer);
                const pvMonths = this.pvSummaryMap[customer.id] || {};
                months.forEach((month) => {
                    if (!skipMonths.has(Number(month))) {
                        const cm = (customer.months || [])[month - 1];
                        if (!cm || !cm.complete) {
                            const missing = cm ? Math.max(0, (cm.expected_days || 0) - (cm.days || 0)) : 0;
                            blocked.push({
                                type: "customer",
                                customerName: customer.name,
                                month,
                                reason: cm && cm.days ? `缺 ${missing} 天 24 点电量` : "无用电数据",
                            });
                        }
                    }
                    const mk = marketMap.get(month);
                    if (!mk?.avg24) {
                        blocked.push({ type: "market", month, reason: "日前电价缺失" });
                    }
                    if (!mk?.month_base_price || !mk?.settle_price) {
                        blocked.push({ type: "param", month, reason: "月度参数（基准价/结算均价）缺失" });
                    }
                    // 逐日峰谷缺失且该月不是外推月时阻断；外推月走近似口径
                    if (pvOn && !pvMonths[month] && !resolved[month - 1]?.extrapolated) {
                        blocked.push({
                            type: "param",
                            month,
                            reason: `峰谷逐日数据缺失（${customer.name}）`,
                        });
                    }
                });
            });
            // 去重（市场与参数问题按月只报一次）
            const seen = new Set();
            return blocked.filter((b) => {
                const key = b.type === "customer" ? `${b.type}-${b.customerName}-${b.month}` : `${b.type}-${b.month}`;
                if (seen.has(key)) return false;
                seen.add(key);
                return true;
            });
        },
        // 客户级标平口径：优先客户覆盖，否则跟随配置组
        stdConfigFor(config, customerId) {
            const override = config?.customerStdTypes?.[customerId];
            const type =
                override === "year" || override === "month"
                    ? override
                    : config?.std?.type || "month";
            return { ...(config?.std || {}), type };
        },
        // 客户级最优曲线覆盖：只有覆盖的曲线模式与配置组当前选择一致时才生效，
        // 避免切换「标准曲线 / 自定义曲线」后误用另一模式遗留的覆盖。
        // 力度为 half 时返回次优曲线；旧数据缺次优曲线时回退最优曲线，不阻断测算。
        bestCurveOverride(config, customerId) {
            if (config?.bid?.curveSource !== "best") return null;
            const override = config?.customerCurves?.[customerId];
            if (!override) return null;
            const mode = config?.bid?.curveMode === "custom" ? "custom" : "std";
            if (override.curveMode !== mode) return null;
            const bestCurve = Array.isArray(override.customCurveBest)
                ? override.customCurveBest
                : override.customCurve;
            const halfCurve = Array.isArray(override.customCurveHalf)
                ? override.customCurveHalf
                : bestCurve;
            const intensity =
                config?.bid?.curveIntensity === "half" ? "half" : "best";
            const active =
                mode === "custom" && intensity === "half" ? halfCurve : bestCurve;
            return active ? { ...override, customCurve: active } : override;
        },
        // 客户级峰谷口径：结果区开关关闭时统一按无峰谷处理；否则读取客户档案的「是否峰谷 + 地区/计量点」
        pvConfigFor(customer) {
            const on = this.includePv && Number(customer?.is_peak_valley) === 1;
            return {
                on,
                type: on ? "peakvalley" : "flat",
                region: customer?.pv_region || null,
            };
        },
        // 电量系数：客户级覆盖优先，其次配置组调整值（初始值来自全局默认）
        qtyScaleFor(customer, group) {
            const overrides = this.signingParams?.qtyScale?.customerOverrides || {};
            const code = customer?.code;
            if (code && overrides[code] !== undefined && overrides[code] !== null && overrides[code] !== "") {
                const percent = Number(overrides[code]);
                if (Number.isFinite(percent)) return percent;
            }
            const groupValue = Number(group?.config?.adjust?.qtyScale);
            if (Number.isFinite(groupValue)) return groupValue;
            return Number(this.signingParams?.qtyScale?.default) || 100;
        },
        // 单客户年度收入测算：复用「每家各最优」与实际签约套餐预览
        evalCustomerYear(group, customer, marketMap, bidPatch = null, options = {}) {
            const config = group.config || {};
            const plan = config.customerPlans?.[customer.id] || config.plan || "follow";
            const baseOverride = options.ignoreCustomerCurve
                ? null
                : this.bestCurveOverride(config, customer.id);
            const bePrices =
                config.bid?.fixMode === "breakeven"
                    ? config.customerFixPrices?.[customer.id]
                    : null;
            const bidCfg = { ...config.bid, ...(baseOverride || {}) };
            if (bePrices) {
                bidCfg.fixMode = "monthly";
                bidCfg.fixPrices = mergeFixPrices(bePrices, config.bid.fixPrices);
            }
            const cfg = {
                ...config,
                plan,
                std: this.stdConfigFor(config, customer.id),
                pv: this.pvConfigFor(customer),
                bid: { ...bidCfg, ...(bidPatch || {}) },
            };
            const settings = this.settings;
            const months = this.resolveCustomerMonths(customer);
            const pvMonths = this.pvSummaryMap[customer.id] || {};
            const qtyScale = this.qtyScaleFor(customer, group);
            const scale = qtyScale / 100;
            const rows = [];
            const info = [];
            months.forEach((cm) => {
                if (!cm || !cm.q_mwh) return;
                const mk = marketMap.get(cm.month) || {};
                const q24 = (cm.hours || []).map((v) => v * scale);
                const ctx = {
                    month: cm.month,
                    q24,
                    spot24: (mk.avg24 || new Array(24).fill(0)).slice(),
                    monthBasePrice: mk.month_base_price ?? null,
                    marketSettle: mk.settle_price ?? null,
                    marketMap,
                    pvSummary: pvMonths[cm.month] || null,
                    pvApprox: !pvMonths[cm.month] && Boolean(cm.extrapolated),
                    qtyScale,
                    extrapolated: cm.extrapolated || mk.extrapolated,
                };
                const row = calcMonth(cfg, ctx, settings);
                if (row) {
                    rows.push(row);
                    info.push({ q24, mk, effFix: row.effFix });
                }
            });
            const year = calcClientYear(rows, cfg, settings);
            return { cfg, year, rows, info };
        },
        // 草稿组的每客户实际套餐预览（锁定组直接使用测算结果，不再重复计算）
        previewGroupPlans(groupId) {
            const group = this.groups.find((g) => g.id === groupId);
            if (!group || group.status === "locked" || !this.settings) return {};
            if (group.config.bid?.curveMode === "custom") {
                this.ensureBaseCurve(group.id);
                if (!Array.isArray(group.config.bid?.baseCurve0)) return {};
            }
            const marketMap = this.resolveMarket();
            const map = {};
            group.members.forEach((id) => {
                const customer = this.customers.find((c) => c.id === id);
                if (!customer) return;
                const { year } = this.evalCustomerYear(group, customer, marketMap);
                map[id] = year.q > 0 ? { plan: year.plan, label: year.planLabel } : null;
            });
            return map;
        },
        // 基准曲线唯一来源：参数配置页按年配置并存入 market_base_curve
        baseCurveForOptimize() {
            if (Array.isArray(this.baseCurve) && this.baseCurve.length === 24) {
                return normalizeTo24(this.baseCurve);
            }
            return null;
        },
        baseCurveStamp() {
            if (Array.isArray(this.baseCurve) && this.baseCurve.length === 24) {
                return `db:${this.baseCurveYear || ""}:${this.baseCurveUpdatedAt || ""}`;
            }
            return "";
        },
        ensureBaseCurve(groupId) {
            const group = this.groups.find((g) => g.id === groupId);
            if (!group) return false;
            const bidCfg = group.config.bid;
            const stamp = this.baseCurveStamp();
            const ready =
                Array.isArray(bidCfg.baseCurve0) &&
                bidCfg.baseCurve0.length === 24 &&
                bidCfg.baseCurveVersion === 3 &&
                bidCfg.baseCurveStamp === stamp;
            if (ready) {
                // 快照有效但曲线仍是默认 1.0 时，直接用数据库基准覆盖，避免绕过配置
                const activeCurve = bidCfg.customCurve;
                const flatDefault =
                    !Array.isArray(activeCurve) ||
                    activeCurve.every((v) => Math.abs(Number(v) - 1) < 1e-9);
                if (flatDefault) bidCfg.customCurve = [...bidCfg.baseCurve0];
                return true;
            }
            const base = this.baseCurveForOptimize();
            if (!base) return false;
            const oldBase = Array.isArray(bidCfg.baseCurve0) ? bidCfg.baseCurve0 : null;
            const isDefault =
                !Array.isArray(bidCfg.customCurve) ||
                bidCfg.customCurve.every((v) => Math.abs(Number(v) - 1) < 1e-9);
            const untouched =
                isDefault ||
                (oldBase &&
                    bidCfg.customCurve.length === 24 &&
                    bidCfg.customCurve.every(
                        (v, h) => Math.abs(Number(v) - Number(oldBase[h])) < 0.005
                    ));
            bidCfg.baseCurve0 = base;
            bidCfg.baseCurveVersion = 3;
            bidCfg.baseCurveStamp = stamp;
            bidCfg.baseCurveYear = Number(this.baseCurveYear) || Number(this.year);
            if (untouched) bidCfg.customCurve = [...base];
            else {
                // 已手改过的曲线拉回新基准约束（和 = 24、基准 ±0.1）
                const fitted = fitToBase(normalizeTo24(bidCfg.customCurve), base, 0.1001);
                if (fitted) bidCfg.customCurve = fitted;
            }
            return true;
        },
        // 清空手动调整，恢复最初计算好的基准曲线
        resetBaseCurve(groupId) {
            const group = this.groups.find((g) => g.id === groupId);
            const base = group?.config?.bid?.baseCurve0;
            if (!Array.isArray(base) || base.length !== 24) return false;
            group.config.bid.customCurve = [...base];
            return true;
        },
        // 手动调整单个时点：只校验该点在基准 ±0.1 内，不再自动改动其他时点
        setCurvePoint(groupId, index, value) {
            const group = this.groups.find((g) => g.id === groupId);
            const bidCfg = group?.config?.bid;
            const base = bidCfg?.baseCurve0;
            if (!Array.isArray(base) || base.length !== 24) return false;
            const round = (v) => Math.round(v * 100) / 100;
            const lower = round(base[index] - 0.1);
            const upper = round(base[index] + 0.1);
            const next = Math.min(upper, Math.max(lower, Number(value) || 0));
            bidCfg.customCurve = bidCfg.customCurve.map((v, i) =>
                i === index ? round(next) : v
            );
            return true;
        },
        // 自定义曲线必须满足 24 点之和 = 24，未配平不允许参与测算
        isCustomBalanced(config) {
            if (config?.bid?.curveMode !== "custom") return true;
            const curve = config.bid.customCurve;
            if (!Array.isArray(curve) || curve.length !== 24) return false;
            const total = curve.reduce((s, v) => s + (Number(v) || 0), 0);
            return Math.abs(total - 24) <= 0.005;
        },
        // 手动逐月封顶上限必须 12 个月齐全且为正数；返回缺失月份提示，合法时返回 null
        capConfigIssue(config) {
            const bid = config?.bid || {};
            if (bid.capEnabled === false || bid.capMode !== "manual") return null;
            const prices = Array.isArray(bid.capPrices) ? bid.capPrices : [];
            const missing = [];
            for (let i = 0; i < 12; i += 1) {
                const value = prices[i];
                const num = value === null || value === undefined || value === "" ? NaN : Number(value);
                if (!Number.isFinite(num) || num <= 0) missing.push(i + 1);
            }
            return missing.length
                ? `手动封顶上限缺少 ${missing.join("、")} 月（须为正数），请补齐后再测算`
                : null;
        },
        // 组内「按政策」口径的逐月上限（客户当月电量加权），用于界面展示与手动模式预填
        policyCapsForGroup(groupId) {
            const group = this.groups.find((g) => g.id === groupId);
            const empty = () => new Array(12).fill(null);
            if (!group || !this.settings || !group.members.length) return empty();
            const marketMap = this.resolveMarket();
            const capSum = new Array(12).fill(0);
            const qtySum = new Array(12).fill(0);
            group.members.forEach((id) => {
                const customer = this.customers.find((c) => c.id === id);
                if (!customer) return;
                const { rows } = this.evalCustomerYear(
                    group,
                    customer,
                    marketMap,
                    { capEnabled: true, capMode: "policy" },
                    { ignoreCustomerCurve: true }
                );
                rows.forEach((row) => {
                    const month = Number(row.month);
                    const cap = Number(row.cap);
                    const q = Number(row.q);
                    if (month < 1 || month > 12) return;
                    if (!Number.isFinite(cap) || !Number.isFinite(q) || q <= 0) return;
                    capSum[month - 1] += cap * q;
                    qtySum[month - 1] += q;
                });
            });
            return capSum.map((sum, i) =>
                qtySum[i] ? Math.round((sum / qtySum[i]) * 100) / 100 : null
            );
        },
        // 每家各最优曲线：逐客户优化，按竞价口径比较收益，只把「确实变优」的结果写入客户级覆盖
        optimizeCurves(groupId, mode, options = {}) {
            const group = this.groups.find((g) => g.id === groupId);
            const persist = options.persist !== false;
            if (!group || !this.settings || (group.status === "locked" && persist)) return null;
            const members = group.members
                .map((id) => this.customers.find((c) => c.id === id))
                .filter(Boolean);
            if (!members.length) {
                return { mode, results: [], totalBefore: 0, totalAfter: 0, empty: true };
            }

            const marketMap = this.resolveMarket();
            const bid = group.config.bid;
            const capIssue = this.capConfigIssue(group.config);
            if (capIssue) {
                delete this.lastCurveOpt[groupId];
                return { mode, results: [], error: capIssue };
            }
            const customerCurves = { ...(group.config.customerCurves || {}) };
            const planOf = (customer) =>
                group.config.customerPlans?.[customer.id] || group.config.plan || "follow";

            const baseCurve = mode === "custom" ? this.baseCurveForOptimize() : null;
            if (mode === "custom" && !baseCurve) {
                delete this.lastCurveOpt[groupId];
                return { mode, results: [], error: "参数配置页未配置该年度的基准曲线，无法优化自定义曲线" };
            }
            if (!this.isCustomBalanced(group.config)) {
                delete this.lastCurveOpt[groupId];
                return {
                    mode,
                    results: [],
                    error: "基准曲线 24 点之和 ≠ 24，请先在「基准曲线」中手动配平",
                };
            }

            const results = [];
            let skippedStd = 0;
            let skippedData = 0;
            let skippedNoHours = 0;
            let improvedCount = 0;
            const missingDataNames = [];
            const missingHoursNames = [];
            const skippedStdNames = [];

            members.forEach((customer) => {
                const baseline = this.evalCustomerYear(
                    group,
                    customer,
                    marketMap,
                    mode === "custom" ? { curveMode: "custom", customCurve: baseCurve } : null,
                    { ignoreCustomerCurve: true }
                );
                // 曲线只影响竞价套餐，优化收益统一按竞价口径比较
                const before = baseline.year.bidFee;
                const stdFee = baseline.year.stdFee;
                const hasData = baseline.info.length > 0;
                if (!hasData) {
                    skippedData += 1;
                    missingDataNames.push(customer.name);
                    return;
                }
                // 固定签标准平价：曲线只进入竞价分时价，优化无意义，跳过且不写快照
                if (planOf(customer) === "std") {
                    skippedStd += 1;
                    skippedStdNames.push(customer.name);
                    results.push({
                        customerId: customer.id,
                        customerName: customer.name,
                        mode,
                        hasData: true,
                        before,
                        after: before,
                        optimized: false,
                        improved: false,
                        skippedReason: "std",
                        stdFee,
                        ...(mode === "std"
                            ? { links: [...(bid.fixCurveRefs || new Array(12).fill("cur"))] }
                            : {
                                  customCurve: [...this.baseCurveForOptimize()],
                                  customCurveHalf: [...this.baseCurveForOptimize()],
                                  beforeCurve: [...this.baseCurveForOptimize()],
                                  halfFee: before,
                                  halfRatio: 0,
                              }),
                    });
                    return;
                }
                const hasHours = baseline.info.some(
                    ({ q24 }) =>
                        Array.isArray(q24) &&
                        q24.length === 24 &&
                        q24.some((v) => Number(v) > 0)
                );
                if (!hasHours) {
                    skippedNoHours += 1;
                    missingHoursNames.push(customer.name);
                    return;
                }

                if (mode === "std") {
                    const prev =
                        group.config.bid?.curveSource === "best"
                            ? customerCurves[customer.id]
                            : null;
                    const start =
                        Array.isArray(prev?.fixCurveRefs) && prev.fixCurveRefs.length === 12
                            ? [...prev.fixCurveRefs]
                            : [...(bid.fixCurveRefs || new Array(12).fill("cur"))];
                    const commonLinks = [...(bid.fixCurveRefs || new Array(12).fill("cur"))];
                    const startFee = this.evalCustomerYear(group, customer, marketMap, {
                        curveMode: "std",
                        fixCurveRefs: start,
                    }).year.bidFee;
                    let best = startFee > before ? startFee : before;
                    let bestLinks = startFee > before ? [...start] : commonLinks;
                    let links = [...start];
                    // 逐月贪心 + 2 轮（年度封顶存在跨月耦合）
                    for (let round = 0; round < 2; round += 1) {
                        for (let m = 0; m < 12; m += 1) {
                            const trial = [...links];
                            trial[m] = trial[m] === "prev" ? "cur" : "prev";
                            const fee = this.evalCustomerYear(group, customer, marketMap, {
                                curveMode: "std",
                                fixCurveRefs: trial,
                            }).year.bidFee;
                            if (fee > best + 0.5) {
                                best = fee;
                                bestLinks = trial;
                                links = trial;
                            }
                        }
                    }
                    const improved = best > before + 0.5;
                    if (improved) {
                        customerCurves[customer.id] = {
                            ...(customerCurves[customer.id] || {}),
                            curveMode: "std",
                            fixCurveRefs: bestLinks,
                        };
                        improvedCount += 1;
                    }
                    results.push({
                        customerId: customer.id,
                        customerName: customer.name,
                        mode: "std",
                        links: bestLinks,
                        hasData: true,
                        before,
                        after: best,
                        optimized: true,
                        improved,
                        stdFee,
                        beatsStd: best >= stdFee - 0.005,
                    });
                } else {
                    const prev =
                        group.config.bid?.curveSource === "best"
                            ? customerCurves[customer.id]
                            : null;
                    const rawCurve =
                        Array.isArray(prev?.customCurve) && prev.customCurve.length === 24
                            ? [...prev.customCurve]
                            : [...(bid.customCurve || baseCurve)];
                    // 起点先按合同约束规整（和=24、基准±0.1、2 位小数），避免把不合规曲线写回
                    const startCurve =
                        fitToBase(normalizeTo24(rawCurve), baseCurve, 0.1001) || rawCurve;
                    const weights = new Array(24).fill(0);
                    baseline.info.forEach(({ q24, mk, effFix }) => {
                        const unit =
                            (Number(bid.fixRatio) || 0) * (Number(effFix) || 0) +
                            (Number(bid.bidMonRatio) || 0) *
                                (Number(mk.month_base_price) || 0);
                        if (!(unit > 0)) return;
                        for (let h = 0; h < 24; h += 1) {
                            weights[h] += unit * (Number(q24[h]) || 0);
                        }
                    });
                    const candidates = buildCustomCandidates(baseCurve, startCurve, weights);
                    let best = before;
                    let bestCurve = baseCurve;
                    candidates.forEach((curve) => {
                        const fee = this.evalCustomerYear(group, customer, marketMap, {
                            curveMode: "custom",
                            customCurve: curve,
                        }).year.bidFee;
                        if (fee > best + 0.5) {
                            best = fee;
                            bestCurve = curve;
                        }
                    });
                    const improved = best > before + 0.5;
                    // 次优曲线：收入目标为「基准 + 50% × 最优增量」，在基准与最优之间插值搜索
                    const half = improved
                        ? searchHalfCurve(
                              baseCurve,
                              bestCurve,
                              before,
                              (curve) =>
                                  this.evalCustomerYear(group, customer, marketMap, {
                                      curveMode: "custom",
                                      customCurve: curve,
                                  }).year.bidFee
                          )
                        : null;
                    const halfCurve = half ? half.curve : [...baseCurve];
                    const halfFee = half ? half.fee : before;
                    const halfRatio = half ? half.ratio : 0;
                    if (improved) {
                        customerCurves[customer.id] = {
                            ...(prev || {}),
                            curveMode: "custom",
                            // 兼容字段 customCurve 存最优；同时保留两条曲线
                            customCurve: bestCurve,
                            customCurveBest: bestCurve,
                            customCurveHalf: halfCurve,
                            beforeFee: before,
                            bestFee: best,
                            halfFee,
                            halfRatio,
                        };
                        improvedCount += 1;
                    }
                    results.push({
                        customerId: customer.id,
                        customerName: customer.name,
                        mode: "custom",
                        customCurve: bestCurve,
                        customCurveHalf: halfCurve,
                        beforeCurve: [...baseCurve],
                        hasData: true,
                        before,
                        after: best,
                        halfFee,
                        halfRatio,
                        optimized: true,
                        improved,
                        stdFee,
                        beatsStd: best >= stdFee - 0.005,
                    });
                }
            });

            // 未变优的客户不写快照，组级默认曲线也不改动；锁定组只做只读展示
            if (improvedCount && persist) group.config.customerCurves = customerCurves;
            const totalBefore = results.reduce(
                (s, r) => s + (r.optimized ? Number(r.before) || 0 : 0),
                0
            );
            const totalAfter = results.reduce(
                (s, r) => s + (r.optimized ? Number(r.after) || 0 : 0),
                0
            );
            const totalHalf = results.reduce(
                (s, r) => s + (r.optimized ? Number(r.halfFee) || 0 : 0),
                0
            );
            const data = {
                groupId,
                mode,
                results,
                totalBefore,
                totalAfter,
                totalHalf,
                improved: improvedCount,
                // 固定标平、无用电数据、无 24 点分时的客户不参与优化，页面需要明确提示
                skippedStd,
                skippedData,
                skippedNoHours,
                missingData: missingDataNames,
                missingHours: missingHoursNames,
                missingStd: skippedStdNames,
                skipped: skippedData,
                at: Date.now(),
            };
            if (!results.length) {
                const parts = [];
                if (missingHoursNames.length) {
                    parts.push(`缺少${missingHoursNames.join("、")}的24点分时电量`);
                }
                if (missingDataNames.length) {
                    parts.push(`${missingDataNames.join("、")}无用电数据`);
                }
                data.error = `${parts.join("；")}，无法优化`;
            }
            this.lastCurveOpt = { ...this.lastCurveOpt, [groupId]: data };
            return data;
        },
        // 逐月签约底价：曲线固定，逐客户逐月二分求解固定价，使当月毛利趋近 0
        solveBreakEven(groupId) {
            const group = this.groups.find((g) => g.id === groupId);
            if (!group || !this.settings || group.status === "locked") return null;
            if (!this.isCustomBalanced(group.config)) {
                return {
                    error: "基准曲线 24 点之和 ≠ 24，请先手动配平后再求解",
                };
            }
            const members = group.members
                .map((id) => this.customers.find((c) => c.id === id))
                .filter(Boolean);
            if (!members.length) return { groupId, results: [], empty: true };

            const settings = this.settings;
            const fixMin = Number(settings.bid?.fixMin);
            const fixMax = Number(settings.bid?.fixMax);
            if (!Number.isFinite(fixMin) || !Number.isFinite(fixMax) || fixMax <= fixMin) {
                return { groupId, error: "固定价上下限未配置，无法求解" };
            }

            const capIssue = this.capConfigIssue(group.config);
            if (capIssue) return { groupId, error: capIssue };
            // 仅政策口径的封顶依赖竞价上限比例；手动上限与关闭封顶不需要
            const capRatio = Number(settings.bid?.capRatio);
            const capPolicyOn =
                group.config.bid?.capEnabled !== false &&
                group.config.bid?.capMode !== "manual";
            if (capPolicyOn && (!Number.isFinite(capRatio) || capRatio <= 0)) {
                return { groupId, error: "竞价上限比例未配置，无法求解" };
            }

            const marketMap = this.resolveMarket();
            // 年度标准平价按当月结算均价逐月计算；仅当月度数据缺失时才需要年度加权均价回退
            const annualSettle = settings.std?.annualSettle;
            const annualMissing =
                annualSettle === null ||
                annualSettle === undefined ||
                !Number.isFinite(Number(annualSettle));
            const annualCustomers = members.filter(
                (customer) =>
                    this.stdConfigFor(group.config, customer.id).type === "year"
            );
            if (annualMissing && annualCustomers.length) {
                const settleMissing = annualCustomers.some((customer) =>
                    this.resolveCustomerMonths(customer).some((cm) => {
                        const settle = marketMap.get(cm.month)?.settle_price;
                        return (
                            settle === null ||
                            settle === undefined ||
                            !Number.isFinite(Number(settle))
                        );
                    })
                );
                if (settleMissing) {
                    const names = annualCustomers.map((customer) => customer.name).filter(Boolean);
                    return {
                        groupId,
                        error: `当月批发市场结算均价缺失，且年度结算均价无法回退，无法按年度标平求解${
                            names.length ? `：${names.join("、")}` : ""
                        }`,
                    };
                }
            }

            const marketArr = Array.from(marketMap.values());
            const costCustomers = members.map((customer) => ({
                id: customer.id,
                code: customer.code,
                name: customer.name,
                scale: this.qtyScaleFor(customer, group),
                months: this.resolveCustomerMonths(customer),
            }));
            const costResult = calcCost(group.config, costCustomers, marketArr, {
                coefficients:
                    (group.config?.cost?.bilCurve || "tiao") === "custom"
                        ? this.customCostCoefficientMap
                        : this.costCoefficientMap,
                settings,
                monthlyAdjust: this.costMonthlyAdjust,
            });
            const costMap = {};
            const costRowMap = {};
            costResult.rows.forEach((row) => {
                if (!costMap[row.customerId]) costMap[row.customerId] = {};
                costMap[row.customerId][row.month] = Number(row.cost) || 0;
                costRowMap[`${row.customerId}-${row.month}`] = row;
            });

            const capEnabled = group.config.bid?.capEnabled !== false;
            const results = [];
            const customerFixPrices = {};
            members.forEach((customer) => {
                const plan =
                    group.config.customerPlans?.[customer.id] || group.config.plan || "follow";
                const months = this.resolveCustomerMonths(customer);
                const pvMonths = this.pvSummaryMap[customer.id] || {};
                const qtyScale = this.qtyScaleFor(customer, group);
                const scale = qtyScale / 100;
                const prices = new Array(12).fill(null);
                const monthRows = [];

                const monthMap = new Map(months.map((item) => [Number(item.month), item]));
                for (let month = 1; month <= 12; month += 1) {
                    const cm = monthMap.get(month);
                    if (!cm || !cm.q_mwh) {
                        monthRows.push({
                            month,
                            price: null,
                            income: 0,
                            cost: 0,
                            gross: 0,
                            cap: null,
                            refundPer: 0,
                            iterations: [],
                            note: "no-data",
                            curveFactor: null,
                        });
                        continue;
                    }
                    const mk = marketMap.get(cm.month) || {};
                    const q24 = (cm.hours || []).map((v) => v * scale);
                    const ctx = {
                        month: cm.month,
                        q24,
                        spot24: (mk.avg24 || new Array(24).fill(0)).slice(),
                        monthBasePrice: mk.month_base_price ?? null,
                        marketSettle: mk.settle_price ?? null,
                        marketMap,
                        pvSummary: pvMonths[cm.month] || null,
                        pvApprox: !pvMonths[cm.month] && Boolean(cm.extrapolated),
                        qtyScale,
                        extrapolated: cm.extrapolated || mk.extrapolated,
                    };
                    const monthCost = costMap[customer.id]?.[cm.month] || 0;
                    // 该客户该月实际生效的曲线（客户级覆盖仅在「每家各自最优」时生效）
                    const mergedBid = {
                        ...group.config.bid,
                        ...((group.config.bid?.curveSource === "best" &&
                            group.config.customerCurves?.[customer.id]) ||
                            {}),
                    };
                    const qSum = q24.reduce((acc, value) => acc + (Number(value) || 0), 0);
                    const bcurve = resolveBcurve(mergedBid, cm.month, marketMap).curve;
                    // 曲线影响度 = 负荷加权后的曲线系数；= 1 表示曲线对该客户收入没有影响
                    const curveFactor = qSum
                        ? q24.reduce(
                              (acc, value, h) => acc + (Number(value) || 0) * (bcurve[h] || 0),
                              0
                          ) / qSum
                        : 1;
                    // 煤电联动（元/MWh）：与引擎 calcBid 同口径
                    const coalAdj = mergedBid.coalOn
                        ? Math.trunc(
                              (Number(mergedBid.ceciSettle) - Number(mergedBid.ceciSign)) / 100
                          ) * (Number(mergedBid.coalUnit) || 0)
                        : 0;
                    // 当月日前均价：24 点简单平均，用于计算过程展示
                    const spotAvg = (mk.avg24 || []).length
                        ? mk.avg24.reduce((acc, value) => acc + (Number(value) || 0), 0) /
                          mk.avg24.length
                        : 0;
                    // 固定价只影响竞价分时价；其余参数（曲线、占比、峰谷）保持不变
                    const marginAt = (price) => {
                        const row = calcMonth(
                            {
                                ...group.config,
                                plan,
                                std: this.stdConfigFor(group.config, customer.id),
                                pv: this.pvConfigFor(customer),
                                bid: {
                                    ...mergedBid,
                                    fixMode: "monthly",
                                    fixPrices: new Array(12).fill(price),
                                },
                            },
                            ctx,
                            settings
                        );
                        const fee = Number(row?.fee) || 0;
                        return {
                            fee,
                            gross: fee - monthCost,
                            cap: row?.cap ?? null,
                            refundPer: Number(row?.refundPer) || 0,
                            row,
                        };
                    };

                    const atMin = marginAt(fixMin);
                    const atMax = marginAt(fixMax);
                    const iterations = [];
                    let price = null;
                    let note = "";
                    if (plan === "std") {
                        note = "std";
                    } else if (Math.abs(atMax.gross - atMin.gross) <= BREAKEVEN_GROSS_TOL) {
                        // 固定价不改变收入（自动择优落在标准平价，或竞价已封顶）
                        note = "flat";
                    } else if (atMin.gross > 0) {
                        price = fixMin;
                        note = "min-profit";
                        iterations.push({ price: fixMin, ...atMin });
                    } else if (atMax.gross < 0) {
                        price = fixMax;
                        note = "max-loss";
                        iterations.push({ price: fixMax, ...atMax });
                    } else {
                        let lo = fixMin;
                        let hi = fixMax;
                        let guard = 0;
                        while (hi - lo > 0.01 && guard < 60) {
                            const mid = (lo + hi) / 2;
                            const current = marginAt(mid);
                            iterations.push({
                                price: mid,
                                fee: current.fee,
                                gross: current.gross,
                                cap: current.cap,
                                refundPer: current.refundPer,
                                lo,
                                hi,
                                bracket: hi - lo,
                                side:
                                    Math.abs(current.gross) <= BREAKEVEN_GROSS_TOL
                                        ? "hit"
                                        : current.gross > 0
                                          ? "profit"
                                          : "loss",
                            });
                            if (Math.abs(current.gross) <= BREAKEVEN_GROSS_TOL) {
                                lo = mid;
                                hi = mid;
                                break;
                            }
                            if (current.gross > 0) hi = mid;
                            else lo = mid;
                            guard += 1;
                        }
                        price = Math.round(((lo + hi) / 2) * 100) / 100;
                        note = "solved";
                    }

                    // flat 且毛利≈0：取区间内最低价，便于后续统一做返还回退
                    if (
                        price === null &&
                        capEnabled &&
                        note === "flat" &&
                        Math.abs(atMin.gross) <= BREAKEVEN_GROSS_TOL
                    ) {
                        price = fixMin;
                    }

                    let capAdjusted = false;
                    let capUnavoidable = false;
                    let capRollbackFailed = false;
                    let rollbackFrom = null;

                    if (price === null) {
                        monthRows.push({
                            month,
                            price: null,
                            income: 0,
                            cost: monthCost,
                            gross: 0,
                            cap: atMin.cap,
                            refundPer: atMin.refundPer,
                            iterations,
                            note,
                            curveFactor,
                            detail: null,
                            capAdjusted,
                            capUnavoidable,
                            capRollbackFailed,
                            rollbackFrom,
                        });
                        continue;
                    }

                    // 触顶月份：回退到封顶边界价，使返还≈0 且毛利不变
                    if (capEnabled) {
                        const atPrice = marginAt(price);
                        if (atPrice.refundPer > BREAKEVEN_REFUND_TOL) {
                            const boundary = findCapFreePrice(
                                (probe) => marginAt(probe).refundPer,
                                fixMin,
                                price,
                                BREAKEVEN_REFUND_TOL
                            );
                            if (boundary === null) {
                                // 区间内最低价已触顶，无法避免返还
                                if (price !== fixMin) {
                                    const atFloor = marginAt(fixMin);
                                    if (
                                        Math.abs(atFloor.gross - atPrice.gross) <=
                                        BREAKEVEN_GROSS_TOL
                                    ) {
                                        rollbackFrom = price;
                                        price = fixMin;
                                    }
                                }
                                capUnavoidable = true;
                            } else {
                                const cents = Math.floor(boundary * 100);
                                // 取整只会降低返还；同时兜底不低于 fixMin
                                const boundaryPrice = Math.max(fixMin, cents / 100);
                                const atBoundary = marginAt(boundaryPrice);
                                if (
                                    Math.abs(atBoundary.gross - atPrice.gross) <=
                                    BREAKEVEN_GROSS_TOL
                                ) {
                                    rollbackFrom = price;
                                    price = boundaryPrice;
                                    capAdjusted = true;
                                } else {
                                    capRollbackFailed = true;
                                }
                            }
                        }
                    }

                    const final = marginAt(price);
                    iterations.push({
                        price,
                        fee: final.fee,
                        gross: final.gross,
                        cap: final.cap,
                        refundPer: final.refundPer,
                        final: true,
                        rollback: rollbackFrom !== null,
                    });
                    prices[month - 1] = price;
                    const costRow = costRowMap[`${customer.id}-${cm.month}`] || null;
                    const detail = final.row
                        ? {
                              q: final.row.q,
                              spotAvg,
                              monthBasePrice: ctx.monthBasePrice,
                              marketSettle: ctx.marketSettle,
                              curveRef: final.row.curveRef,
                              curveFallback: final.row.curveFallback,
                              curveFactor,
                              stdPrice: final.row.stdPrice,
                              stdUnit: final.row.stdUnit,
                              bidPrice: final.row.bidPrice,
                              bidUnit: final.row.bidUnit,
                              bidPreUnit: final.row.bidPreUnit,
                              pvUnitNet: final.row.pvUnitNet,
                              effFix: final.row.effFix,
                              fixBase: final.row.fixBase,
                              coalAdj,
                              cap: final.row.cap,
                              refundPer: final.row.refundPer,
                              refund: final.row.refund,
                              plan: final.row.plan,
                              fee: final.row.fee,
                              cost: costRow,
                          }
                        : null;
                    monthRows.push({
                        month,
                        price,
                        income: final.fee,
                        cost: monthCost,
                        gross: final.gross,
                        cap: final.cap,
                        refundPer: final.refundPer,
                        iterations,
                        note,
                        curveFactor,
                        detail,
                        capAdjusted,
                        capUnavoidable,
                        capRollbackFailed,
                        rollbackFrom,
                    });
                }

                if (monthRows.some((row) => row.price !== null)) {
                    customerFixPrices[customer.id] = prices;
                }
                // 取各月最大偏差，作为该客户的「曲线影响度」
                const impacts = monthRows
                    .filter(
                        (row) => row.curveFactor !== null && row.curveFactor !== undefined
                    )
                    .map((row) => Math.abs(row.curveFactor - 1));
                const curveImpact = impacts.length ? Math.max(...impacts) : 0;
                results.push({
                    customerId: customer.id,
                    customerName: customer.name,
                    plan,
                    stdType: this.stdConfigFor(group.config, customer.id).type,
                    pvOn: Boolean(this.pvConfigFor(customer).on),
                    qtyScale,
                    months: monthRows,
                    curveImpact,
                });
            });

            const capAdjustedCount = results.reduce(
                (sumValue, item) =>
                    sumValue + item.months.filter((row) => row.capAdjusted).length,
                0
            );
            const capUnavoidableCount = results.reduce(
                (sumValue, item) =>
                    sumValue + item.months.filter((row) => row.capUnavoidable).length,
                0
            );
            const capRollbackFailedCount = results.reduce(
                (sumValue, item) =>
                    sumValue + item.months.filter((row) => row.capRollbackFailed).length,
                0
            );
            group.config.customerFixPrices = customerFixPrices;
            const solved = results.reduce(
                (sumValue, item) => sumValue + item.months.filter((row) => row.price !== null).length,
                0
            );
            const total = results.reduce((sumValue, item) => sumValue + item.months.length, 0);
            this.lastBreakEven = {
                groupId,
                at: Date.now(),
                fixMin,
                fixMax,
                // 计算过程弹窗使用的全局口径快照（只读展示，不参与求解）
                context: {
                    fixMin,
                    fixMax,
                    capEnabled,
                    capMode: group.config.bid?.capMode === "manual" ? "manual" : "policy",
                    capRatio,
                    stdRatios: {
                        monRatio: Number(settings.std?.monRatio),
                        spotRatio: Number(settings.std?.spotRatio),
                    },
                    bidRatios: {
                        fixRatio: Number(group.config.bid?.fixRatio) || 0,
                        bidMonRatio: Number(group.config.bid?.bidMonRatio) || 0,
                        spotRatio: Number(group.config.bid?.spotRatio) || 0,
                    },
                    coal: {
                        on: Boolean(group.config.bid?.coalOn),
                        ceciSign: group.config.bid?.ceciSign,
                        ceciSettle: group.config.bid?.ceciSettle,
                        coalUnit: group.config.bid?.coalUnit,
                    },
                    adjust: {
                        wholesale: Number(group.config.adjust?.wholesale) || 0,
                        spread: Number(group.config.adjust?.spread) || 0,
                    },
                    cost: {
                        covAnnual: Number(group.config.cost?.covAnnual) || 0,
                        covMonth: Number(group.config.cost?.covMonth) || 0,
                        bilShare: Number(group.config.cost?.bilShare) || 0,
                        priceBil: Number(group.config.cost?.priceBil) || 0,
                        priceCent: Number(group.config.cost?.priceCent) || 0,
                        flexRatio: Number(group.config.cost?.flexRatio) || 0,
                        bilCurve: group.config.cost?.bilCurve || "tiao",
                        annualFixMin: settings.cost?.annualFixMin,
                        annualFixMax: settings.cost?.annualFixMax,
                    },
                    annualSettle: settings.std?.annualSettle ?? null,
                    yearSpotAvg: settings.yearSpotAvg ?? null,
                },
                results,
                solved,
                unsolved: total - solved,
                capAdjusted: capAdjustedCount,
                capUnavoidable: capUnavoidableCount,
                capRollbackFailed: capRollbackFailedCount,
            };
            return this.lastBreakEven;
        },
        emptyGroupResult(group, members, blocked, reason = "") {
            return {
                groupId: group.id,
                groupName: group.name,
                groupStatus: group.status,
                config: group.config,
                members,
                reason,
                rows: [],
                year: {
                    q: 0,
                    fee: 0,
                    avgPrice: 0,
                    stdFee: 0,
                    bidFee: 0,
                    stdPrice: 0,
                    bidPrice: 0,
                    bidPre: 0,
                    bidCapped: 0,
                    refund: 0,
                    pvNet: 0,
                    winner: "std",
                    diff: 0,
                },
                clientYears: [],
                cost: { rows: [], allRows: [], year: { cost: 0, q: 0, unitCost: 0, dailyBasis: false } },
                annualCost: { cost: 0, q: 0, unitCost: 0, dailyBasis: false },
                margin: {
                    rows: [],
                    year: { income: 0, cost: 0, gross: 0, rate: 0, unit: 0, q: 0 },
                },
                marginMonths: [],
                pvDetails: [],
                blocked,
                extrapolated: false,
            };
        },
        computeGroup(group) {
            const members = group.members
                .map((id) => this.customers.find((c) => c.id === id))
                .filter(Boolean);
            const marketMap = this.resolveMarket();
            const scopeMonths =
                this.period.mode === "year"
                    ? Array.from({ length: 12 }, (_, i) => i + 1)
                    : this.period.month
                      ? [this.period.month]
                      : [];
            const blocked = this.buildBlocked(members, marketMap, scopeMonths, group);
            if (this.monthWeightSource?.valid === false) {
                return this.emptyGroupResult(group, members, blocked);
            }
            const settings = this.settings;
            if (!settings) {
                return this.emptyGroupResult(group, members, blocked);
            }
            // 自定义曲线必须以参数配置页的年度基准曲线为基准；缺失时不允许用默认曲线测算
            if (group.config.bid?.curveMode === "custom") {
                const bidCfg = group.config.bid;
                const stamp = this.baseCurveStamp();
                if (
                    !Array.isArray(bidCfg.baseCurve0) ||
                    bidCfg.baseCurveVersion !== 3 ||
                    bidCfg.baseCurveStamp !== stamp
                ) {
                    this.ensureBaseCurve(group.id);
                }
                if (!Array.isArray(group.config.bid?.baseCurve0)) {
                    return this.emptyGroupResult(
                        group,
                        members,
                        blocked,
                        "参数配置页未配置该年度的基准曲线，无法按自定义曲线测算"
                    );
                }
                const activeCurve = group.config.bid.customCurve;
                const flatDefault =
                    !Array.isArray(activeCurve) ||
                    activeCurve.every((v) => Math.abs(Number(v) - 1) < 1e-9);
                if (flatDefault) {
                    group.config.bid.customCurve = [...group.config.bid.baseCurve0];
                }
            }
            // 自定义曲线未配平（24 点之和 ≠ 24）时禁止参与测算
            if (!this.isCustomBalanced(group.config)) {
                return this.emptyGroupResult(
                    group,
                    members,
                    blocked,
                    "基准曲线 24 点之和 ≠ 24，请先手动配平后再测算"
                );
            }

            const allRows = [];
            const clientYears = [];
            const marginGroups = [];
            const pvDetails = [];
            members.forEach((customer) => {
                const pvCfg = this.pvConfigFor(customer);
                const pvTarget = pvCfg.on
                    ? settings?.pv?.regions?.[pvCfg.region]
                    : null;
                const months = this.resolveCustomerMonths(customer);
                const pvMonths = this.pvSummaryMap[customer.id] || {};
                const qtyScale = this.qtyScaleFor(customer, group);
                const scale = qtyScale / 100;
                // 只有选择「每家各自最优」且覆盖模式与当前曲线模式一致时才应用客户级曲线
                const override = this.bestCurveOverride(group.config, customer.id);
                // 客户级签约套餐覆盖：无键时继承组默认
                const planOverride = group.config?.customerPlans?.[customer.id];
                // 逐月签约底价：每个客户使用自己求解出的 12 个月固定价
                const bePrices =
                    group.config.bid?.fixMode === "breakeven"
                        ? group.config.customerFixPrices?.[customer.id]
                        : null;
                const effBid = override
                    ? { ...group.config.bid, ...override }
                    : { ...group.config.bid };
                if (bePrices) {
                    effBid.fixMode = "monthly";
                    effBid.fixPrices = mergeFixPrices(bePrices, group.config.bid.fixPrices);
                }
                const effConfig = {
                    ...group.config,
                    plan: planOverride || group.config.plan || "follow",
                    std: this.stdConfigFor(group.config, customer.id),
                    pv: this.pvConfigFor(customer),
                    bid: effBid,
                };
                const rows = [];
                months.forEach((cm) => {
                    if (!cm || !cm.q_mwh) return;
                    const mk = marketMap.get(cm.month) || {};
                    const q24 = (cm.hours || []).map((v) => v * scale);
                    const ctx = {
                        month: cm.month,
                        q24,
                        spot24: (mk.avg24 || new Array(24).fill(0)).slice(),
                        monthBasePrice: mk.month_base_price ?? null,
                        // 当月结算均价仅用于外推月的峰谷近似口径
                        marketSettle: mk.settle_price ?? null,
                        marketMap,
                        pvSummary: pvMonths[cm.month] || null,
                        pvApprox: !pvMonths[cm.month] && Boolean(cm.extrapolated),
                        qtyScale,
                        extrapolated: cm.extrapolated || mk.extrapolated,
                    };
                    const row = calcMonth(effConfig, ctx, settings);
                    if (row) rows.push({ customerId: customer.id, customerName: customer.name, ...row });

                    // 峰谷明细：与 calcPeakValley 同公式，按当前配置组区域目标比价计算
                    const pvHit = pvMonths[cm.month];
                    if (
                        Array.isArray(pvTarget) &&
                        pvHit &&
                        Number(pvHit.settle) &&
                        Number(pvHit.monthQ)
                    ) {
                        const settle = Number(pvHit.settle);
                        const qPeak = (Number(pvHit.qPeak) || 0) * scale;
                        const qValley = (Number(pvHit.qValley) || 0) * scale;
                        const peakAdj =
                            qPeak * (Number(pvTarget[0]) - (Number(pvHit.actPeak) || 0)) * settle;
                        const valleyRefund =
                            qValley *
                            (Number(pvTarget[1]) - (Number(pvHit.actValley) || 0)) *
                            settle;
                        pvDetails.push({
                            customerId: customer.id,
                            customerName: customer.name,
                            month: Number(cm.month),
                            days: Number(pvHit.days) || 0,
                            monthQ: (Number(pvHit.monthQ) || 0) * scale,
                            actPeak: Number(pvHit.actPeak) || 0,
                            actValley: Number(pvHit.actValley) || 0,
                            qPeak,
                            qValley,
                            peakAdj,
                            valleyRefund,
                            net: peakAdj + valleyRefund,
                            extrapolated: Boolean(cm.extrapolated),
                        });
                    }
                });
                const clientYear = calcClientYear(rows, effConfig, settings);
                allRows.push(...rows);
                clientYears.push({ customerId: customer.id, customerName: customer.name, ...clientYear });
                marginGroups.push({ customer, months, qtyScale, clientYear });
            });

            const periodRows = allRows.filter((r) => scopeMonths.includes(r.month));
            // 年度视图：按客户逐月封顶后汇总年度，再择优；单月视图仍逐月汇总。
            const year =
                this.period.mode === "year" ? aggregateClientYears(clientYears) : calcYear(periodRows);

            // 成本与毛利一律按年度口径；成本电量系数随客户同步缩放。
            const costCustomers = marginGroups.map(({ customer, months, qtyScale }) => ({
                id: customer.id,
                code: customer.code,
                name: customer.name,
                scale: qtyScale,
                months,
            }));
            const marketArr = Array.from(marketMap.values());
            const cost = calcCost(group.config, costCustomers, marketArr, {
                coefficients:
                    (group.config?.cost?.bilCurve || "tiao") === "custom"
                        ? this.customCostCoefficientMap
                        : this.costCoefficientMap,
                settings,
                monthlyAdjust: this.costMonthlyAdjust,
            });
            const periodCostRows = cost.rows.filter((r) => scopeMonths.includes(r.month));

            // 收入取该客户年度实际签约模式（固定标平/固定竞价/年度自动择优），
            // 逐月封顶后汇总，不是逐月择优相加。
            const marginRows = marginGroups.map(({ customer, clientYear }) => {
                const customerCost = cost.rows
                    .filter((r) => r.customerId === customer.id)
                    .reduce((s, r) => s + r.cost, 0);
                return {
                    customerId: customer.id,
                    customerName: customer.name,
                    ...calcMargin(clientYear.fee, customerCost, clientYear.q),
                };
            });
            const annualIncome = clientYears.reduce((s, y) => s + y.fee, 0);
            const annualCost = cost.rows.reduce((s, r) => s + r.cost, 0);
            const annualQ = clientYears.reduce((s, y) => s + y.q, 0);
            const margin = {
                rows: marginRows,
                year: calcMargin(annualIncome, annualCost, annualQ),
            };

            // 逐月毛利：按客户年度实际采用模式取逐月收入，逐月封顶，年度返还 = 各月返还之和。
            const marginMonths = [];
            marginGroups.forEach(({ customer, clientYear }) => {
                const retailRows = allRows.filter((r) => r.customerId === customer.id);
                const costRows = cost.rows.filter((r) => r.customerId === customer.id);
                const list = buildMonthlyMargin(retailRows, costRows, clientYear, group.config.cost || {});
                list.forEach((item) => {
                    marginMonths.push({
                        ...item,
                        customerId: customer.id,
                        customerName: customer.name,
                        customerCode: customer.code,
                        plan: clientYear.plan,
                    });
                });
            });

            const costSummary = {
                cost: cost.cost,
                q: cost.q,
                unitCost: cost.unitCost,
                allocCost: cost.allocCost,
                dailyBasis: cost.dailyBasis,
            };

            return {
                groupId: group.id,
                groupName: group.name,
                groupStatus: group.status,
                config: group.config,
                members,
                rows: periodRows,
                year,
                clientYears,
                cost: { rows: periodCostRows, allRows: cost.rows, year: costSummary },
                annualCost: costSummary,
                margin,
                marginMonths,
                pvDetails: pvDetails.filter((item) => scopeMonths.includes(item.month)),
                blocked,
                extrapolated: periodRows.some((r) => r.extrapolated),
            };
        },
        // 汇总多个配置组的测算结果（结果区展示口径）
        aggregateResults(results) {
            // 全局阻断（如来源失效）会在每个配置组各产生一条，跨组按内容去重并保留首次顺序
            const blocked = [];
            const seenBlocked = new Set();
            results.forEach((result) => {
                (result.blocked || []).forEach((item) => {
                    const key = JSON.stringify([
                        item.type ?? "",
                        item.month ?? "",
                        item.reason ?? "",
                        item.customerId ?? "",
                        item.customerName ?? "",
                    ]);
                    if (seenBlocked.has(key)) return;
                    seenBlocked.add(key);
                    blocked.push(item);
                });
            });
            const totals = results.reduce(
                (acc, r) => {
                    acc.q += r.year.q;
                    acc.fee += r.year.fee;
                    acc.stdFee += r.year.stdFee;
                    acc.bidFee += r.year.bidFee;
                    acc.refund += r.year.refund;
                    acc.pvNet += r.year.pvNet;
                    acc.bidPreQ += (Number(r.year.bidPre) || 0) * r.year.q;
                    acc.bidCappedQ += (Number(r.year.bidCapped) || 0) * r.year.q;
                    acc.cost += r.annualCost.cost;
                    acc.costQ += r.annualCost.q;
                    acc.income += r.margin.year.income;
                    return acc;
                },
                {
                    q: 0,
                    fee: 0,
                    stdFee: 0,
                    bidFee: 0,
                    refund: 0,
                    pvNet: 0,
                    bidPreQ: 0,
                    bidCappedQ: 0,
                    cost: 0,
                    costQ: 0,
                    income: 0,
                }
            );
            totals.avgPrice = totals.q ? totals.fee / totals.q : 0;
            totals.unitCost = totals.costQ ? totals.cost / totals.costQ : 0;
            totals.bidPre = totals.q ? totals.bidPreQ / totals.q : 0;
            totals.bidCapped = totals.q ? totals.bidCappedQ / totals.q : 0;
            totals.winner =
                totals.stdFee > totals.bidFee ? "std" : totals.bidFee > totals.stdFee ? "bid" : "tie";
            totals.diff = Math.abs(totals.stdFee - totals.bidFee);
            totals.margin = calcMargin(totals.income, totals.cost, totals.costQ);
            return { results, blocked, totals };
        },
        // 结果区峰谷开关：切换后按新口径重新测算池内配置组
        setIncludePv(value) {
            const next = Boolean(value);
            if (this.includePv === next) return;
            this.includePv = next;
            if (this.calcPool.length) this.calculatePool();
        },
        // 只测算测算池内选中的配置组，并保存本次结果快照
        calculatePool() {
            this.calculating = true;
            try {
                const groups = this.calcPool
                    .map((id) => this.groups.find((g) => g.id === id))
                    .filter(Boolean);
                const results = groups.map((g) => this.computeGroup(g));
                this.calcData = this.aggregateResults(results);
                this.lastCalcAt = Date.now();
                return { results, blocked: this.calcData.blocked };
            } finally {
                this.calculating = false;
            }
        },
    },
});
