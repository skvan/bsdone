package com.bsball.utils;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

/**
 * 微信 OAuth2.0 授权链接构造（Issue #848）。
 * <p>服务号网页授权（微信内 H5）与开放平台网站应用扫码登录的授权地址；
 * 微信对授权链接做正则强匹配校验，参数顺序必须固定：
 * {@code appid → redirect_uri → response_type → scope → state}，并以 {@code #wechat_redirect} 结尾。
 */
public final class WechatOAuthUrlUtil {
    public static final String SCOPE_MP = "snsapi_userinfo";
    public static final String SCOPE_WEB = "snsapi_login";
    private static final String MP_AUTHORIZE_BASE = "https://open.weixin.qq.com/connect/oauth2/authorize";
    private static final String WEB_QR_CONNECT_BASE = "https://open.weixin.qq.com/connect/qrconnect";
    private static final String WECHAT_REDIRECT = "#wechat_redirect";

    private WechatOAuthUrlUtil() {
    }

    /** 服务号网页授权链接（微信内打开，scope=snsapi_userinfo） */
    public static String buildMpAuthorizeUrl(String appId, String redirectUri, String state) {
        return build(MP_AUTHORIZE_BASE, appId, redirectUri, SCOPE_MP, state);
    }

    /** 开放平台网站应用扫码登录链接（PC 浏览器，scope=snsapi_login） */
    public static String buildWebQrConnectUrl(String appId, String redirectUri, String state) {
        return build(WEB_QR_CONNECT_BASE, appId, redirectUri, SCOPE_WEB, state);
    }

    private static String build(String base, String appId, String redirectUri, String scope, String state) {
        return base
                + "?appid=" + encode(appId)
                + "&redirect_uri=" + encode(redirectUri)
                + "&response_type=code"
                + "&scope=" + scope
                + "&state=" + encode(state)
                + WECHAT_REDIRECT;
    }

    private static String encode(String value) {
        return URLEncoder.encode(value == null ? "" : value, StandardCharsets.UTF_8);
    }
}
