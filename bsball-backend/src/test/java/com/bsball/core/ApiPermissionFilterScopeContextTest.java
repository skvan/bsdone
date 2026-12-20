/*
 * PR #813 评审 Blocker 1：X-Scope-Context: manage 头的 filter 层收口单元测试。
 *
 * 背景：修复前 ApiPermissionFilter 对含匿名在内的任意请求按 X-Scope-Context: manage 头
 * setManage(true)，匿名可伪造该头进入 manage 口径，绕过门户收口读私人赛事参赛队列表与比赛列表。
 * 收口语义（filter 层最小改动）：
 *   - 仅已认证（userId != null）请求信任该头；匿名（userId == null）一律门户语义（宽读公开数据）；
 *   - 受限登录身份的域内判定由服务层可见域校验兜底（EventRegistrationService.listEventTeams
 *     与 EventService.get 同款，见 EventRegistrationServiceTest）；
 *   - 合法管理员（已认证）带该头仍进入 manage 口径，管理端功能不受影响。
 *
 * 范式：filter 级 mock 装配（不启动 Spring 容器，参考 ApiPermissionFilterTenantRejectHeaderTest）；
 * manage 语义为 ThreadLocal，doFilter 的 finally 会 clear，故经 AtomicBoolean 在链内捕获断言。
 */
package com.bsball.core;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.when;

import com.bsball.config.TenantProperties;
import com.bsball.service.AccountScopeService;
import com.bsball.service.ApiPermissionService;
import com.bsball.service.JwtService;
import com.bsball.service.TenantAccessGuard;
import com.bsball.service.TenantResolutionService;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.util.concurrent.atomic.AtomicBoolean;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

@ExtendWith(MockitoExtension.class)
@DisplayName("ApiPermissionFilter：X-Scope-Context: manage 头仅对已认证请求生效（PR #813 Blocker 1）")
class ApiPermissionFilterScopeContextTest {

    private static final String MANAGE_URI = "/api/game/list";

    @Mock
    private ApiPermissionService apiPermissionService;

    @Mock
    private JwtService jwtService;

    @Mock
    private TenantProperties tenantProperties;

    @Mock
    private TenantResolutionService tenantResolutionService;

    @Mock
    private AccountScopeService accountScopeService;

    @Mock
    private TenantAccessGuard tenantAccessGuard;

    @Mock
    private HttpServletRequest request;

    @Mock
    private HttpServletResponse response;

    private ApiPermissionFilter filter;

    @BeforeEach
    void setUp() {
        ResolvedTenantHolder.clear();
        CurrentUserHolder.clear();
        ScopeContextHolder.clear();
        filter = new ApiPermissionFilter(apiPermissionService, new ObjectMapper(), jwtService, tenantProperties,
                tenantResolutionService, accountScopeService, tenantAccessGuard);
        // @Value 注入字段在手工构造时为空，显式开启门禁；contextPath 留空即根路径。
        ReflectionTestUtils.setField(filter, "enabled", true);
    }

    @AfterEach
    void tearDown() {
        ResolvedTenantHolder.clear();
        CurrentUserHolder.clear();
        ScopeContextHolder.clear();
    }

    @Test
    @DisplayName("负向：匿名 + 伪造 X-Scope-Context: manage → 不进 manage 口径，仍按门户语义放行")
    void anonymous_forgedManageHeader_staysPortalSemantics() throws Exception {
        // 匿名请求（无 userId / 无 rejectMessage）→ rejectAsUnauthorized=false，进入门禁链。
        when(jwtService.authenticateBearerToken(any())).thenReturn(new JwtService.TokenAuth(null, null, null, null));
        lenient().when(request.getHeader("Authorization")).thenReturn(null);
        lenient().when(request.getHeader("X-Tenant-Code")).thenReturn(null);
        lenient().when(request.getHeader("X-Tenant-Id")).thenReturn(null);
        lenient().when(request.getHeader("X-Scope-Context")).thenReturn("manage");
        when(request.getMethod()).thenReturn("GET");
        when(request.getRequestURI()).thenReturn(MANAGE_URI);
        when(tenantResolutionService.resolve(any())).thenReturn(null);
        when(tenantResolutionService.resolveFromRefererHeader(any())).thenReturn(null);
        when(tenantProperties.getDefaultId()).thenReturn(1L);
        // 访客放行接口：匿名走到链尾。
        when(apiPermissionService.isGuestAllowed(any(), anyString())).thenReturn(true);

        AtomicBoolean entered = new AtomicBoolean(false);
        AtomicBoolean manage = new AtomicBoolean(true);
        filter.doFilter(request, response, (req, res) -> {
            entered.set(true);
            manage.set(ScopeContextHolder.isManage());
        });

        assertTrue(entered.get(), "访客放行接口应放行进入过滤器链");
        assertFalse(manage.get(), "匿名 + 伪造 manage 头不得进入 manage 口径（防读私人赛事参赛队/比赛列表）");
    }

