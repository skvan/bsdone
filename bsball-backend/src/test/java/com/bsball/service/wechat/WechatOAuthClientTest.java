package com.bsball.service.wechat;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

@DisplayName("WechatOAuthClient：OAuth 响应解析与脱敏")
class WechatOAuthClientTest {

    @Test
    @DisplayName("code 换 token：解析 openid/unionid，非快照用户")
    void parseTokenOk() {
        String json = "{\"access_token\":\"AT1\",\"expires_in\":7200,\"refresh_token\":\"RT1\","
                + "\"openid\":\"o-mp-1\",\"scope\":\"snsapi_userinfo\",\"unionid\":\"u-1\"}";
        WechatOAuthClient.OAuthTokenResult r = WechatOAuthClient.parseToken(json);
        assertTrue(r.ok());
        assertEquals(0, r.errcode());
        assertEquals("AT1", r.accessToken());
        assertEquals("o-mp-1", r.openid());
        assertEquals("u-1", r.unionid());
        assertFalse(r.snapshotUser());
    }

    @Test
    @DisplayName("code 换 token：is_snapshotuser=1 识别为快照页虚拟账号")
    void parseTokenSnapshotUser() {
        String json = "{\"access_token\":\"AT2\",\"openid\":\"o-snap\",\"scope\":\"snsapi_userinfo\","
                + "\"is_snapshotuser\":1}";
        WechatOAuthClient.OAuthTokenResult r = WechatOAuthClient.parseToken(json);
        assertTrue(r.ok());
        assertTrue(r.snapshotUser());
    }

    @Test
    @DisplayName("code 换 token：errcode 非 0 → ok=false")
    void parseTokenError() {
        WechatOAuthClient.OAuthTokenResult r =
                WechatOAuthClient.parseToken("{\"errcode\":40029,\"errmsg\":\"invalid code\"}");
        assertFalse(r.ok());
        assertEquals(40029, r.errcode());
    }

    @Test
    @DisplayName("code 换 token：缺 openid 视为失败，非法 JSON 不抛异常")
    void parseTokenMalformed() {
        assertFalse(WechatOAuthClient.parseToken("{\"access_token\":\"AT\"}").ok());
        WechatOAuthClient.OAuthTokenResult bad = WechatOAuthClient.parseToken("not-json");
        assertFalse(bad.ok());
        assertEquals(-1, bad.errcode());
    }

    @Test
    @DisplayName("拉取用户信息：解析昵称/头像/unionid")
    void parseUserInfoOk() {
        String json = "{\"openid\":\"o-mp-1\",\"nickname\":\"球友\",\"sex\":1,\"city\":\"广州\","
                + "\"headimgurl\":\"https://thirdwx.qlogo.cn/a/132\",\"unionid\":\"u-1\"}";
        WechatOAuthClient.OAuthUserInfoResult r = WechatOAuthClient.parseUserInfo(json);
        assertTrue(r.ok());
        assertEquals("o-mp-1", r.openid());
        assertEquals("球友", r.nickname());
        assertEquals("https://thirdwx.qlogo.cn/a/132", r.headImgUrl());
        assertEquals("u-1", r.unionid());
    }

    @Test
    @DisplayName("拉取用户信息：errcode 非 0 → ok=false")
    void parseUserInfoError() {
        WechatOAuthClient.OAuthUserInfoResult r =
                WechatOAuthClient.parseUserInfo("{\"errcode\":40003,\"errmsg\":\"invalid openid\"}");
        assertFalse(r.ok());
        assertEquals(40003, r.errcode());
    }

    @Test
    @DisplayName("token 结果 toString 不泄露 access_token 原文")
    void toStringMasksToken() {
        WechatOAuthClient.OAuthTokenResult r = WechatOAuthClient.parseToken(
                "{\"access_token\":\"SECRET-TOKEN-123\",\"openid\":\"o1\"}");
        assertFalse(r.toString().contains("SECRET-TOKEN-123"));
        assertTrue(r.toString().contains("***"));
    }
}
