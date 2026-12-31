package com.bsball.core;

import com.bsball.model.entity.SysApi;
import com.bsball.model.entity.SysMenu;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

@DisplayName("InitDataRunner：用户行为分析权限口径（仅超管）")
class InitDataRunnerAnalyticsPermissionTest {

    private static SysApi api(String path) {
        SysApi a = new SysApi();
        a.setPath(path);
        a.setMethod("GET");
        return a;
    }

    private static SysMenu menu(long id, long parentId, String path) {
        SysMenu m = new SysMenu();
        m.setId(id);
        m.setParentId(parentId);
        m.setPath(path);
        return m;
    }

    @Test
    @DisplayName("行为分析四个接口均不对租户管理员开放")
    void analyticsApisDeniedForTenantAdmin() {
        assertFalse(InitDataRunner.isApiAllowedForTenantAdmin(api("/sys/analytics/overview")));
        assertFalse(InitDataRunner.isApiAllowedForTenantAdmin(api("/sys/analytics/pages")));
        assertFalse(InitDataRunner.isApiAllowedForTenantAdmin(api("/sys/analytics/features")));
        assertFalse(InitDataRunner.isApiAllowedForTenantAdmin(api("/sys/analytics/flows")));
    }

    @Test
    @DisplayName("既有门户访问统计接口仍对租户管理员开放（回归）")
    void existingPortalVisitStillAllowed() {
        assertTrue(InitDataRunner.isApiAllowedForTenantAdmin(api("/sys/portal-visit/summary")));
    }

    @Test
    @DisplayName("租户管理员默认菜单集合不含用户行为分析，仍含门户访问打点")
    void tenantAdminDefaultMenusExcludeAnalyticsMenu() {
        SysMenu monitorRoot = menu(3L, 0L, "/monitor");
        SysMenu behavior = menu(101L, 3L, "/admin/monitor/user-behavior");
        SysMenu visitHit = menu(102L, 3L, "/admin/monitor/portal-visit-hit");

        Set<Long> ids = InitDataRunner.collectTenantAdminDefaultMenuIds(List.of(monitorRoot, behavior, visitHit));

        assertFalse(ids.contains(101L));
        assertTrue(ids.contains(102L));
    }
}
