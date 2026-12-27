package com.bsball.service.wechat;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.util.UriComponentsBuilder;

import java.net.http.HttpClient;
import java.time.Duration;

/**
 * 微信 OAuth2.0 开放接口客户端（Issue #848）：授权 code 换 access_token、拉取授权用户信息。
 * <p>服务号网页授权与开放平台网站应用扫码登录共用 /sns/oauth2/access_token 与 /sns/userinfo；
 * 注意：日志不得打印本类请求 URI 与响应内容（含 appSecret / access_token）。
 */
@Component
public class WechatOAuthClient {
    private static final String OAUTH_TOKEN_URL = "https://api.weixin.qq.com/sns/oauth2/access_token";
    private static final String USERINFO_URL = "https://api.weixin.qq.com/sns/userinfo";
    private static final RestClient REST = buildRestClient();
    private static final ObjectMapper MAPPER = new ObjectMapper();

    private static RestClient buildRestClient() {
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(
                HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build());
        // 必须有读超时：登录/注册接口在请求线程内调用，微信侧卡住不能无限占用连接/事务
        factory.setReadTimeout(Duration.ofSeconds(10));
        return RestClient.builder().requestFactory(factory).build();
    }

    /** code 换用户授权 access_token（网页应用/网站应用通用） */
    public OAuthTokenResult fetchOAuthToken(String appId, String appSecret, String code) {
        String uri = UriComponentsBuilder.fromUriString(OAUTH_TOKEN_URL)
                .queryParam("appid", appId)
                .queryParam("secret", appSecret)
                .queryParam("code", code)
                .queryParam("grant_type", "authorization_code")
                .build().toUriString();
        String json = REST.get().uri(uri).retrieve().body(String.class);
        return parseToken(json);
    }

    /** 用用户授权 access_token 拉取授权用户信息（昵称/头像/unionid） */
    public OAuthUserInfoResult fetchOAuthUserInfo(String accessToken, String openid) {
        String uri = UriComponentsBuilder.fromUriString(USERINFO_URL)
                .queryParam("access_token", accessToken)
                .queryParam("openid", openid)
                .queryParam("lang", "zh_CN")
                .build().toUriString();
        String json = REST.get().uri(uri).retrieve().body(String.class);
        return parseUserInfo(json);
    }

    /** 解析 /sns/oauth2/access_token 响应（包内可见，便于单测，不触网） */
    static OAuthTokenResult parseToken(String json) {
        try {
            JsonNode node = MAPPER.readTree(json);
            int errcode = node.path("errcode").asInt(0);
            String errmsg = node.path("errmsg").asText("");
            String accessToken = node.path("access_token").asText("");
            String openid = node.path("openid").asText("");
            String unionid = node.path("unionid").asText("");
            boolean snapshotUser = node.path("is_snapshotuser").asInt(0) == 1;
            boolean ok = errcode == 0 && !accessToken.isEmpty() && !openid.isEmpty();
            return new OAuthTokenResult(ok, errcode, errmsg, accessToken, openid, unionid, snapshotUser);
        } catch (Exception e) {
            return new OAuthTokenResult(false, -1, "parse error", "", "", "", false);
        }
    }

    /** 解析 /sns/userinfo 响应（包内可见，便于单测，不触网） */
    static OAuthUserInfoResult parseUserInfo(String json) {
        try {
            JsonNode node = MAPPER.readTree(json);
            int errcode = node.path("errcode").asInt(0);
            String errmsg = node.path("errmsg").asText("");
            String openid = node.path("openid").asText("");
            String unionid = node.path("unionid").asText("");
            String nickname = node.path("nickname").asText("");
            String headImgUrl = node.path("headimgurl").asText("");
            boolean ok = errcode == 0 && !openid.isEmpty();
            return new OAuthUserInfoResult(ok, errcode, errmsg, openid, unionid, nickname, headImgUrl);
        } catch (Exception e) {
            return new OAuthUserInfoResult(false, -1, "parse error", "", "", "", "");
        }
    }

    /** 授权 token 结果：ok=errcode==0 且 access_token/openid 非空；snapshotUser=微信快照页虚拟账号 */
    public record OAuthTokenResult(boolean ok, int errcode, String errmsg, String accessToken,
                                   String openid, String unionid, boolean snapshotUser) {
        /** 脱敏：accessToken 不得输出原文 */
        @Override
        public String toString() {
            String masked = accessToken == null || accessToken.isEmpty() ? "" : "***";
            return "OAuthTokenResult[ok=" + ok + ", errcode=" + errcode + ", errmsg=" + errmsg
                    + ", accessToken=" + masked + ", openid=" + openid + ", unionid=" + unionid
                    + ", snapshotUser=" + snapshotUser + "]";
        }
    }

    /** 授权用户信息结果：ok=errcode==0 且 openid 非空 */
    public record OAuthUserInfoResult(boolean ok, int errcode, String errmsg, String openid,
                                      String unionid, String nickname, String headImgUrl) {
    }
}
