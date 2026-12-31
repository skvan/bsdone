package com.bsball.api;

import com.bsball.common.Result;
import com.bsball.config.InitSeedProperties;
import com.bsball.config.TenantProperties;
import com.bsball.exception.BusinessException;
import com.bsball.service.SysConfigService;
import com.bsball.service.SysLoginLogService;
import com.bsball.service.TenantResolutionService;
import com.bsball.service.wechat.WechatOAuthService;
import jakarta.servlet.http.HttpServletRequest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;

import java.lang.reflect.Method;
import java.util.Arrays;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@DisplayName("WechatOAuthApi：公开端点映射/租户解析/登录日志")
class WechatOAuthApiTest {

    @Mock
    WechatOAuthService service;
    @Mock
    SysConfigService sysConfigService;
    @Mock
    TenantResolutionService tenantResolutionService;
    @Mock
    SysLoginLogService loginLogService;
    @Mock
    InitSeedProperties seedProperties;
    @Mock
    HttpServletRequest request;

    WechatOAuthApi api;

    @BeforeEach
    void setUp() {
        TenantProperties tenantProperties = new TenantProperties();
        tenantProperties.setDefaultId(1L);
        api = new WechatOAuthApi(service, sysConfigService, tenantResolutionService,
                loginLogService, seedProperties, tenantProperties);
    }

    @Test
    @DisplayName("映射守卫：/auth/wechat 下 config/authorize/login/register 均已映射")
    void mappings() throws Exception {
        RequestMapping root = WechatOAuthApi.class.getAnnotation(RequestMapping.class);
        assertEquals("/auth/wechat", root.value()[0]);
        assertHasPost("authorize", "/authorize");
        assertHasPost("login", "/login");
        assertHasPost("register", "/register");
        Method cfg = WechatOAuthApi.class.getMethod("config");
        GetMapping gm = cfg.getAnnotation(GetMapping.class);
        assertTrue(gm != null && Arrays.asList(gm.value()).contains("/config"));
    }

    private void assertHasPost(String name, String path) throws Exception {
        Method m = Arrays.stream(WechatOAuthApi.class.getMethods()).filter(x -> x.getName().equals(name)).findFirst().orElseThrow();
        PostMapping pm = m.getAnnotation(PostMapping.class);
        assertTrue(pm != null && Arrays.asList(pm.value()).contains(path), "POST " + path);
    }

    @Test
    @DisplayName("GET /config：透传服务配置")
    void config() {
        when(service.config()).thenReturn(Map.of("mpConfigured", true));
        Result<Map<String, Object>> r = api.config();
        assertEquals(200, r.getCode());
        assertEquals(true, r.getData().get("mpConfigured"));
    }

    @Test
    @DisplayName("POST /authorize：解析 tenantId 并交给服务生成授权参数")
    void authorize() {
        when(sysConfigService.effectiveTenantId(2L)).thenReturn(2L);
        when(service.createLoginAuthorize("mp", 2L)).thenReturn(Map.of("authorizeUrl", "https://open.weixin.qq.com/x"));
        Result<Map<String, Object>> r = api.authorize(Map.of("scene", "mp", "tenantId", 2), request);
        assertEquals(200, r.getCode());
        assertEquals("https://open.weixin.qq.com/x", r.getData().get("authorizeUrl"));
        verify(service).createLoginAuthorize("mp", 2L);
    }

    @Test
    @DisplayName("POST /login 成功：返回登录数据并按开关记录登录日志")
    void loginSuccessRecordsLog() {
        when(seedProperties.isRecordLoginLog()).thenReturn(true);
        Map<String, Object> user = Map.of("id", 100L, "username", "wxabc", "tenantId", 2L);
        when(service.login("mp", "code", "state")).thenReturn(Map.of("token", "abcdefghijklmnop", "user", user));

        Result<Map<String, Object>> r = api.login(Map.of("scene", "mp", "code", "code", "state", "state"), request);

        assertEquals(200, r.getCode());
        assertEquals("abcdefghijklmnop", r.getData().get("token"));
        verify(loginLogService).recordLogin(eq(100L), eq("wxabc"), any(), isNull(), eq("success"), isNull(),
                eq("abcdefghijkl"), eq(2L));
    }

    @Test
    @DisplayName("POST /login 失败：记录失败日志并原样抛出业务异常")
    void loginFailureRecordsLog() {
        when(seedProperties.isRecordLoginLog()).thenReturn(true);
        when(service.login("mp", "bad", "state")).thenThrow(new BusinessException(400, "微信授权失败，请重试"));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> api.login(Map.of("scene", "mp", "code", "bad", "state", "state"), request));

        assertEquals(400, ex.getCode());
        verify(loginLogService).recordLogin(isNull(), eq("wechat"), any(), isNull(), eq("fail"),
                eq("微信授权失败，请重试"), isNull(), eq(1L));
    }

    @Test
    @DisplayName("POST /login 未绑定返回 needRegister：不写成功登录日志")
    void loginNeedRegisterDoesNotLogSuccess() {
        when(seedProperties.isRecordLoginLog()).thenReturn(true);
        when(service.login("mp", "code", "state")).thenReturn(Map.of("needRegister", true, "registerTicket", "rt-1"));

        Result<Map<String, Object>> r = api.login(Map.of("scene", "mp", "code", "code", "state", "state"), request);

        assertEquals(true, r.getData().get("needRegister"));
        verifyNoInteractions(loginLogService);
    }

    @Test
    @DisplayName("POST /register：未开启登录日志时透传服务结果且不写日志")
    void registerDelegates() {
        when(seedProperties.isRecordLoginLog()).thenReturn(false);
        when(service.register("rt-1", true, true)).thenReturn(Map.of("token", "JWT"));

        Result<Map<String, Object>> r = api.register(
                Map.of("registerTicket", "rt-1", "acceptTerms", true, "acceptPrivacy", true), request);

        assertEquals("JWT", r.getData().get("token"));
        verifyNoInteractions(loginLogService);
    }
}
