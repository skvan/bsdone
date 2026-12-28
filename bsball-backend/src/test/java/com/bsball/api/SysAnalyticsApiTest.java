package com.bsball.api;

import com.bsball.common.Result;
import com.bsball.core.CurrentUserHolder;
import com.bsball.service.ApiPermissionService;
import com.bsball.service.PortalAnalyticsService;
import java.time.LocalDate;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@DisplayName("SysAnalyticsApi：超管专属守卫")
class SysAnalyticsApiTest {

    @Mock
    PortalAnalyticsService service;
    @Mock
    ApiPermissionService apiPermissionService;

    SysAnalyticsApi api;

    @BeforeEach
    void setUp() {
        api = new SysAnalyticsApi(service, apiPermissionService);
    }

    @AfterEach
    void tearDown() {
        CurrentUserHolder.clear();
    }

    @Test
    @DisplayName("未登录 → 401 且不调用服务/权限")
    void unauthenticated_returns401() {
        Result<?> r = api.overview(null, null, null, null);
        assertEquals(401, r.getCode());
        verifyNoInteractions(service, apiPermissionService);
    }

    @Test
    @DisplayName("非超管 → 四个端点均 403 且不调用聚合服务")
    void notSuperAdmin_returns403() {
        CurrentUserHolder.set(5L, 7L);
        when(apiPermissionService.isSuperAdmin(5L)).thenReturn(false);

        assertEquals(403, api.overview(null, null, 3L, "portal").getCode());
        assertEquals(403, api.pages(null, null, null, null, null, null).getCode());
        assertEquals(403, api.features(null, null, null, null).getCode());
        assertEquals(403, api.flows(null, null, null, null).getCode());
        verifyNoInteractions(service);
    }

    @Test
    @DisplayName("超管 → 透传参数、租户 ID 归一（null/负值→0）并返回 200")
    void superAdmin_passesThrough() {
        CurrentUserHolder.set(1L, 0L);
        when(apiPermissionService.isSuperAdmin(1L)).thenReturn(true);
        LocalDate from = LocalDate.of(2026, 12, 1);
        LocalDate to = LocalDate.of(2026, 12, 14);

        assertEquals(200, api.overview(from, to, 3L, "member").getCode());
        verify(service).overview(from, to, 3L, "member");

        assertEquals(200, api.pages(from, to, null, null, "uv", 10).getCode());
        verify(service).pages(from, to, 0L, null, "uv", 10);

        assertEquals(200, api.features(from, to, -1L, "").getCode());
        verify(service).features(from, to, 0L, "");

        assertEquals(200, api.flows(from, to, 0L, "portal").getCode());
        verify(service).flows(from, to, 0L, "portal");
    }
}
