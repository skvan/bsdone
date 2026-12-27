package com.bsball.config;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

@DisplayName("WechatProperties：JSSDK / 网页授权 / 网站应用扫码配置判定")
class WechatPropertiesTest {

    @Test
    @DisplayName("空配置：全部未配置")
    void empty() {
        WechatProperties p = new WechatProperties();
        assertFalse(p.isConfigured());
        assertFalse(p.isMpOAuthConfigured());
        assertFalse(p.isWebOAuthConfigured());
    }

    @Test
    @DisplayName("服务号 AppID+Secret 仅够 JSSDK；缺 redirect_uri 时网页授权仍未配置")
    void mpRequiresRedirect() {
        WechatProperties p = new WechatProperties();
        p.setAppId("wx-mp");
        p.setAppSecret("secret");
        assertTrue(p.isConfigured());
        assertFalse(p.isMpOAuthConfigured());
        p.setMpRedirectUri("https://bsdone.com/bs-ball/auth/wechat/callback");
        assertTrue(p.isMpOAuthConfigured());
    }

    @Test
    @DisplayName("网站应用扫码需独立 webAppId/webAppSecret/webRedirectUri")
    void webRequiresOwnCredentials() {
        WechatProperties p = new WechatProperties();
        p.setAppId("wx-mp");
        p.setAppSecret("secret");
        p.setMpRedirectUri("https://bsdone.com/cb");
        p.setWebAppId("wx-web");
        p.setWebAppSecret("web-secret");
        assertFalse(p.isWebOAuthConfigured());
        p.setWebRedirectUri("https://bsdone.com/cb-web");
        assertTrue(p.isWebOAuthConfigured());
        assertTrue(p.isMpOAuthConfigured());
    }
}
