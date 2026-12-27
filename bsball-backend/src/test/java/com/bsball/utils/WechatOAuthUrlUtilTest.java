package com.bsball.utils;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

@DisplayName("WechatOAuthUrlUtil：微信授权链接参数顺序与编码")
class WechatOAuthUrlUtilTest {

    @Test
    @DisplayName("服务号网页授权链接：参数顺序固定、redirect_uri 编码、带 #wechat_redirect")
    void mpAuthorizeUrl() {
        String url = WechatOAuthUrlUtil.buildMpAuthorizeUrl(
                "wx-mp-app", "https://bsdone.com/bs-ball/auth/wechat/callback?scene=mp", "abc123");
        assertEquals("https://open.weixin.qq.com/connect/oauth2/authorize"
                + "?appid=wx-mp-app"
                + "&redirect_uri=https%3A%2F%2Fbsdone.com%2Fbs-ball%2Fauth%2Fwechat%2Fcallback%3Fscene%3Dmp"
                + "&response_type=code&scope=snsapi_userinfo&state=abc123#wechat_redirect", url);
    }

    @Test
    @DisplayName("网站应用扫码链接：scope=snsapi_login 且带 #wechat_redirect")
    void webQrConnectUrl() {
        String url = WechatOAuthUrlUtil.buildWebQrConnectUrl(
                "wx-web-app", "https://www.bsdone.com/bs-ball/auth/wechat/callback", "s-1");
        assertEquals("https://open.weixin.qq.com/connect/qrconnect"
                + "?appid=wx-web-app"
                + "&redirect_uri=https%3A%2F%2Fwww.bsdone.com%2Fbs-ball%2Fauth%2Fwechat%2Fcallback"
                + "&response_type=code&scope=snsapi_login&state=s-1#wechat_redirect", url);
    }
}