    @Test
    @DisplayName("正向：已认证 + X-Scope-Context: manage → 进入 manage 口径（合法管理员不受影响）")
    void authenticated_withManageHeader_manageSemantics() throws Exception {
        when(jwtService.authenticateBearerToken(any())).thenReturn(new JwtService.TokenAuth(5L, 1L, null, null));
        lenient().when(request.getHeader("Authorization")).thenReturn("Bearer valid-token");
        lenient().when(request.getHeader("X-Tenant-Code")).thenReturn(null);
        lenient().when(request.getHeader("X-Tenant-Id")).thenReturn(null);
        lenient().when(request.getHeader("X-Scope-Context")).thenReturn("manage");
        when(request.getMethod()).thenReturn("GET");
        when(request.getRequestURI()).thenReturn(MANAGE_URI);
        when(tenantResolutionService.resolve(any())).thenReturn(null);
        when(tenantResolutionService.resolveFromRefererHeader(any())).thenReturn(null);
        when(apiPermissionService.isSuperAdmin(5L)).thenReturn(false);
        when(tenantAccessGuard.isActive(1L)).thenReturn(true);
        when(apiPermissionService.isGuestAllowed(any(), anyString())).thenReturn(true);
        when(apiPermissionService.canUserAccessApi(eq(5L), any(), anyString())).thenReturn(true);

        AtomicBoolean entered = new AtomicBoolean(false);
        AtomicBoolean manage = new AtomicBoolean(false);
        filter.doFilter(request, response, (req, res) -> {
            entered.set(true);
            manage.set(ScopeContextHolder.isManage());
        });

        assertTrue(entered.get(), "已认证且有接口权限应放行进入过滤器链");
        assertTrue(manage.get(), "已认证请求带 manage 头应进入 manage 口径（管理端语义保留）");
    }

    @Test
    @DisplayName("回归：已认证但未带 manage 头 → 门户语义（行为不变）")
    void authenticated_withoutHeader_portalSemantics() throws Exception {
        when(jwtService.authenticateBearerToken(any())).thenReturn(new JwtService.TokenAuth(5L, 1L, null, null));
        lenient().when(request.getHeader("Authorization")).thenReturn("Bearer valid-token");
        lenient().when(request.getHeader("X-Tenant-Code")).thenReturn(null);
        lenient().when(request.getHeader("X-Tenant-Id")).thenReturn(null);
        lenient().when(request.getHeader("X-Scope-Context")).thenReturn(null);
        when(request.getMethod()).thenReturn("GET");
        when(request.getRequestURI()).thenReturn(MANAGE_URI);
        when(tenantResolutionService.resolve(any())).thenReturn(null);
        when(tenantResolutionService.resolveFromRefererHeader(any())).thenReturn(null);
        when(apiPermissionService.isSuperAdmin(5L)).thenReturn(false);
        when(tenantAccessGuard.isActive(1L)).thenReturn(true);
        when(apiPermissionService.isGuestAllowed(any(), anyString())).thenReturn(true);
        when(apiPermissionService.canUserAccessApi(eq(5L), any(), anyString())).thenReturn(true);

        AtomicBoolean entered = new AtomicBoolean(false);
        AtomicBoolean manage = new AtomicBoolean(true);
        filter.doFilter(request, response, (req, res) -> {
            entered.set(true);
            manage.set(ScopeContextHolder.isManage());
        });

        assertTrue(entered.get(), "已认证且有接口权限应放行进入过滤器链");
        assertFalse(manage.get(), "未带 manage 头应为门户语义");
    }
}
