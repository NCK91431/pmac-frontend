/* 问卷身份处理：匿名 client_id、微信网页授权与票据 */
import { exchangeWechatCode, fetchWechatAuthorizeUrl } from "./api";

const CLIENT_KEY = "mg_survey_client_id";
const WX_KEY = "mg_survey_wx_identity";
const OAUTH_FLAG = "mg_survey_oauth_tried";

function randomId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
        return window.crypto.randomUUID();
    }
    return `mg-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/** 浏览器匿名标识：用于未登录用户查看“我的提交” */
export function getClientId() {
    let id = localStorage.getItem(CLIENT_KEY);
    if (!id) {
        id = randomId();
        localStorage.setItem(CLIENT_KEY, id);
    }
    return id;
}

export function isWechatBrowser() {
    return /MicroMessenger/i.test(navigator.userAgent || "");
}

export function getWxIdentity() {
    try {
        const raw = localStorage.getItem(WX_KEY);
        const parsed = raw ? JSON.parse(raw) : null;
        return parsed && parsed.wx_ticket ? parsed : null;
    } catch (error) {
        return null;
    }
}

export function saveWxIdentity(identity) {
    if (!identity || !identity.wx_ticket) return;
    localStorage.setItem(WX_KEY, JSON.stringify(identity));
}

export function clearWxIdentity() {
    localStorage.removeItem(WX_KEY);
}

/** 提交/查询时附带的身份参数 */
export function identityParams() {
    const wx = getWxIdentity();
    const params = { client_id: getClientId() };
    if (wx) params.wx_ticket = wx.wx_ticket;
    return params;
}

function stripOAuthParams() {
    const url = new URL(window.location.href);
    url.searchParams.delete("code");
    url.searchParams.delete("state");
    window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
}

/** 微信授权回调（URL 带 code）→ 换身份并清理地址栏；返回是否处理过 */
export async function handleWechatCallback() {
    const url = new URL(window.location.href);
    const code = url.searchParams.get("code");
    const state = url.searchParams.get("state");
    if (!code || state !== "mg_survey") return false;

    try {
        const res = await exchangeWechatCode(code);
        if (res.data && res.data.success) {
            saveWxIdentity(res.data.data);
        }
    } catch (error) {
        console.warn("微信身份交换失败:", error.message);
    } finally {
        stripOAuthParams();
    }
    return true;
}

/** 跳转公众号授权页；未配置或失败返回 false，由页面降级为匿名 */
export async function startWechatOAuth() {
    try {
        const res = await fetchWechatAuthorizeUrl(window.location.href);
        const target = res.data && res.data.data ? res.data.data.url : "";
        if (!target) return false;
        window.location.href = target;
        return true;
    } catch (error) {
        return false;
    }
}

export function hasOAuthTried() {
    return sessionStorage.getItem(OAUTH_FLAG) === "1";
}

export function markOAuthTried() {
    sessionStorage.setItem(OAUTH_FLAG, "1");
}
