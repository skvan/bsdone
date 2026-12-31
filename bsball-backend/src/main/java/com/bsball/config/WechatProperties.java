package com.bsball.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;

/**
 * 微信配置（app.wechat.*）：服务号（JSSDK 签名 + 微信内网页授权）与开放平台网站应用（PC 扫码登录）。
 * appSecret / webAppSecret 真实值由服务器 systemd EnvironmentFile 注入，禁止写入仓库文件与日志。
 */
@Component
@ConfigurationProperties(prefix = "app.wechat")
public class WechatProperties {
    /** 服务号 AppID（非机密） */
    private String appId = "";
    /** 服务号 AppSecret（机密：仅 env 注入） */
    private String appSecret = "";
    /** JSSDK 签名 URL 允许的站点主机（忽略大小写） */
    private List<String> allowedHosts = new ArrayList<>();
    /** 开放平台网站应用 AppID（PC 扫码登录，非机密） */
    private String webAppId = "";
    /** 开放平台网站应用 AppSecret（机密：仅 env 注入） */
    private String webAppSecret = "";
    /** 服务号网页授权回调地址（需与公众号「网页授权域名」一致，前端回调页） */
    private String mpRedirectUri = "";
    /** 网站应用扫码登录回调地址（需与网站应用授权回调域一致，前端回调页） */
    private String webRedirectUri = "";

    /** JSSDK 签名是否可用（服务号 AppID + AppSecret） */
    public boolean isConfigured() {
        return appId != null && !appId.isBlank() && appSecret != null && !appSecret.isBlank();
    }

    /** 微信内 H5 网页授权是否可用（服务号凭证 + 网页授权回调地址） */
    public boolean isMpOAuthConfigured() {
        return isConfigured() && mpRedirectUri != null && !mpRedirectUri.isBlank();
    }

    /** PC 网站应用扫码登录是否可用（网站应用凭证 + 授权回调地址） */
    public boolean isWebOAuthConfigured() {
        return webAppId != null && !webAppId.isBlank() && webAppSecret != null && !webAppSecret.isBlank()
                && webRedirectUri != null && !webRedirectUri.isBlank();
    }

    public String getAppId() {
        return appId;
    }

    public void setAppId(String appId) {
        this.appId = appId;
    }

    public String getAppSecret() {
        return appSecret;
    }

    public void setAppSecret(String appSecret) {
        this.appSecret = appSecret;
    }

    public List<String> getAllowedHosts() {
        return allowedHosts;
    }

    public void setAllowedHosts(List<String> allowedHosts) {
        this.allowedHosts = allowedHosts;
    }

    public String getWebAppId() {
        return webAppId;
    }

    public void setWebAppId(String webAppId) {
        this.webAppId = webAppId;
    }

    public String getWebAppSecret() {
        return webAppSecret;
    }

    public void setWebAppSecret(String webAppSecret) {
        this.webAppSecret = webAppSecret;
    }

    public String getMpRedirectUri() {
        return mpRedirectUri;
    }

    public void setMpRedirectUri(String mpRedirectUri) {
        this.mpRedirectUri = mpRedirectUri;
    }

    public String getWebRedirectUri() {
        return webRedirectUri;
    }

    public void setWebRedirectUri(String webRedirectUri) {
        this.webRedirectUri = webRedirectUri;
    }
}
