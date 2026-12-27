package com.bsball.api;

import com.bsball.common.Result;
import com.bsball.exception.UnauthorizedException;
import com.bsball.service.JwtService;
import com.bsball.service.wechat.WechatOAuthService;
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
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@DisplayName("AccountWechatApi：绑定状态/绑定授权/绑定/解绑")
class AccountWechatApiTest {

    @Mock
    WechatOAuthService service;
    @Mock
    JwtService jwtService;

    AccountWechatApi api;

    @BeforeEach
    void setUp() {
        api = new AccountWechatApi(service, jwtService);
    }

    @Test
    @DisplayName("映射守卫：/account/wechat 下 GET、bind/authorize、bind、unbind 均已映射")
    void mappings() throws Exception {
        RequestMapping root = AccountWechatApi.class.getAnnotation(RequestMapping.class);
        assertEquals("/account/wechat", root.value()[0]);
        Method status = AccountWechatApi.class.getMethod("status", String.class);
        GetMapping gm = status.getAnnotation(GetMapping.class);
        assertTrue(gm != null && (gm.value().length == 0 || Arrays.asList(gm.value()).contains("")));
        assertPost("bindAuthorize", "/bind/authorize");
        assertPost("bind", "/bind");
        assertPost("unbind", "/unbind");
    }

    private void assertPost(String name, String path) throws Exception {
        Method m = Arrays.stream(AccountWechatApi.class.getMethods()).filter(x -> x.getName().equals(name)).findFirst().orElseThrow();
        PostMapping pm = m.getAnnotation(PostMapping.class);
        assertTrue(pm != null && Arrays.asList(pm.value()).contains(path), "POST " + path);
    }

    @Test
    @DisplayName("GET /account/wechat：鉴权后返回当前用户绑定状态")
    void status() {
        when(jwtService.parseUserId("tok")).thenReturn(100L);
        when(service.bindStatus(100L)).thenReturn(Map.of("bound", false));
        Result<Map<String, Object>> r = api.status("Bearer tok");
        assertEquals(200, r.getCode());
        assertEquals(false, r.getData().get("bound"));
    }

    @Test
    @DisplayName("未携带/无效 token → 401 且不调用服务")
    void unauthorized() {
        when(jwtService.parseUserId(null)).thenReturn(null);
        assertThrows(UnauthorizedException.class, () -> api.status(null));
        verifyNoInteractions(service);
    }

    @Test
    @DisplayName("POST /account/wechat/bind/authorize：按当前用户生成绑定授权参数")
    void bindAuthorize() {
        when(jwtService.parseUserId("tok")).thenReturn(100L);
        when(service.createBindAuthorize(100L, null, "web")).thenReturn(Map.of("authorizeUrl", "https://open.weixin.qq.com/qr"));
        Result<Map<String, Object>> r = api.bindAuthorize("Bearer tok", Map.of("scene", "web"));
        assertEquals("https://open.weixin.qq.com/qr", r.getData().get("authorizeUrl"));
        verify(service).createBindAuthorize(100L, null, "web");
    }

    @Test
    @DisplayName("POST /account/wechat/bind：透传 scene/code/state 给当前用户绑定")
    void bind() {
        when(jwtService.parseUserId("tok")).thenReturn(100L);
        when(service.bind(100L, "mp", "code", "state")).thenReturn(Map.of("bound", true));
        Result<Map<String, Object>> r = api.bind("Bearer tok",
                Map.of("scene", "mp", "code", "code", "state", "state"));
        assertEquals(true, r.getData().get("bound"));
        verify(service).bind(100L, "mp", "code", "state");
    }

    @Test
    @DisplayName("POST /account/wechat/unbind：解绑当前用户微信")
    void unbind() {
        when(jwtService.parseUserId("tok")).thenReturn(100L);
        when(service.unbind(100L)).thenReturn(Map.of("bound", false));
        Result<Map<String, Object>> r = api.unbind("Bearer tok");
        assertEquals(false, r.getData().get("bound"));
        verify(service).unbind(100L);
    }
}
