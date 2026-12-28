/*
 * Decompiled with CFR 0.152.
 * 
 * Could not load the following classes:
 *  com.bsball.config.InitSeedProperties
 *  com.bsball.config.TenantProperties
 *  com.bsball.core.InitDataRunner
 *  com.bsball.core.InitDataRunner$PortalRole
 *  com.bsball.core.InitDataRunner$ApiDef
 *  com.bsball.core.InitDataRunner$ButtonSeed
 *  com.bsball.model.entity.BaseEntity
 *  com.bsball.model.entity.Stadium
 *  com.bsball.model.entity.SysApi
 *  com.bsball.model.entity.SysConfig
 *  com.bsball.model.entity.SysDictData
 *  com.bsball.model.entity.SysDictType
 *  com.bsball.model.entity.SysMenu
 *  com.bsball.model.entity.SysMenuApi
 *  com.bsball.model.entity.SysRole
 *  com.bsball.model.entity.SysRoleApi
 *  com.bsball.model.entity.SysRoleMenu
 *  com.bsball.model.entity.SysUser
 *  com.bsball.model.entity.SysUserRole
 *  com.bsball.model.enums.RoofType
 *  com.bsball.model.enums.StadiumLevel
 *  com.bsball.model.enums.StadiumOperatingStatus
 *  com.bsball.model.enums.TurfType
 *  com.bsball.repository.StadiumRepository
 *  com.bsball.repository.SysApiRepository
 *  com.bsball.repository.SysConfigRepository
 *  com.bsball.repository.SysDictDataRepository
 *  com.bsball.repository.SysDictTypeRepository
 *  com.bsball.repository.SysMenuApiRepository
 *  com.bsball.repository.SysMenuRepository
 *  com.bsball.repository.SysRoleApiRepository
 *  com.bsball.repository.SysRoleMenuRepository
 *  com.bsball.repository.SysRoleRepository
 *  com.bsball.repository.SysUserRepository
 *  com.bsball.repository.SysUserRoleRepository
 *  com.bsball.utils.PasswordEncoder
 *  lombok.Generated
 *  org.locationtech.jts.geom.Coordinate
 *  org.locationtech.jts.geom.GeometryFactory
 *  org.locationtech.jts.geom.Point
 *  org.locationtech.jts.geom.PrecisionModel
 *  org.slf4j.Logger
 *  org.slf4j.LoggerFactory
 *  org.springframework.boot.CommandLineRunner
 *  org.springframework.core.annotation.Order
 *  org.springframework.stereotype.Component
 *  org.springframework.transaction.annotation.Transactional
 */
package com.bsball.core;

import com.bsball.config.InitSeedProperties;
import com.bsball.config.TenantProperties;
import com.bsball.core.InitDataRunner;
import com.bsball.model.entity.BaseEntity;
import com.bsball.model.entity.Stadium;
import com.bsball.model.entity.SysApi;
import com.bsball.model.entity.SysConfig;
import com.bsball.model.entity.SysDictData;
import com.bsball.model.entity.SysDictType;
import com.bsball.model.entity.SysMenu;
import com.bsball.model.entity.SysMenuApi;
import com.bsball.model.entity.SysRole;
import com.bsball.model.entity.SysRoleApi;
import com.bsball.model.entity.SysRoleMenu;
import com.bsball.model.entity.SysUser;
import com.bsball.model.entity.SysUserRole;
import com.bsball.model.enums.RoofType;
import com.bsball.model.enums.StadiumLevel;
import com.bsball.model.enums.StadiumOperatingStatus;
import com.bsball.model.enums.TurfType;
import com.bsball.repository.StadiumRepository;
import com.bsball.repository.SysApiRepository;
import com.bsball.repository.SysConfigRepository;
import com.bsball.repository.SysDictDataRepository;
import com.bsball.repository.SysDictTypeRepository;
import com.bsball.repository.SysMenuApiRepository;
import com.bsball.repository.SysMenuRepository;
import com.bsball.repository.SysRoleApiRepository;
import com.bsball.repository.SysRoleMenuRepository;
import com.bsball.repository.SysRoleRepository;
import com.bsball.repository.SysUserRepository;
import com.bsball.repository.SysUserRoleRepository;
import com.bsball.utils.PasswordEncoder;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Predicate;
import java.util.stream.Collectors;
import lombok.Generated;
import org.locationtech.jts.geom.Coordinate;
import org.locationtech.jts.geom.GeometryFactory;
import org.locationtech.jts.geom.Point;
import org.locationtech.jts.geom.PrecisionModel;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/*
 * Exception performing whole class analysis ignored.
 */
@Component
@Order(value=2)
public class InitDataRunner
implements CommandLineRunner {
    @Generated
    private static final Logger log = LoggerFactory.getLogger(InitDataRunner.class);
    private static final GeometryFactory GEOM_4326 = new GeometryFactory(new PrecisionModel(), 4326);
    private final SysMenuRepository sysMenuRepository;
    private final SysApiRepository sysApiRepository;
    private final SysDictTypeRepository sysDictTypeRepository;
    private final SysDictDataRepository sysDictDataRepository;
    private final SysConfigRepository sysConfigRepository;
    private final SysRoleRepository sysRoleRepository;
    private final SysUserRepository sysUserRepository;
    private final SysRoleMenuRepository sysRoleMenuRepository;
    private final SysRoleApiRepository sysRoleApiRepository;
    private final SysUserRoleRepository sysUserRoleRepository;
    private final StadiumRepository stadiumRepository;
    private final TenantProperties tenantProperties;
    private final InitSeedProperties initSeedProperties;
    private final SysMenuApiRepository sysMenuApiRepository;

    /* 账号权限重构（批次 7 / #154）：门户角色「预设集」单一来源——菜单路径 + 按钮权限清单。
     * 补绑（ensurePortalRoleBindingsIfNeeded）与收敛（ensurePortalRolesPruneExtraMenusIfNeeded）共用，杜绝第二套口径。 */
    private static final List<String> PORTAL_TEAM_MANAGER_MENU_PATHS = List.of("/business", "/admin/teams", "/admin/players", "/admin/player-claims", "/admin/lineup-templates", "/admin/events");
    private static final List<String> PORTAL_TEAM_MANAGER_PERMISSIONS = List.of("business:team:create", "business:team:edit", "business:team:managePlayers", "business:player:import", "business:lineup-template:manage", "business:player:create", "business:player:removeFromTeam", "business:team:dissolve", "business:claim:review", "business:team:eventRegistration", "business:team:invitePlayer", "business:team:inviteRevoke", "business:game:saveResult", "business:game:record");
    private static final List<String> PORTAL_LEAGUE_ORGANIZER_MENU_PATHS = List.of("/business", "/admin/teams", "/admin/players", "/admin/player-claims", "/admin/lineup-templates", "/admin/leagues", "/admin/events");
    private static final List<String> PORTAL_LEAGUE_ORGANIZER_PERMISSIONS = List.of("business:team:create", "business:team:edit", "business:team:managePlayers", "business:player:import", "business:team:batchCreate", "business:lineup-template:manage", "business:event:create", "business:event:edit", "business:event:delete", "business:event:games", "business:event:bracket", "business:game:import", "business:game:create", "business:game:edit", "business:game:delete", "business:game:export", "business:game:saveResult", "business:game:collage", "business:game:record", "business:player:create", "business:player:removeFromTeam", "business:team:dissolve", "business:team:managers", "business:league:apply", "business:league:dissolve", "business:claim:review", "business:event:teams", "business:team:eventRegistration", "business:team:invitePlayer", "business:team:inviteRevoke");

    @Transactional
    public void run(String ... args) {
        try {
            if (this.sysMenuRepository.count() == 0L) {
                log.info("\u521d\u59cb\u5316\u79cd\u5b50\u79df\u6237 ID\uff1a{}\uff08app.init.seed-tenant-id=0 \u65f6\u8868\u793a\u4f7f\u7528 app.tenant.default-id={}\uff09", (Object)this.resolveSeedTenantId(), (Object)this.tenantProperties.getDefaultId());
                long adminId = this.createAdminUserAndReturnId();
                this.seedMenus(adminId);
                this.seedApis(adminId);
                this.ensurePortalProvisionApisIfNeeded();
                this.ensurePlatformAssetApisIfNeeded();
                // 批次 4b Task 4b-4：平台资产页菜单种子（首装分支，与既有 ensure 并列）
                this.ensurePlatformAssetMenuIfNeeded();
                // 用户行为分析（2026-12-28）：端点与菜单种子（超管专属；幂等判存）
                this.ensureUserBehaviorAnalyticsApisIfNeeded();
                this.ensureUserBehaviorAnalyticsMenuIfNeeded();
                this.ensureBatchAndTenantRoleConfigApisIfNeeded();
                this.ensurePlayerClaimReleaseApiIfNeeded();
                this.ensurePortalLeagueCreateApiIfNeeded();
                // 建盟链路批次③：球队负责人管理端点先于按钮种子注册（menu_api 绑定可解析）
                this.ensureTeamManagerApisIfNeeded();
                // 球员移除/恢复端点先于按钮种子注册（menu_api 绑定可解析）
                this.ensurePlayerRemoveRestoreApisIfNeeded();
                // 电子秩序册（Issue #310）：端点先于按钮种子注册（menu_api 绑定可解析）
                this.ensureEventOrderBookApisIfNeeded();
                // 联赛特殊规则（Issue #275）：端点先于按钮种子注册（menu_api 绑定可解析）
                this.ensureLeagueSpecialRuleApisIfNeeded();
                this.ensureMenuDirectoryTypesAndDefaultButtons();
                this.seedDict(adminId);
                this.seedConfig(adminId);
                this.seedAdminRoleAndBindUser(adminId);
                this.ensurePortalRolesIfNeeded(adminId);
                this.ensurePortalRoleBindingsIfNeeded(adminId);
                // 球员删除权收窄（2026-10-09）：回收受限角色历史遗留的球员删除 role_api 绑定
                this.ensurePortalRolesRevokePlayerDeleteApisIfNeeded();
                // 批次 4b Task 4b-2：首装分支对称兜底（无 tenant_admin 角色时为安全 no-op）
                this.ensureTenantAdminRoleRebindsDefaultMenusIfNeeded();
                if (this.initSeedProperties.isSeedDefaultStadiums()) {
                    this.ensureDefaultStadiumsIfEmpty(adminId);
                }
                log.info("\u521d\u59cb\u5316\u6570\u636e\u5b8c\u6210\uff1a\u83dc\u5355\u3001API\u3001\u5b57\u5178\u3001\u914d\u7f6e\u3001\u89d2\u8272\u6743\u9650{}\uff0c\u9ed8\u8ba4\u7528\u6237 admin / admin@123", (Object)(this.initSeedProperties.isSeedDefaultStadiums() ? "\u3001\u9ed8\u8ba4\u7403\u573a" : ""));
            } else {
                this.ensureAdminUserIfNeeded();
                this.ensureHistoryRecordMenuIfNeeded();
                this.ensureHighlightMomentMenuIfNeeded();
                this.ensureArticleMenuIfNeeded();
                this.ensureStadiumMenuIfNeeded();
                this.ensurePublicViewCountConfigIfNeeded();
                this.ensurePortalDevtoolsGuardConfigIfNeeded();
                this.ensurePortalMonitorMenusAndApisIfNeeded();
                this.ensureIpAccessPolicyMenuAndApisIfNeeded();
                this.ensureIpLocationGeoMenuAndApisIfNeeded();
                this.ensureLoginAndOperationLogsUnderMonitorIfNeeded();
                this.ensureTenantManagementMenusIfNeeded();
                this.ensureTenantApisIfNeeded();
                this.ensureMediaIconGalleryMenusAndApisIfNeeded();
                this.ensureLineupTemplateMenuIfNeeded();
                this.ensurePlayerClaimMenuIfNeeded();
                // 用户行为分析（2026-12-28）：端点与菜单种子（超管专属；先于 admin 角色全量补绑注册，幂等判存）
                this.ensureUserBehaviorAnalyticsApisIfNeeded();
                this.ensureUserBehaviorAnalyticsMenuIfNeeded();
                // 建盟链路批次③：球队负责人管理端点先于按钮种子注册（menu_api 绑定可解析）
                this.ensureTeamManagerApisIfNeeded();
                // 球员移除/恢复端点先于按钮种子注册（menu_api 绑定可解析）
                this.ensurePlayerRemoveRestoreApisIfNeeded();
                // 电子秩序册（Issue #310）：端点先于按钮种子注册（menu_api 绑定可解析）
                this.ensureEventOrderBookApisIfNeeded();
                // 联赛特殊规则（Issue #275）：端点先于按钮种子注册（menu_api 绑定可解析）
                this.ensureLeagueSpecialRuleApisIfNeeded();
                // 任务 #36/#37：功能授权与 MY TEAM 端点须先于角色自动补绑（admin/tenant_admin/门户角色）
                this.ensureUserFeatureGrantApisIfNeeded();
                this.ensureTeamPlayerStatsApiIfNeeded();
                this.ensureMenuDirectoryTypesAndDefaultButtons();
                this.ensurePortalProvisionApisIfNeeded();
                this.ensureAdminRoleBindsAllMenusIfNeeded();
                this.ensureAdminRoleBindsAllApisIfNeeded();
                this.ensureTenantAdminRoleIfNeeded();
                this.ensureTenantAdminRoleExcludesBusinessDeleteButtons();
                // 批次 4b Task 4b-2：升级分支在排除 delete 后补绑默认菜单（修复升级后新按钮不可见）
                this.ensureTenantAdminRoleRebindsDefaultMenusIfNeeded();
                this.ensurePlatformAssetApisIfNeeded();
                // 批次 4b Task 4b-4：平台资产页菜单种子（升级分支，靠近端点 ensure）
                this.ensurePlatformAssetMenuIfNeeded();
                this.ensureBatchAndTenantRoleConfigApisIfNeeded();
                this.ensurePlayerClaimReleaseApiIfNeeded();
                this.ensurePortalLeagueCreateApiIfNeeded();
                this.ensureTenantAdminRoleBindsAllowedApisIfNeeded();
                long opIdForRoles = this.sysUserRepository.findByUsernameAndDeletedAtIsNull("admin").map(BaseEntity::getId).orElse(1L);
                this.ensurePortalRolesIfNeeded(opIdForRoles);
                // 批次 7 / #154：升级分支先收敛历史超集、再补绑预设（双保险，确保刚补的不会被删）
                this.ensurePortalRolesPruneExtraMenusIfNeeded();
                this.ensurePortalRoleBindingsIfNeeded(opIdForRoles);
                // 球员删除权收窄（2026-10-09）：回收受限角色历史遗留的球员删除 role_api 绑定
                this.ensurePortalRolesRevokePlayerDeleteApisIfNeeded();
                long operatorId = this.sysUserRepository.findByUsernameAndDeletedAtIsNull("admin").map(BaseEntity::getId).orElse(1L);
                if (this.initSeedProperties.isSeedDefaultStadiums()) {
                    this.ensureDefaultStadiumsIfEmpty(operatorId);
                }
            }
        }
        catch (Exception e) {
            log.warn("\u521d\u59cb\u5316\u6570\u636e\u5931\u8d25: {}", (Object)e.getMessage());
        }
    }

    private long resolveSeedTenantId() {
        long x = this.initSeedProperties.getSeedTenantId();
        return x > 0L ? x : this.tenantProperties.getDefaultId();
    }

    private long createAdminUserAndReturnId() {
        SysUser admin = new SysUser();
        admin.setUsername("admin");
        admin.setNickname("\u7ba1\u7406\u5458");
        admin.setPassword(PasswordEncoder.encode((CharSequence)"admin@123"));
        admin.setStatus(Integer.valueOf(1));
        admin = (SysUser)this.sysUserRepository.save(admin);
        long adminId = admin.getId();
        admin.setCreatedBy(Long.valueOf(adminId));
        admin.setUpdatedBy(Long.valueOf(adminId));
        this.sysUserRepository.save(admin);
        return adminId;
    }

    private void ensureAdminUserIfNeeded() {
        if (this.sysUserRepository.count() > 0L) {
            return;
        }
        SysRole adminRole = this.sysRoleRepository.findByTenantIdIsNullAndCode("admin").orElse(null);
        if (adminRole == null) {
            adminRole = new SysRole();
            adminRole.setName("\u8d85\u7ea7\u7ba1\u7406\u5458");
            adminRole.setCode("admin");
            adminRole.setStatus(Integer.valueOf(1));
            adminRole.setSort(Integer.valueOf(0));
            adminRole = (SysRole)this.sysRoleRepository.save(adminRole);
            List<SysMenu> menus = this.sysMenuRepository.findAll();
            for (SysMenu m : menus) {
                SysRoleMenu rm = new SysRoleMenu();
                rm.setRoleId(adminRole.getId());
                rm.setMenuId(m.getId());
                this.sysRoleMenuRepository.save(rm);
            }
            List<SysApi> apis = this.sysApiRepository.findAll();
            for (SysApi a : apis) {
                SysRoleApi ra = new SysRoleApi();
                ra.setRoleId(adminRole.getId());
                ra.setApiId(a.getId());
                this.sysRoleApiRepository.save(ra);
            }
        }
        SysUser admin = new SysUser();
        admin.setUsername("admin");
        admin.setNickname("\u7ba1\u7406\u5458");
        admin.setPassword(PasswordEncoder.encode((CharSequence)"admin@123"));
        admin.setStatus(Integer.valueOf(1));
        admin = (SysUser)this.sysUserRepository.save(admin);
        long adminId = admin.getId();
        admin.setCreatedBy(Long.valueOf(adminId));
        admin.setUpdatedBy(Long.valueOf(adminId));
        this.sysUserRepository.save(admin);
        if (adminRole != null) {
            adminRole.setCreatedBy(Long.valueOf(adminId));
            adminRole.setUpdatedBy(Long.valueOf(adminId));
            this.sysRoleRepository.save(adminRole);
        }
        SysUserRole ur = new SysUserRole();
        ur.setUserId(admin.getId());
        ur.setRoleId(adminRole.getId());
        this.sysUserRoleRepository.save(ur);
        log.info("\u5df2\u521d\u59cb\u5316\u9ed8\u8ba4\u7528\u6237: admin / admin@123\uff08\u5bc6\u7801\u5df2\u52a0\u5bc6\uff09");
    }

    private void ensurePublicViewCountConfigIfNeeded() {
        long tid = this.resolveSeedTenantId();
        if (this.sysConfigRepository.findByTenantIdAndConfigKey(Long.valueOf(tid), "publicViewCount").isPresent()) {
            return;
        }
        SysConfig c = new SysConfig();
        c.setTenantId(Long.valueOf(tid));
        c.setConfigKey("publicViewCount");
        c.setConfigValue("true");
        this.sysConfigRepository.save(c);
        log.info("\u5df2\u8865\u5168\u914d\u7f6e\u9879\uff1apublicViewCount=true\uff08\u524d\u53f0\u516c\u5f00\u5c55\u793a\u6d4f\u89c8\u6b21\u6570\uff09");
    }

    private void ensurePortalDevtoolsGuardConfigIfNeeded() {
        long tid = this.resolveSeedTenantId();
        this.ensureSysConfigKeyIfAbsent(tid, "portalDevtoolsGuard", "true");
        this.ensureSysConfigKeyIfAbsent(tid, "portalDevtoolsGuardCopyrightNotice", "true");
    }

    private void ensureSysConfigKeyIfAbsent(long tenantId, String key, String value) {
        if (this.sysConfigRepository.findByTenantIdAndConfigKey(Long.valueOf(tenantId), key).isPresent()) {
            return;
        }
        SysConfig c = new SysConfig();
        c.setTenantId(Long.valueOf(tenantId));
        c.setConfigKey(key);
        c.setConfigValue(value);
        this.sysConfigRepository.save(c);
        log.info("\u5df2\u8865\u5168\u914d\u7f6e\u9879\uff1a{}={}", (Object)key, (Object)value);
    }

    private void ensurePortalMonitorMenusAndApisIfNeeded() {
        SysMenu saved;
        SysMenu m2;
        long opId = this.sysUserRepository.findByUsernameAndDeletedAtIsNull("admin").map(BaseEntity::getId).orElse(1L);
        List<ApiDef> apis = List.of(new ApiDef("/sys/portal/devtools-report/list", "GET", "\u67e5\u8be2\u95e8\u6237\u5f00\u53d1\u8005\u5de5\u5177\u6253\u5f00\u8bb0\u5f55", "\u7cfb\u7edf\u76d1\u63a7\u7ba1\u7406"), new ApiDef("/sys/portal/visit-hit/list", "GET", "\u67e5\u8be2\u95e8\u6237\u8bbf\u95ee\u6253\u70b9\u660e\u7ec6", "\u7cfb\u7edf\u76d1\u63a7\u7ba1\u7406"), new ApiDef("/sys/portal/ip-location", "GET", "IP \u5f52\u5c5e\u5730\uff08\u9ad8\u5fb7\uff09", "\u7cfb\u7edf\u76d1\u63a7\u7ba1\u7406"), new ApiDef("/sys/portal/ip-location/batch", "POST", "\u6279\u91cf IP \u5f52\u5c5e\u5730\uff08\u9ad8\u5fb7\uff09", "\u7cfb\u7edf\u76d1\u63a7\u7ba1\u7406"));
        ArrayList<SysApi> existing = new ArrayList<SysApi>(this.sysApiRepository.findAll());
        for (ApiDef a : apis) {
            boolean exists = existing.stream().anyMatch(e -> a.path.equals(e.getPath()) && a.method.equalsIgnoreCase(e.getMethod()));
            if (exists) continue;
            SysApi api = new SysApi();
            api.setPath(a.path);
            api.setMethod(a.method);
            api.setDescription(a.desc);
            api.setGroupName(a.group);
            api.setCreatedBy(Long.valueOf(opId));
            api.setUpdatedBy(Long.valueOf(opId));
            SysApi saved2 = (SysApi)this.sysApiRepository.save(api);
            existing.add(saved2);
        }
        boolean hasDevtools = this.sysMenuRepository.findAll().stream().anyMatch(m -> "/admin/monitor/portal-devtools-report".equals(m.getPath()));
        boolean hasVisit = this.sysMenuRepository.findAll().stream().anyMatch(m -> "/admin/monitor/portal-visit-hit".equals(m.getPath()));
        boolean hasFeedback = this.sysMenuRepository.findAll().stream().anyMatch(m -> "/admin/monitor/portal-feedback".equals(m.getPath()));
        if (hasDevtools && hasVisit && hasFeedback) {
            return;
        }
        List<SysMenu> all = this.sysMenuRepository.findAll();
        SysMenu monitorRoot = all.stream().filter(m -> "/monitor".equals(m.getPath()) || "\u7cfb\u7edf\u76d1\u63a7".equals(m.getTitle())).findFirst().orElse(null);
        if (monitorRoot == null) {
            return;
        }
        long createdBy = all.stream().map(BaseEntity::getCreatedBy).filter(id -> id != null && id > 0L).findFirst().orElse(1L);
        SysRole adminRole = this.sysRoleRepository.findByTenantIdIsNullAndCode("admin").orElse(null);
        if (!hasDevtools) {
            m2 = this.menu(monitorRoot.getId(), "DevTools \u4e0a\u62a5", "DevTools \u4e0a\u62a5", "/admin/monitor/portal-devtools-report", "AdminMonitorPortalDevtoolsReport", "views/admin/monitor/PortalDevtoolsReportList.vue", "Warning", 4, createdBy);
            saved = (SysMenu)this.sysMenuRepository.save(m2);
            if (adminRole != null) {
                this.bindMenuToAdminIfNeeded(adminRole.getId().longValue(), saved.getId().longValue());
            }
            log.info("\u5df2\u8865\u63d2\u83dc\u5355\uff1aDevTools \u4e0a\u62a5");
        }
        if (!hasVisit) {
            m2 = this.menu(monitorRoot.getId(), "\u95e8\u6237\u8bbf\u95ee\u6253\u70b9", "\u95e8\u6237\u8bbf\u95ee\u6253\u70b9", "/admin/monitor/portal-visit-hit", "AdminMonitorPortalVisitHit", "views/admin/monitor/PortalVisitHitList.vue", "Histogram", 5, createdBy);
            saved = (SysMenu)this.sysMenuRepository.save(m2);
            if (adminRole != null) {
                this.bindMenuToAdminIfNeeded(adminRole.getId().longValue(), saved.getId().longValue());
            }
            log.info("\u5df2\u8865\u63d2\u83dc\u5355\uff1a\u95e8\u6237\u8bbf\u95ee\u6253\u70b9");
        }
        if (!hasFeedback) {
            m2 = this.menu(monitorRoot.getId(), "\u610f\u89c1\u53cd\u9988", "\u610f\u89c1\u53cd\u9988", "/admin/monitor/portal-feedback", "AdminMonitorPortalFeedback", "views/admin/monitor/PortalFeedbackList.vue", "ChatLineRound", 6, createdBy);
            saved = (SysMenu)this.sysMenuRepository.save(m2);
            if (adminRole != null) {
                this.bindMenuToAdminIfNeeded(adminRole.getId().longValue(), saved.getId().longValue());
            }
            log.info("\u5df2\u8865\u63d2\u83dc\u5355\uff1a\u610f\u89c1\u53cd\u9988");
        }
    }

    private void ensureIpAccessPolicyMenuAndApisIfNeeded() {
        long opId = this.sysUserRepository.findByUsernameAndDeletedAtIsNull("admin").map(BaseEntity::getId).orElse(1L);
        List<ApiDef> apis = List.of(new ApiDef("/sys/ip-access-policy", "GET", "\u67e5\u8be2\u5168\u7ad9 IP \u7b56\u7565", "\u7cfb\u7edf\u76d1\u63a7\u7ba1\u7406"), new ApiDef("/sys/ip-access-policy", "PUT", "\u66f4\u65b0\u5168\u7ad9 IP \u7b56\u7565", "\u7cfb\u7edf\u76d1\u63a7\u7ba1\u7406"), new ApiDef("/sys/ip-access-rule/list", "GET", "\u67e5\u8be2\u5168\u7ad9 IP \u89c4\u5219\u5217\u8868", "\u7cfb\u7edf\u76d1\u63a7\u7ba1\u7406"), new ApiDef("/sys/ip-access-rule/create", "POST", "\u521b\u5efa\u5168\u7ad9 IP \u89c4\u5219", "\u7cfb\u7edf\u76d1\u63a7\u7ba1\u7406"), new ApiDef("/sys/ip-access-rule/update/:id", "PUT", "\u66f4\u65b0\u5168\u7ad9 IP \u89c4\u5219", "\u7cfb\u7edf\u76d1\u63a7\u7ba1\u7406"), new ApiDef("/sys/ip-access-rule/delete/:id", "DELETE", "\u5220\u9664\u5168\u7ad9 IP \u89c4\u5219", "\u7cfb\u7edf\u76d1\u63a7\u7ba1\u7406"));
        ArrayList<SysApi> existing = new ArrayList<SysApi>(this.sysApiRepository.findAll());
        for (ApiDef a : apis) {
            boolean exists = existing.stream().anyMatch(e -> a.path.equals(e.getPath()) && a.method.equalsIgnoreCase(e.getMethod()));
            if (exists) continue;
            SysApi api = new SysApi();
            api.setPath(a.path);
            api.setMethod(a.method);
            api.setDescription(a.desc);
            api.setGroupName(a.group);
            api.setCreatedBy(Long.valueOf(opId));
            api.setUpdatedBy(Long.valueOf(opId));
            SysApi saved = (SysApi)this.sysApiRepository.save(api);
            existing.add(saved);
        }
        boolean hasMenu = this.sysMenuRepository.findAll().stream().anyMatch(m -> "/admin/monitor/ip-access-policy".equals(m.getPath()));
        if (hasMenu) {
            return;
        }
        List<SysMenu> all = this.sysMenuRepository.findAll();
        SysMenu systemRoot = all.stream().filter(m -> "/system".equals(m.getPath()) || "\u7cfb\u7edf\u7ba1\u7406".equals(m.getTitle())).findFirst().orElse(null);
        if (systemRoot == null) {
            return;
        }
        long createdBy = all.stream().map(BaseEntity::getCreatedBy).filter(id -> id != null && id > 0L).findFirst().orElse(1L);
        SysRole adminRole = this.sysRoleRepository.findByTenantIdIsNullAndCode("admin").orElse(null);
        SysMenu m2 = this.menu(systemRoot.getId(), "IP\u7b56\u7565\u7ba1\u7406", "IP\u7b56\u7565\u7ba1\u7406", "/admin/monitor/ip-access-policy", "AdminMonitorIpAccessPolicy", "views/admin/monitor/IpAccessPolicy.vue", "Lock", 4, createdBy);
        SysMenu saved = (SysMenu)this.sysMenuRepository.save(m2);
        if (adminRole != null) {
            this.bindMenuToAdminIfNeeded(adminRole.getId().longValue(), saved.getId().longValue());
        }
        log.info("\u5df2\u8865\u63d2\u83dc\u5355\uff1aIP\u7b56\u7565\u7ba1\u7406");
    }

    private void ensureIpLocationGeoMenuAndApisIfNeeded() {
        long opId = this.sysUserRepository.findByUsernameAndDeletedAtIsNull("admin").map(BaseEntity::getId).orElse(1L);
        List<ApiDef> apis = List.of(new ApiDef("/sys/ip-location-cache/page", "GET", "\u5206\u9875\u67e5\u8be2 IP \u5f52\u5c5e\u5730\u7f13\u5b58", "IP\u5730\u7406\u4fe1\u606f"), new ApiDef("/sys/ip-location-cache/lbs-providers", "GET", "\u67e5\u8be2\u53ef\u9009 IP \u5f52\u5c5e\u5730\u6570\u636e\u6e90", "IP\u5730\u7406\u4fe1\u606f"), new ApiDef("/sys/ip-location-cache/refresh", "POST", "\u5f3a\u5236\u91cd\u65b0\u89e3\u6790 IP \u5e76\u5199\u56de\u7f13\u5b58", "IP\u5730\u7406\u4fe1\u606f"));
        ArrayList<SysApi> existing = new ArrayList<SysApi>(this.sysApiRepository.findAll());
        for (ApiDef a : apis) {
            boolean exists = existing.stream().anyMatch(e -> a.path.equals(e.getPath()) && a.method.equalsIgnoreCase(e.getMethod()));
            if (exists) continue;
            SysApi api = new SysApi();
            api.setPath(a.path);
            api.setMethod(a.method);
            api.setDescription(a.desc);
            api.setGroupName(a.group);
            api.setCreatedBy(Long.valueOf(opId));
            api.setUpdatedBy(Long.valueOf(opId));
            SysApi saved = (SysApi)this.sysApiRepository.save(api);
            existing.add(saved);
        }
        boolean hasMenu = this.sysMenuRepository.findAll().stream().anyMatch(m -> "/admin/ip-location-cache".equals(m.getPath()));
        if (!hasMenu) {
            List<SysMenu> all = this.sysMenuRepository.findAll();
            SysMenu systemRoot = all.stream().filter(m -> "/system".equals(m.getPath()) || "\u7cfb\u7edf\u7ba1\u7406".equals(m.getTitle())).findFirst().orElse(null);
            if (systemRoot == null) {
                return;
            }
            long createdBy = all.stream().map(BaseEntity::getCreatedBy).filter(id -> id != null && id > 0L).findFirst().orElse(1L);
            SysRole adminRole = this.sysRoleRepository.findByTenantIdIsNullAndCode("admin").orElse(null);
            SysMenu m2 = this.menu(systemRoot.getId(), "IP\u5730\u7406\u4fe1\u606f", "IP\u5730\u7406\u4fe1\u606f", "/admin/ip-location-cache", "AdminIpLocationCache", "views/admin/system/IpLocationCache.vue", "Location", 5, createdBy);
            SysMenu saved = (SysMenu)this.sysMenuRepository.save(m2);
            if (adminRole != null) {
                this.bindMenuToAdminIfNeeded(adminRole.getId().longValue(), saved.getId().longValue());
            }
            log.info("\u5df2\u8865\u63d2\u83dc\u5355\uff1aIP\u5730\u7406\u4fe1\u606f");
        }
        this.reorderSystemMenusIpGeoAfterIpPolicy();
    }

    private void reorderSystemMenusIpGeoAfterIpPolicy() {
        ArrayList<SysMenu> all = new ArrayList<>(this.sysMenuRepository.findAll());
        SysMenu systemRoot = all.stream().filter(m -> "/system".equals(m.getPath()) || "\u7cfb\u7edf\u7ba1\u7406".equals(m.getTitle())).findFirst().orElse(null);
        SysMenu ipPolicy = all.stream().filter(m -> "/admin/monitor/ip-access-policy".equals(m.getPath())).findFirst().orElse(null);
        SysMenu geo = all.stream().filter(m -> "/admin/ip-location-cache".equals(m.getPath())).findFirst().orElse(null);
        if (systemRoot == null || ipPolicy == null || geo == null) {
            return;
        }
        if (!systemRoot.getId().equals(ipPolicy.getParentId()) || !systemRoot.getId().equals(geo.getParentId())) {
            return;
        }
        List<SysMenu> children = all.stream().filter(m -> systemRoot.getId().equals(m.getParentId())).sorted(Comparator.comparingInt(SysMenu::getSort).thenComparing(BaseEntity::getId)).collect(Collectors.toCollection(ArrayList::new));
        children.removeIf(m -> geo.getId().equals(m.getId()));
        int idx = -1;
        for (int i = 0; i < children.size(); ++i) {
            if (!ipPolicy.getId().equals(((SysMenu)children.get(i)).getId())) continue;
            idx = i;
            break;
        }
        if (idx >= 0) {
            children.add(idx + 1, geo);
        } else {
            children.add(geo);
        }
        long opId = this.sysUserRepository.findByUsernameAndDeletedAtIsNull("admin").map(BaseEntity::getId).orElse(1L);
        boolean changed = false;
        for (int i = 0; i < children.size(); ++i) {
            SysMenu m2 = (SysMenu)children.get(i);
            if (m2.getSort() != null && m2.getSort() == i) continue;
            m2.setSort(Integer.valueOf(i));
            m2.setUpdatedBy(Long.valueOf(opId));
            changed = true;
        }
        if (changed) {
            this.sysMenuRepository.saveAll(children);
            log.info("\u5df2\u6821\u6b63\u83dc\u5355\u987a\u5e8f\uff1aIP\u5730\u7406\u4fe1\u606f \u7d27\u968f IP\u7b56\u7565\u7ba1\u7406");
        }
    }

    private void ensureLoginAndOperationLogsUnderMonitorIfNeeded() {
        List<SysMenu> all = this.sysMenuRepository.findAll();
        SysMenu monitorRoot = all.stream().filter(m -> "/monitor".equals(m.getPath()) || "\u7cfb\u7edf\u76d1\u63a7".equals(m.getTitle())).findFirst().orElse(null);
        if (monitorRoot == null) {
            return;
        }
        long opId = this.sysUserRepository.findByUsernameAndDeletedAtIsNull("admin").map(BaseEntity::getId).orElse(1L);
        SysRole adminRole = this.sysRoleRepository.findByTenantIdIsNullAndCode("admin").orElse(null);
        for (SysMenu m2 : all) {
            boolean changed;
            if (m2.getPath() == null) continue;
            if ("/admin/login-logs".equals(m2.getPath())) {
                changed = false;
                if (!monitorRoot.getId().equals(m2.getParentId())) {
                    m2.setParentId(monitorRoot.getId());
                    changed = true;
                }
                if (!"\u767b\u5f55\u5386\u53f2".equals(m2.getTitle()) || !"\u767b\u5f55\u5386\u53f2".equals(m2.getName())) {
                    m2.setName("\u767b\u5f55\u5386\u53f2");
                    m2.setTitle("\u767b\u5f55\u5386\u53f2");
                    changed = true;
                }
                if (m2.getSort() != 6) {
                    m2.setSort(Integer.valueOf(6));
                    changed = true;
                }
                if (m2.getIcon() == null || !"Key".equals(m2.getIcon())) {
                    m2.setIcon("Key");
                    changed = true;
                }
                if (changed) {
                    m2.setUpdatedBy(Long.valueOf(opId));
                    this.sysMenuRepository.save(m2);
                    log.info("\u5df2\u8fc1\u79fb/\u66f4\u65b0\u83dc\u5355\uff1a\u767b\u5f55\u5386\u53f2 \u2192 \u7cfb\u7edf\u76d1\u63a7");
                }
                if (adminRole == null) continue;
                this.bindMenuToAdminIfNeeded(adminRole.getId().longValue(), m2.getId().longValue());
                continue;
            }
            if (!"/admin/operation-logs".equals(m2.getPath())) continue;
            changed = false;
            if (!monitorRoot.getId().equals(m2.getParentId())) {
                m2.setParentId(monitorRoot.getId());
                changed = true;
            }
            if (m2.getSort() != 7) {
                m2.setSort(Integer.valueOf(7));
                changed = true;
            }
            if (changed) {
                m2.setUpdatedBy(Long.valueOf(opId));
                this.sysMenuRepository.save(m2);
                log.info("\u5df2\u8fc1\u79fb/\u66f4\u65b0\u83dc\u5355\uff1a\u64cd\u4f5c\u5386\u53f2 \u2192 \u7cfb\u7edf\u76d1\u63a7");
            }
            if (adminRole == null) continue;
            this.bindMenuToAdminIfNeeded(adminRole.getId().longValue(), m2.getId().longValue());
        }
    }

    private void ensureTenantAdminRoleIfNeeded() {
        SysRole role = this.sysRoleRepository.findByTenantIdIsNullAndCode("tenant_admin").orElse(null);
        long opId = this.sysUserRepository.findByUsernameAndDeletedAtIsNull("admin").map(BaseEntity::getId).orElse(1L);
        boolean created = false;
        if (role == null) {
            role = new SysRole();
            role.setName("\u79df\u6237\u7ba1\u7406\u5458");
            role.setCode("tenant_admin");
            role.setStatus(Integer.valueOf(1));
            role.setSort(Integer.valueOf(2));
            role.setCreatedBy(Long.valueOf(opId));
            role.setUpdatedBy(Long.valueOf(opId));
            role = (SysRole)this.sysRoleRepository.save(role);
            created = true;
            log.info("\u5df2\u521b\u5efa\u89d2\u8272\uff1a\u79df\u6237\u7ba1\u7406\u5458 (tenant_admin)\uff0c\u5e76\u5199\u5165\u9ed8\u8ba4\u83dc\u5355/API \u7ed1\u5b9a");
        }
        if (!created) {
            return;
        }
        List<SysMenu> menus = this.sysMenuRepository.findAll();
        Set<Long> allowedMenuIds = InitDataRunner.collectTenantAdminDefaultMenuIds((List)menus);
        Set<Long> boundMenus = this.sysRoleMenuRepository.findByRoleId(role.getId()).stream().map(SysRoleMenu::getMenuId).collect(Collectors.toCollection(HashSet::new));
        for (Long mid : allowedMenuIds) {
            if (boundMenus.contains(mid)) continue;
            SysRoleMenu rm = new SysRoleMenu();
            rm.setRoleId(role.getId());
            rm.setMenuId(mid);
            rm.setCreatedBy(Long.valueOf(opId));
            rm.setUpdatedBy(Long.valueOf(opId));
            this.sysRoleMenuRepository.save(rm);
        }
        List<SysApi> allApis = this.sysApiRepository.findAll();
        Set<Long> boundApis = this.sysRoleApiRepository.findByRoleId(role.getId()).stream().map(SysRoleApi::getApiId).collect(Collectors.toCollection(HashSet::new));
        int added = 0;
        for (SysApi a : allApis) {
            if (!InitDataRunner.isApiAllowedForTenantAdmin((SysApi)a) || boundApis.contains(a.getId())) continue;
            SysRoleApi ra = new SysRoleApi();
            ra.setRoleId(role.getId());
            ra.setApiId(a.getId());
            ra.setCreatedBy(Long.valueOf(opId));
            ra.setUpdatedBy(Long.valueOf(opId));
            this.sysRoleApiRepository.save(ra);
            ++added;
        }
        if (added > 0) {
            log.info("\u5df2\u4e3a\u79df\u6237\u7ba1\u7406\u5458\u89d2\u8272\u8865\u7ed1 {} \u4e2a API", (Object)added);
        }
    }

    /**
     * 历史数据处置权收窄（批次 3b，spec §6.10）：从 tenant_admin 既有菜单绑定中移除 business:*:delete 类按钮
     * （删除权收窄为仅超管）。幂等：无绑定则无操作；admin 全量绑定保持不动。
     */
    private void ensureTenantAdminRoleExcludesBusinessDeleteButtons() {
        SysRole role = this.sysRoleRepository.findByTenantIdIsNullAndCode("tenant_admin").orElse(null);
        if (role == null) {
            return;
        }
        Set<Long> deleteButtonIds = this.sysMenuRepository.findAll().stream()
                .filter(m -> InitDataRunner.isTenantAdminExcludedPermission(m.getPermission()))
                .map(BaseEntity::getId)
                .collect(Collectors.toCollection(HashSet::new));
        if (deleteButtonIds.isEmpty()) {
            return;
        }
        int removed = 0;
        for (SysRoleMenu rm : this.sysRoleMenuRepository.findByRoleId(role.getId())) {
            if (deleteButtonIds.contains(rm.getMenuId())) {
                this.sysRoleMenuRepository.delete(rm);
                ++removed;
            }
        }
        if (removed > 0) {
            log.info("\u5386\u53f2\u6570\u636e\u5904\u7f6e\u6743\u6536\u7a84\uff1a\u5df2\u4ece\u79df\u6237\u7ba1\u7406\u5458\u89d2\u8272\u79fb\u9664 {} \u6761 delete \u7c7b\u6309\u94ae\u7ed1\u5b9a", (Object)removed);
        }
    }

    /**
     * 升级路径默认菜单补绑（批次 4b，Task 4b-2）：tenant_admin 角色已存在时，确保默认菜单/按钮集合内的
     * 新增节点（如本批新增的 business:*:return 归还按钮）随升级补绑可见，修复「仅创建时才绑定」导致的
     * 升级后新按钮入库但租管不可见的缺口。与 ensureAdminRoleBindsAllMenusIfNeeded（超管每启动全量补绑）对称。
     * 幂等：仅对默认集合按既有绑定判存后插入缺失行，绝不删除/不重写任何既有绑定；二次调用零插入。
     * 排除语义由 collectTenantAdminDefaultMenuIds 保证（business:*:delete 不纳入）。
     * 角色不存在 → 直接返回（首装路径由既有创建流程负责）。
     */
    private void ensureTenantAdminRoleRebindsDefaultMenusIfNeeded() {
        SysRole role = this.sysRoleRepository.findByTenantIdIsNullAndCode("tenant_admin").orElse(null);
        if (role == null) {
            return;
        }
        long opId = this.sysUserRepository.findByUsernameAndDeletedAtIsNull("admin").map(BaseEntity::getId).orElse(1L);
        List<SysMenu> menus = this.sysMenuRepository.findAll();
        Set<Long> allowedMenuIds = InitDataRunner.collectTenantAdminDefaultMenuIds(menus);
        Set<Long> bound = this.sysRoleMenuRepository.findByRoleId(role.getId()).stream().map(SysRoleMenu::getMenuId).collect(Collectors.toCollection(HashSet::new));
        int added = 0;
        for (Long mid : allowedMenuIds) {
            if (mid == null || bound.contains(mid)) continue;
            SysRoleMenu rm = new SysRoleMenu();
            rm.setRoleId(role.getId());
            rm.setMenuId(mid);
            rm.setCreatedBy(Long.valueOf(opId));
            rm.setUpdatedBy(Long.valueOf(opId));
            this.sysRoleMenuRepository.save(rm);
            bound.add(mid);
            ++added;
        }
        if (added > 0) {
            log.info("已为租户管理员角色补绑 {} 个默认菜单/按钮节点（含新增按钮，幂等判存）", (Object)added);
        }
    }

    /**
     * 平台资产页菜单种子（批次 4b，Task 4b-4）：在「系统管理」目录下补插「平台资产」叶菜单。
     *
     * 挂载点：读现有「系统管理」目录（path=/system 或 title=系统管理，即 users/roles 所在目录）作为 parentId，
     *         不另建目录；该目录缺失（异常库）直接返回，避免产生悬挂菜单。
     * 字段风格：对齐该目录既有子菜单（Users/Roles/…）——叶菜单 menuType=2，permission 留空
     *         （既有系统区叶菜单均不带 permission；按钮菜单才带），故按 path 判存（permission 为空不能作判存键）。
     * 幂等：按 path=/admin/platform-asset 判存；已存在则仅确保超管绑定，零插入。
     * 双分支：run() 首装分支与升级分支均调用本方法（与 ensurePlatformAssetApisIfNeeded 同源端点）。
     * 可见性：插入/命中后显式绑定超管（admin）角色，保证两分支超管均可见；tenant_admin 不在
     *         collectTenantAdminDefaultMenuIds 采集范围内（该 path 属 /system 子树而非 /business 子树，
     *         且 leafPaths 白名单未含之），故天然不获得（详见报告绑定论证）。
     */
    private void ensurePlatformAssetMenuIfNeeded() {
        String path = "/admin/platform-asset";
        List<SysMenu> all = this.sysMenuRepository.findAll();
        SysMenu existed = all.stream().filter(m -> path.equals(m.getPath())).findFirst().orElse(null);
        SysRole adminRole = this.sysRoleRepository.findByTenantIdIsNullAndCode("admin").orElse(null);
        if (existed != null) {
            if (adminRole != null) {
                this.bindMenuToAdminIfNeeded(adminRole.getId().longValue(), existed.getId().longValue());
            }
            return;
        }
        SysMenu systemRoot = all.stream().filter(m -> "/system".equals(m.getPath()) || "系统管理".equals(m.getTitle())).findFirst().orElse(null);
        if (systemRoot == null) {
            return;
        }
        long opId = this.sysUserRepository.findByUsernameAndDeletedAtIsNull("admin").map(BaseEntity::getId).orElse(1L);
        int maxSort = all.stream().filter(m -> systemRoot.getId().equals(m.getParentId())).mapToInt(m -> m.getSort() != null ? m.getSort() : 0).max().orElse(0);
        SysMenu platformAssetMenu = this.menu(systemRoot.getId(), "平台资产", "平台资产", path, "AdminPlatformAsset", "views/admin/PlatformAsset.js", "Coin", maxSort + 1, opId);
        SysMenu savedMenu = (SysMenu)this.sysMenuRepository.save(platformAssetMenu);
        if (adminRole != null) {
            this.bindMenuToAdminIfNeeded(adminRole.getId().longValue(), savedMenu.getId().longValue());
        }
        log.info("已补插菜单：平台资产");
    }

    /**
     * 平台资产归还汇总 API 注册（批次 3b，spec §6.10）：仅超管端点 /sys/platform-asset/summary（GET）。
     * 幂等：已存在同 path+method 则不重复写入；不绑定任何角色（过滤器层仅超管可访问）。
     */
    private void ensurePlatformAssetApisIfNeeded() {
        long opId = this.sysUserRepository.findByUsernameAndDeletedAtIsNull("admin").map(BaseEntity::getId).orElse(1L);
        String path = "/sys/platform-asset/summary";
        boolean exists = this.sysApiRepository.findAll().stream()
                .anyMatch(e -> path.equals(e.getPath()) && "GET".equalsIgnoreCase(e.getMethod()));
        if (exists) {
            return;
        }
        SysApi api = new SysApi();
        api.setPath(path);
        api.setMethod("GET");
        api.setDescription("\u5e73\u53f0\u8d44\u4ea7\u5f52\u8fd8\u6c47\u603b");
        api.setGroupName("\u5e73\u53f0\u8d44\u4ea7");
        api.setCreatedBy(Long.valueOf(opId));
        api.setUpdatedBy(Long.valueOf(opId));
        this.sysApiRepository.save(api);
    }

    /**
     * 用户行为分析 API 注册（2026-12-28）：超管专属 4 个 GET 端点 /sys/analytics/{overview,pages,features,flows}。
     * 幂等：已存在同 path+method 则不重复写入；不绑定任何角色（过滤器层仅超管可访问，服务层另有 isSuperAdmin 守卫）。
     */
    private void ensureUserBehaviorAnalyticsApisIfNeeded() {
        long opId = this.sysUserRepository.findByUsernameAndDeletedAtIsNull("admin").map(BaseEntity::getId).orElse(1L);
        List<ApiDef> apis = List.of(
                new ApiDef("/sys/analytics/overview", "GET", "用户行为分析总览", "用户行为分析"),
                new ApiDef("/sys/analytics/pages", "GET", "用户行为分析页面排行", "用户行为分析"),
                new ApiDef("/sys/analytics/features", "GET", "用户行为分析功能热度", "用户行为分析"),
                new ApiDef("/sys/analytics/flows", "GET", "用户行为分析访问路径", "用户行为分析"));
        ArrayList<SysApi> existing = new ArrayList<SysApi>(this.sysApiRepository.findAll());
        int added = 0;
        for (ApiDef a : apis) {
            boolean exists = existing.stream().anyMatch(e -> a.path().equals(e.getPath()) && a.method().equalsIgnoreCase(e.getMethod()));
            if (exists) {
                continue;
            }
            SysApi api = new SysApi();
            api.setPath(a.path());
            api.setMethod(a.method());
            api.setDescription(a.desc());
            api.setGroupName(a.group());
            api.setCreatedBy(Long.valueOf(opId));
            api.setUpdatedBy(Long.valueOf(opId));
            existing.add((SysApi) this.sysApiRepository.save(api));
            ++added;
        }
        if (added > 0) {
            log.info("已补录用户行为分析端点 {} 条（幂等判存）", (Object) added);
        }
    }

    /**
     * 用户行为分析菜单种子（2026-12-28）：在「系统监控」目录（path=/monitor）下补插叶菜单「用户行为分析」。
     * 幂等：按 path=/admin/monitor/user-behavior 判存；已存在则仅确保超管绑定，零插入。
     * 可见性：只绑定 admin（超管）角色；不进 collectTenantAdminDefaultMenuIds 的 leafPaths → 租管不获得。
     */
    private void ensureUserBehaviorAnalyticsMenuIfNeeded() {
        String path = "/admin/monitor/user-behavior";
        List<SysMenu> all = this.sysMenuRepository.findAll();
        SysMenu existed = all.stream().filter(m -> path.equals(m.getPath())).findFirst().orElse(null);
        SysRole adminRole = this.sysRoleRepository.findByTenantIdIsNullAndCode("admin").orElse(null);
        if (existed != null) {
            if (adminRole != null) {
                this.bindMenuToAdminIfNeeded(adminRole.getId().longValue(), existed.getId().longValue());
            }
            return;
        }
        SysMenu monitorRoot = all.stream().filter(m -> "/monitor".equals(m.getPath()) || "系统监控".equals(m.getTitle())).findFirst().orElse(null);
        if (monitorRoot == null) {
            return;
        }
        long opId = this.sysUserRepository.findByUsernameAndDeletedAtIsNull("admin").map(BaseEntity::getId).orElse(1L);
        int maxSort = all.stream().filter(m -> monitorRoot.getId().equals(m.getParentId())).mapToInt(m -> m.getSort() != null ? m.getSort() : 0).max().orElse(0);
        SysMenu analyticsMenu = this.menu(monitorRoot.getId(), "用户行为分析", "用户行为分析", path, "AdminMonitorUserBehavior", "views/admin/UserBehaviorAnalytics.vue", "TrendCharts", maxSort + 1, opId);
        SysMenu savedMenu = (SysMenu) this.sysMenuRepository.save(analyticsMenu);
        if (adminRole != null) {
            this.bindMenuToAdminIfNeeded(adminRole.getId().longValue(), savedMenu.getId().longValue());
        }
        log.info("已补插菜单：用户行为分析");
    }

    /**
     * 门户自助建联盟 API 注册（建盟链路批次①）：首装与升级双路径均调用。
     *  - POST /portal/league-create  门户申请创建联盟（登录用户；member/门户角色白名单自动补绑）
     */
    private void ensurePortalLeagueCreateApiIfNeeded() {
        long opId = this.sysUserRepository.findByUsernameAndDeletedAtIsNull("admin").map(BaseEntity::getId).orElse(1L);
        String path = "/portal/league-create";
        boolean exists = this.sysApiRepository.findAll().stream()
                .anyMatch(e -> path.equals(e.getPath()) && "POST".equalsIgnoreCase(e.getMethod()));
        if (exists) {
            return;
        }
        SysApi api = new SysApi();
        api.setPath(path);
        api.setMethod("POST");
        api.setDescription("\u95e8\u6237\u7533\u8bf7\u521b\u5efa\u8054\u76df");
        api.setGroupName("\u8054\u76df\u7ba1\u7406");
        api.setCreatedBy(Long.valueOf(opId));
        api.setUpdatedBy(Long.valueOf(opId));
        this.sysApiRepository.save(api);
    }

    /*
     * 建盟链路批次③：球队负责人管理端点收录（幂等，先判存）。
     * 路径对齐 sys_api 既有 :id 模板格式（与 ApiPermissionService.pathMatches 一致）：
     *  - /team/:teamId/managers            GET    球队负责人列表
     *  - /team/:teamId/managers            POST   指派球队负责人
     *  - /team/:teamId/managers/:userId    DELETE 解除球队负责人
     * 须在 ensureMenuDirectoryTypesAndDefaultButtons 之前调用（首装/升级双路径），保证按钮种子 menu_api 绑定可解析。
     */
    private void ensureTeamManagerApisIfNeeded() {
        long opId = this.sysUserRepository.findByUsernameAndDeletedAtIsNull("admin").map(BaseEntity::getId).orElse(1L);
        List<ApiDef> apis = List.of(new ApiDef("/team/:teamId/managers", "GET", "查询球队负责人列表", "球队管理"), new ApiDef("/team/:teamId/managers", "POST", "指派球队负责人", "球队管理"), new ApiDef("/team/:teamId/managers/:userId", "DELETE", "解除球队负责人", "球队管理"));
        ArrayList<SysApi> existing = new ArrayList<SysApi>(this.sysApiRepository.findAll());
        int added = 0;
        for (ApiDef a : apis) {
            boolean exists = existing.stream().anyMatch(e -> a.path.equals(e.getPath()) && a.method.equalsIgnoreCase(e.getMethod()));
            if (exists) continue;
            SysApi api = new SysApi();
            api.setPath(a.path);
            api.setMethod(a.method);
            api.setDescription(a.desc);
            api.setGroupName(a.group);
            api.setCreatedBy(Long.valueOf(opId));
            api.setUpdatedBy(Long.valueOf(opId));
            existing.add((SysApi)this.sysApiRepository.save(api));
            ++added;
        }
        if (added > 0) {
            log.info("已补录球队负责人管理端点 {} 条（幂等判存）", (Object)added);
        }
    }

    /*
     * 球员移除/恢复端点收录（2026-10-09，幂等先判存）。须在 ensureMenuDirectoryTypesAndDefaultButtons 之前调用：
     *  - /player/remove-from-team/:id   POST  移除球员出球队（球队管理员/主办方/租管/超管）
     *  - /player/restore/:id            POST  恢复已删除球员（仅租管/超管）
     */
    private void ensurePlayerRemoveRestoreApisIfNeeded() {
        long opId = this.sysUserRepository.findByUsernameAndDeletedAtIsNull("admin").map(BaseEntity::getId).orElse(1L);
        List<ApiDef> apis = List.of(new ApiDef("/player/remove-from-team/:id", "POST", "移除球员出球队", "球员管理"), new ApiDef("/player/restore/:id", "POST", "恢复已删除球员", "球员管理"));
        ArrayList<SysApi> existing = new ArrayList<SysApi>(this.sysApiRepository.findAll());
        int added = 0;
        for (ApiDef a : apis) {
            boolean exists = existing.stream().anyMatch(e -> a.path.equals(e.getPath()) && a.method.equalsIgnoreCase(e.getMethod()));
            if (exists) continue;
            SysApi api = new SysApi();
            api.setPath(a.path);
            api.setMethod(a.method);
            api.setDescription(a.desc);
            api.setGroupName(a.group);
            api.setCreatedBy(Long.valueOf(opId));
            api.setUpdatedBy(Long.valueOf(opId));
            existing.add((SysApi)this.sysApiRepository.save(api));
            ++added;
        }
        if (added > 0) {
            log.info("已补插球员移除/恢复 API {} 条", (Object)added);
        }
    }

    /*
     * 球员删除权回收（2026-10-09）：team_manager/league_organizer 历史上残留
     * DELETE /player/delete/:id 与 POST /player/delete-batch 的 role_api 绑定（bindRoleApis 仅补绑不清理），
     * 此处幂等硬删，保证受限角色直调接口亦被 API 层拦截。仅动这两个门户角色，不触碰 admin/tenant_admin。
     */
    private void ensurePortalRolesRevokePlayerDeleteApisIfNeeded() {
        Map<Long, SysApi> apiById = this.sysApiRepository.findAll().stream()
                .collect(Collectors.toMap(BaseEntity::getId, a -> a, (x, y) -> x));
        int removed = 0;
        for (String code : List.of("team_manager", "league_organizer")) {
            SysRole role = this.sysRoleRepository.findByTenantIdIsNullAndCode(code).orElse(null);
            if (role == null) continue;
            for (SysRoleApi ra : this.sysRoleApiRepository.findByRoleId(role.getId())) {
                SysApi api = apiById.get(ra.getApiId());
                if (api == null) continue;
                String path = api.getPath();
                boolean hit = "/player/delete/:id".equals(path) && "DELETE".equalsIgnoreCase(api.getMethod())
                        || "/player/delete-batch".equals(path) && "POST".equalsIgnoreCase(api.getMethod());
                if (!hit) continue;
                this.sysRoleApiRepository.delete(ra);
                ++removed;
            }
        }
        if (removed > 0) {
            log.info("已收回门户角色球员删除 API 绑定 {} 条（team_manager/league_organizer）", (Object)removed);
        }
    }

    /**
     * 解除认领 API 注册（Feature 解除认领）：首装与升级双路径均调用。
     *  - POST /account/player-profile/:playerId/release-claim  解除球员认领（超管 / 租户管理员 / 球员本人）
     * 路径置于 /account 前缀：门户默认角色 member 的自助端点白名单（/account/*）内，本人通道可达。
     */
    private void ensurePlayerClaimReleaseApiIfNeeded() {
        long opId = this.sysUserRepository.findByUsernameAndDeletedAtIsNull("admin").map(BaseEntity::getId).orElse(1L);
        String path = "/account/player-profile/:playerId/release-claim";
        boolean exists = this.sysApiRepository.findAll().stream()
                .anyMatch(e -> path.equals(e.getPath()) && "POST".equalsIgnoreCase(e.getMethod()));
        if (exists) {
            return;
        }
        SysApi api = new SysApi();
        api.setPath(path);
        api.setMethod("POST");
        api.setDescription("\u89e3\u9664\u7403\u5458\u8ba4\u9886");
        api.setGroupName("\u7403\u5458\u7ba1\u7406");
        api.setCreatedBy(Long.valueOf(opId));
        api.setUpdatedBy(Long.valueOf(opId));
        this.sysApiRepository.save(api);
    }

    /**
     * 批次 3b 新增端点注册（spec §6.10）：首装与升级双路径均调用，保证既有库升级后亦完成 sys_api 注册。
     * 幂等：逐条按 (method, path) 判存，缺失才插入；不绑定任何角色（绑定由后续角色种子处理）。
     *  - POST   /team/batch-create               批量创建球队（球队管理）
     *  - GET    /sys/role/tenant-config          查询租户级目录覆盖（权限管理）
     *  - PUT    /sys/role/tenant-config          保存租户级目录覆盖（权限管理）
     *  - DELETE /sys/role/tenant-config          清除租户级目录覆盖（权限管理）
     */
    private void ensureBatchAndTenantRoleConfigApisIfNeeded() {
        long opId = this.sysUserRepository.findByUsernameAndDeletedAtIsNull("admin").map(BaseEntity::getId).orElse(1L);
        List<ApiDef> apis = List.of(new ApiDef("/team/batch-create", "POST", "\u6279\u91cf\u521b\u5efa\u7403\u961f", "\u7403\u961f\u7ba1\u7406"), new ApiDef("/sys/role/tenant-config", "GET", "\u67e5\u8be2\u79df\u6237\u7ea7\u76ee\u5f55\u8986\u76d6", "\u6743\u9650\u7ba1\u7406"), new ApiDef("/sys/role/tenant-config", "PUT", "\u4fdd\u5b58\u79df\u6237\u7ea7\u76ee\u5f55\u8986\u76d6", "\u6743\u9650\u7ba1\u7406"), new ApiDef("/sys/role/tenant-config", "DELETE", "\u6e05\u9664\u79df\u6237\u7ea7\u76ee\u5f55\u8986\u76d6", "\u6743\u9650\u7ba1\u7406"));
        ArrayList<SysApi> existing = new ArrayList<SysApi>(this.sysApiRepository.findAll());
        int added = 0;
        for (ApiDef a : apis) {
            boolean exists = existing.stream().anyMatch(e -> a.path.equals(e.getPath()) && a.method.equalsIgnoreCase(e.getMethod()));
            if (exists) continue;
            SysApi api = new SysApi();
            api.setPath(a.path);
            api.setMethod(a.method);
            api.setDescription(a.desc);
            api.setGroupName(a.group);
            api.setCreatedBy(Long.valueOf(opId));
            api.setUpdatedBy(Long.valueOf(opId));
            existing.add((SysApi)this.sysApiRepository.save(api));
            ++added;
        }
        if (added > 0) {
            log.info("已补录批次 3b 端点 {} 条（幂等判存）", (Object)added);
        }
    }

    /**
     * 电子秩序册（Issue #310）端点注册：首装与升级双路径均调用（先于按钮种子与角色绑定）。
     * 幂等：逐条按 (method, path) 判存，缺失才插入；不绑定角色（绑定由谓词与预设集处理）。
     */
    private void ensureEventOrderBookApisIfNeeded() {
        long opId = this.sysUserRepository.findByUsernameAndDeletedAtIsNull("admin").map(BaseEntity::getId).orElse(1L);
        List<ApiDef> apis = List.of(
                new ApiDef("/event/:eventId/teams/invite", "POST", "邀请球队参赛", "赛事管理"),
                new ApiDef("/event/:eventId/team-options", "GET", "赛事可邀请球队", "赛事管理"),
                new ApiDef("/event/:eventId/game-team-options", "GET", "赛事排赛候选球队", "赛事管理"),
                new ApiDef("/event/:eventId/teams", "GET", "赛事参赛列表", "赛事管理"),
                new ApiDef("/event/:eventId/teams/:teamId/remove", "POST", "移除参赛", "赛事管理"),
                new ApiDef("/event/:eventId/teams/:teamId/lock", "POST", "锁定报名名单", "赛事管理"),
                new ApiDef("/event/:eventId/teams/:teamId/unlock", "POST", "解锁报名名单", "赛事管理"),
                new ApiDef("/event/:eventId/teams/:teamId/roster", "GET", "查看报名名单", "赛事管理"),
                new ApiDef("/event/:eventId/teams/:teamId/group", "PUT", "设置参赛球队分组", "赛事管理"),
                new ApiDef("/event/:eventId/tournament", "GET", "赛事积分榜与对阵", "赛事管理"),
                new ApiDef("/team/:teamId/event-registrations", "GET", "我的赛事报名", "球队管理"),
                new ApiDef("/event/:eventId/teams/:teamId/confirm", "POST", "确认参加赛事", "球队管理"),
                new ApiDef("/event/:eventId/teams/:teamId/decline", "POST", "谢绝参加赛事", "球队管理"),
                new ApiDef("/event/:eventId/teams/:teamId/withdraw", "POST", "撤销报名", "球队管理"),
                new ApiDef("/event/:eventId/teams/:teamId/roster", "PUT", "提交报名名单", "球队管理"),
                new ApiDef("/event/:eventId/teams/:teamId/roster-players", "GET", "阵容选人池", "赛事管理"),
                new ApiDef("/game/:id/lineup-snapshot", "POST", "保存比赛阵容", "比赛管理"),
                new ApiDef("/team/:teamId/player-invite-candidates", "GET", "搜索入队候选球员", "球队管理"),
                new ApiDef("/team/:teamId/player-claim-invite", "POST", "创建球员入队邀请", "球队管理"),
                new ApiDef("/team/:teamId/player-claim-invites", "GET", "入队邀请列表", "球队管理"),
                new ApiDef("/team/:teamId/player-claim-invites/:id/revoke", "POST", "撤销入队邀请", "球队管理"));
        ArrayList<SysApi> existing = new ArrayList<SysApi>(this.sysApiRepository.findAll());
        int added = 0;
        for (ApiDef a : apis) {
            boolean exists = existing.stream().anyMatch(e -> a.path.equals(e.getPath()) && a.method.equalsIgnoreCase(e.getMethod()));
            if (exists) continue;
            SysApi api = new SysApi();
            api.setPath(a.path);
            api.setMethod(a.method);
            api.setDescription(a.desc);
            api.setGroupName(a.group);
            api.setCreatedBy(Long.valueOf(opId));
            api.setUpdatedBy(Long.valueOf(opId));
            existing.add((SysApi)this.sysApiRepository.save(api));
            ++added;
        }
        if (added > 0) {
            log.info("已补录电子秩序册端点 {} 条（幂等判存）", (Object)added);
        }
    }

    /*
     * 联赛特殊规则端点收录（Issue #275，幂等先判存）。须在 ensureMenuDirectoryTypesAndDefaultButtons 之前调用：
     *  - GET /league/:id/special-rules  读取联赛特殊规则生效值（含默认兜底）
     *  - PUT /league/:id/special-rules  更新联赛特殊规则（camelCase 子集 / 全集），返回生效值
     * 路径对齐 sys_api 既有 :id 模板格式（与 ApiPermissionService.pathMatches 一致）；
     * 对应 LeagueApi（@RequestMapping("/league") + /{id}/special-rules）的实际请求路径。
     */
    private void ensureLeagueSpecialRuleApisIfNeeded() {
        long opId = this.sysUserRepository.findByUsernameAndDeletedAtIsNull("admin").map(BaseEntity::getId).orElse(1L);
        List<ApiDef> apis = List.of(new ApiDef("/league/:id/special-rules", "GET", "查询联赛特殊规则", "联盟管理"), new ApiDef("/league/:id/special-rules", "PUT", "更新联赛特殊规则", "联盟管理"));
        ArrayList<SysApi> existing = new ArrayList<SysApi>(this.sysApiRepository.findAll());
        int added = 0;
        for (ApiDef a : apis) {
            boolean exists = existing.stream().anyMatch(e -> a.path.equals(e.getPath()) && a.method.equalsIgnoreCase(e.getMethod()));
            if (exists) continue;
            SysApi api = new SysApi();
            api.setPath(a.path);
            api.setMethod(a.method);
            api.setDescription(a.desc);
            api.setGroupName(a.group);
            api.setCreatedBy(Long.valueOf(opId));
            api.setUpdatedBy(Long.valueOf(opId));
            existing.add((SysApi)this.sysApiRepository.save(api));
            ++added;
        }
        if (added > 0) {
            log.info("已补录联赛特殊规则端点 {} 条（幂等判存）", (Object)added);
        }
    }

    /**
     * 任务 #36：账号级功能授权管理端点注册（幂等先判存）。
     * <p>首装由 {@link #seedApis(long)} 覆盖；本方法供升级分支使用，保证既有库亦有 sys_api 行。
     * 不绑定角色：admin 由 ensureAdminRoleBindsAllApisIfNeeded、tenant_admin 由
     * ensureTenantAdminRoleBindsAllowedApisIfNeeded 自动补绑。</p>
     * <p>刻意不由 Flyway INSERT sys_api：seedApis 无判存，重复插入会造成同 (path, method) 多行，
     * pickBestMatchingApi 任选其一将导致角色绑定落空 → 403。</p>
     */
    private void ensureUserFeatureGrantApisIfNeeded() {
        long opId = this.sysUserRepository.findByUsernameAndDeletedAtIsNull("admin").map(BaseEntity::getId).orElse(1L);
        List<ApiDef> apis = List.of(
                new ApiDef("/sys/user-feature/list", "GET", "查询账号功能授权", "权限管理"),
                new ApiDef("/sys/user-feature/replace", "PUT", "替换账号功能授权", "权限管理"));
        ArrayList<SysApi> existing = new ArrayList<SysApi>(this.sysApiRepository.findAll());
        int added = 0;
        for (ApiDef a : apis) {
            boolean exists = existing.stream().anyMatch(e -> a.path().equals(e.getPath()) && a.method().equalsIgnoreCase(e.getMethod()));
            if (exists) continue;
            SysApi api = new SysApi();
            api.setPath(a.path());
            api.setMethod(a.method());
            api.setDescription(a.desc());
            api.setGroupName(a.group());
            api.setCreatedBy(Long.valueOf(opId));
            api.setUpdatedBy(Long.valueOf(opId));
            existing.add((SysApi)this.sysApiRepository.save(api));
            ++added;
        }
        if (added > 0) {
            log.info("已补录账号功能授权端点 {} 条（幂等判存）", (Object)added);
        }
    }

    /**
     * 任务 #37：MY TEAM 球队名册球员数据端点注册（幂等先判存）。
     * <p>首装由 {@link #seedApis(long)} 覆盖；本方法供升级分支使用。不在此绑定角色：
     * admin 由 ensureAdminRoleBindsAllApisIfNeeded、tenant_admin 由
     * ensureTenantAdminRoleBindsAllowedApisIfNeeded、member/team_manager/league_organizer
     * 由 ensurePortalRoleBindingsIfNeeded 按各自谓词补绑（调用顺序须先于这些补绑）。</p>
     */
    private void ensureTeamPlayerStatsApiIfNeeded() {
        long opId = this.sysUserRepository.findByUsernameAndDeletedAtIsNull("admin").map(BaseEntity::getId).orElse(1L);
        ArrayList<SysApi> existing = new ArrayList<SysApi>(this.sysApiRepository.findAll());
        ApiDef a = new ApiDef("/team/:teamId/player-stats", "GET", "查询球队名册球员数据", "球队管理");
        boolean exists = existing.stream().anyMatch(e -> a.path().equals(e.getPath()) && a.method().equalsIgnoreCase(e.getMethod()));
        if (exists) {
            return;
        }
        SysApi api = new SysApi();
        api.setPath(a.path());
        api.setMethod(a.method());
        api.setDescription(a.desc());
        api.setGroupName(a.group());
        api.setCreatedBy(Long.valueOf(opId));
        api.setUpdatedBy(Long.valueOf(opId));
        this.sysApiRepository.save(api);
        log.info("已补录球队名册球员数据端点 1 条（幂等判存）");
    }

    static boolean isApiAllowedForTenantAdmin(SysApi a) {
        String p = a.getPath();
        if (p == null || p.isBlank()) {
            return false;
        }
        if (p.startsWith("/sys/analytics")) {
            // 用户行为分析（/sys/analytics/*）：仅系统超管可查看，租户管理员显式排除
            // （服务层 SysAnalyticsApi 另有 isSuperAdmin 守卫兜底；此处提前短路，防未来规则重排漂移）
            return false;
        }
        if (p.startsWith("/sys/platform-asset")) {
            // 平台资产归还汇总（GET /sys/platform-asset/summary）：仅系统超管，租户管理员显式排除
            // （服务层 PlatformAssetService 已有 isSuperAdmin 守卫兜底；此处提前短路，防未来规则重排漂移）
            return false;
        }
        if (p.startsWith("/sys/monitor")) {
            return false;
        }
        if (p.startsWith("/sys/tenant")) {
            return false;
        }
        if (p.startsWith("/sys/menu")) {
            return "/sys/menu/list".equals(p) && "GET".equalsIgnoreCase(a.getMethod());
        }
        if (p.startsWith("/sys/api")) {
            return false;
        }
        if (p.contains("/sys/dict")) {
            if (!"GET".equalsIgnoreCase(a.getMethod())) {
                return false;
            }
            return "/sys/dict/list".equals(p) || "/sys/dict/type/list".equals(p) || "/sys/dict/data/list".equals(p);
        }
        if (p.startsWith("/sys/user-feature")) {
            // 任务 #36：账号级功能授权配置——租户管理员与超管可配置（服务层另有同租戶校验）。
            // 显式放行，不依赖下方 /sys/user 前缀的泛化判定（防未来规则重排漂移）。
            return "/sys/user-feature/list".equals(p) && "GET".equalsIgnoreCase(a.getMethod())
                    || "/sys/user-feature/replace".equals(p) && "PUT".equalsIgnoreCase(a.getMethod());
        }
        if (p.startsWith("/sys/user-tenant")) {
            return false;
        }
        if (p.startsWith("/account/")) {
            // 解除认领：管理台（超管/租管）与门户本人共用端点；member 由 /account 前缀直通，此处显式放行租管
            return "/account/player-profile/:playerId/release-claim".equals(p) && "POST".equalsIgnoreCase(a.getMethod());
        }
        if (p.startsWith("/auth/")) {
            return true;
        }
        if (p.startsWith("/sys/user")) {
            return true;
        }
        if (p.startsWith("/sys/role")) {
            return true;
        }
        if (p.startsWith("/sys/resource")) {
            return true;
        }
        if (p.startsWith("/sys/media-icon") || p.startsWith("/sys/media-gallery")) {
            return true;
        }
        if ("/sys/config".equals(p)) {
            return true;
        }
        if (p.startsWith("/sys/login-log")) {
            return true;
        }
        if (p.startsWith("/sys/operation-log")) {
            return true;
        }
        if (p.startsWith("/sys/ip-access-policy") || p.startsWith("/sys/ip-access-rule")) {
            return true;
        }
        if (p.startsWith("/sys/ip-location-cache")) {
            return true;
        }
        if (p.startsWith("/sys/portal/visit-hit") || p.startsWith("/sys/portal/ip-location")) {
            return true;
        }
        if (p.startsWith("/sys/portal-visit")) {
            return true;
        }
        if (p.startsWith("/sys/article") || p.startsWith("/sys/notice")) {
            return true;
        }
        return p.startsWith("/league") || p.startsWith("/team") || p.startsWith("/coach") || p.startsWith("/event") || p.startsWith("/game") || p.startsWith("/stats/") || p.startsWith("/player") || p.startsWith("/personnel-change") || p.startsWith("/highlight-moment") || p.startsWith("/stadium") || p.startsWith("/region/china");
    }

    static Set<Long> collectTenantAdminDefaultMenuIds(List<SysMenu> menus) {
        Map<Long, SysMenu> byId = menus.stream().collect(Collectors.toMap(BaseEntity::getId, m -> m, (x, y) -> x));
        Long businessRootId = menus.stream().filter(m -> "/business".equals(m.getPath())).map(BaseEntity::getId).findFirst().orElse(null);
        Set<String> leafPaths = Set.of("/admin/dashboard", "/admin/users", "/admin/roles", "/admin/config", "/admin/resources", "/admin/media-icons", "/admin/media-gallery", "/admin/announcements", "/admin/monitor/portal-devtools-report", "/admin/monitor/portal-visit-hit", "/admin/monitor/portal-feedback", "/admin/monitor/ip-access-policy", "/admin/login-logs", "/admin/operation-logs");
        HashSet<Long> direct = new HashSet<Long>();
        for (SysMenu m2 : menus) {
            String path = m2.getPath();
            if (path != null && leafPaths.contains(path)) {
                direct.add(m2.getId());
            }
            if (businessRootId == null || !InitDataRunner.menuIsSelfOrDescendantOf((Long)m2.getId(), (Long)businessRootId, byId)) continue;
            // 历史数据处置权（spec §6.10）：business:*:delete 类按钮不再默认授予租户管理员（收窄为仅超管）；
            // 另排除门户专属动作按钮（apply/dissolve，租管走「归还」口径，避免重复入口）。
            if (InitDataRunner.isTenantAdminExcludedPermission((String)m2.getPermission())) continue;
            direct.add(m2.getId());
        }
        HashSet<Long> withAncestors = new HashSet<Long>(direct);
        for (Long mid : direct) {
            InitDataRunner.addMenuAncestors((Long)mid, byId, withAncestors);
        }
        return withAncestors;
    }

    /** 是否「business:*:delete」类按钮权限（spec §6.10 处置权收窄：租户管理员默认集合排除）。 */
    private static boolean isBusinessDeletePermission(String permission) {
        return permission != null && permission.startsWith("business:") && permission.endsWith(":delete");
    }

    /**
     * 租户管理员默认集合排除集：delete 类（处置权收窄）
     * + 门户专属动作按钮（business:league:apply / business:league:dissolve / business:team:dissolve，归属主办方口径，租管以「归还」代替）。
     */
    private static boolean isTenantAdminExcludedPermission(String permission) {
        if (InitDataRunner.isBusinessDeletePermission(permission)) {
            return true;
        }
        return "business:league:apply".equals(permission) || "business:league:dissolve".equals(permission) || "business:team:dissolve".equals(permission);
    }

    private static boolean menuIsSelfOrDescendantOf(Long menuId, Long rootId, Map<Long, SysMenu> byId) {
        Long cur = menuId;
        HashSet<Long> guard = new HashSet<Long>();
        while (cur != null && cur > 0L && guard.add(cur)) {
            if (cur.equals(rootId)) {
                return true;
            }
            SysMenu x = byId.get(cur);
            if (x == null) break;
            cur = x.getParentId();
        }
        return false;
    }

    private static void addMenuAncestors(Long menuId, Map<Long, SysMenu> byId, Set<Long> out) {
        SysMenu m = byId.get(menuId);
        if (m == null) {
            return;
        }
        Long p = m.getParentId();
        while (p != null && p > 0L) {
            out.add(p);
            SysMenu parent = byId.get(p);
            if (parent == null) break;
            p = parent.getParentId();
        }
    }

    private void ensurePortalRolesIfNeeded(long opId) {
        List<PortalRole> roles = List.of(new PortalRole("member", "\u666e\u901a\u7528\u6237", "\u95e8\u6237\u81ea\u52a9\u6ce8\u518c\u9ed8\u8ba4\u89d2\u8272\uff1a\u53ef\u8ba4\u9886\u7403\u5458\u3001\u7533\u8bf7\u52a0\u5165\u8054\u76df\u7403\u961f", 50), new PortalRole("team_manager", "\u7403\u961f\u8d1f\u8d23\u4eba", "\u542b\u666e\u901a\u7528\u6237\u6743\u9650\uff0c\u53ef\u521b\u5efa\u7403\u961f\u3001\u6dfb\u52a0\u7403\u5458\u3001\u5ba1\u6838\u7403\u5458\u8ba4\u9886", 51), new PortalRole("league_organizer", "\u8d5b\u4e8b\u4e3b\u529e\u65b9", "\u542b\u7403\u961f\u8d1f\u8d23\u4eba\u6743\u9650\uff0c\u53ef\u521b\u5efa\u8054\u76df\u3001\u7ba1\u7406\u672c\u8054\u76df\u8d5b\u4e8b\uff08\u4ec5\u9650\u672c\u8054\u76df\uff09", 52));
        for (PortalRole r : roles) {
            if (this.sysRoleRepository.findByTenantIdIsNullAndCode(r.code()).isPresent()) continue;
            SysRole role = new SysRole();
            role.setName(r.name());
            role.setCode(r.code());
            role.setStatus(Integer.valueOf(1));
            role.setSort(Integer.valueOf(r.sort()));
            role.setDescription(r.desc());
            role.setCreatedBy(Long.valueOf(opId));
            role.setUpdatedBy(Long.valueOf(opId));
            this.sysRoleRepository.save(role);
            log.info("\u5df2\u521b\u5efa\u5e73\u53f0\u89d2\u8272\uff1a{} ({})", (Object)r.name(), (Object)r.code());
        }
    }

    /*
     * 账号权限重构（批次 3a，Task 3.8）：门户建联盟相关新端点收录（幂等，先判存）。
     * 覆盖 T3.3/T3.4/T3.6 交付端点，路径对齐 sys_api 既有 :id 模板格式（与 ApiPermissionService.pathMatches 一致）：
     *  - /league/create-request/list            GET
     *  - /league/create-request/:id/approve     POST
     *  - /league/create-request/:id/reject      POST
     *  - /league/:id/owners                     GET
     *  - /league/:id/owner/assign               POST
     *  - /league/:id/owner/:userId              DELETE
     *  - /account/player-profile                GET / POST
     *  - /account/player-profile/:playerId      PUT
     */
    private void ensurePortalProvisionApisIfNeeded() {
        long opId = this.sysUserRepository.findByUsernameAndDeletedAtIsNull("admin").map(BaseEntity::getId).orElse(1L);
        List<ApiDef> apis = List.of(new ApiDef("/league/create-request/list", "GET", "查询门户建联盟申请列表", "联盟管理"), new ApiDef("/league/create-request/:id/approve", "POST", "审核通过门户建联盟申请", "联盟管理"), new ApiDef("/league/create-request/:id/reject", "POST", "审核驳回门户建联盟申请", "联盟管理"), new ApiDef("/league/:id/owners", "GET", "查询联盟主办方列表", "联盟管理"), new ApiDef("/league/:id/owner/assign", "POST", "指派联盟主办方", "联盟管理"), new ApiDef("/league/:id/owner/:userId", "DELETE", "解除联盟主办方", "联盟管理"), new ApiDef("/account/player-profile", "GET", "查询本人球员档案", "球员管理"), new ApiDef("/account/player-profile", "POST", "球员自助建档", "球员管理"), new ApiDef("/account/player-profile/:playerId", "PUT", "编辑本人球员档案", "球员管理"));
        ArrayList<SysApi> existing = new ArrayList<SysApi>(this.sysApiRepository.findAll());
        int added = 0;
        for (ApiDef a : apis) {
            boolean exists = existing.stream().anyMatch(e -> a.path.equals(e.getPath()) && a.method.equalsIgnoreCase(e.getMethod()));
            if (exists) continue;
            SysApi api = new SysApi();
            api.setPath(a.path);
            api.setMethod(a.method);
            api.setDescription(a.desc);
            api.setGroupName(a.group);
            api.setCreatedBy(Long.valueOf(opId));
            api.setUpdatedBy(Long.valueOf(opId));
            existing.add((SysApi)this.sysApiRepository.save(api));
            ++added;
        }
        if (added > 0) {
            log.info("已补录门户建联盟端点 {} 条（幂等判存）", (Object)added);
        }
    }

    /*
     * 账号权限重构（批次 3a，Task 3.8）：门户角色（member / team_manager / league_organizer）绑定。
     * 幂等、仅补绑不清理：role_menu / role_api 均按既有绑定判存后插入，绝不删除/覆盖既有绑定。
     * 初始分支与升级分支均调用（见 run）。
     */
    private void ensurePortalRoleBindingsIfNeeded(long opId) {
        this.bindRoleMenusAndButtons(opId, "team_manager", PORTAL_TEAM_MANAGER_MENU_PATHS, PORTAL_TEAM_MANAGER_PERMISSIONS);
        this.bindRoleMenusAndButtons(opId, "league_organizer", PORTAL_LEAGUE_ORGANIZER_MENU_PATHS, PORTAL_LEAGUE_ORGANIZER_PERMISSIONS);
        this.bindRoleApis(opId, "member", InitDataRunner::isApiAllowedForMember);
        this.bindRoleApis(opId, "team_manager", InitDataRunner::isApiAllowedForTeamManager);
        this.bindRoleApis(opId, "league_organizer", InitDataRunner::isApiAllowedForLeagueOrganizer);
    }

    /*
     * 账号权限重构（批次 7 / #154）：门户角色菜单「预设收敛」。
     * 背景：存量库（生产备份恢复）中 team_manager / league_organizer 残留大量历史 role_menu 绑定，
     *       致受限角色可见菜单远超设计、登录落点错。此处在引导启动时硬删「不在设计集」的绑定行。
     * 边界：仅动平台门户角色（tenantId NULL）的 sys_role_menu；不触碰 member/admin/guest/tenant_admin；
     *       不触碰租户级覆盖表（bs_tenant_role_menu / bs_tenant_role_menu_config）；不删 sys_menu 本体。
     * 幂等：设计集内保留、超集移除；二次启动零删除。
     */
    private void ensurePortalRolesPruneExtraMenusIfNeeded() {
        this.prunePortalRoleExtraMenus("team_manager", PORTAL_TEAM_MANAGER_MENU_PATHS, PORTAL_TEAM_MANAGER_PERMISSIONS);
        this.prunePortalRoleExtraMenus("league_organizer", PORTAL_LEAGUE_ORGANIZER_MENU_PATHS, PORTAL_LEAGUE_ORGANIZER_PERMISSIONS);
    }

    private void prunePortalRoleExtraMenus(String roleCode, List<String> menuPaths, List<String> permissions) {
        SysRole role = this.sysRoleRepository.findByTenantIdIsNullAndCode(roleCode).orElse(null);
        if (role == null) {
            return;
        }
        List<SysMenu> all = this.sysMenuRepository.findAll();
        Set<Long> designSet = InitDataRunner.resolveDesignMenuIds(all, menuPaths, permissions);
        if (designSet.isEmpty()) {
            log.warn("门户角色预设菜单设计集为空，跳过收敛以防误删全部绑定（role={}）", (Object)roleCode);
            return;
        }
        List<SysRoleMenu> bound = this.sysRoleMenuRepository.findByRoleId(role.getId());
        List<SysRoleMenu> extra = bound.stream().filter(rm -> rm.getMenuId() == null || !designSet.contains(rm.getMenuId())).collect(Collectors.toList());
        if (extra.isEmpty()) {
            return;
        }
        this.sysRoleMenuRepository.deleteAllInBatch(extra);
        log.info("已收敛门户角色超出预设的菜单绑定 {} 条（role={}）", (Object)extra.size(), (Object)roleCode);
    }

    /*
     * 计算「预设设计集」菜单 ID 全集：path 清单 + 按钮 permission 清单 → 种子菜单 id → 沿 parentId 展开祖先目录。
     * 补绑（bindRoleMenusAndButtons）与收敛（prunePortalRoleExtraMenus）共用同一口径，杜绝第二套解析。
     * path/permission 须与菜单种子逐字一致（精确匹配，大小写敏感）；祖先展开复用 addMenuAncestors。
     */
    private static Set<Long> resolveDesignMenuIds(List<SysMenu> all, List<String> menuPaths, List<String> permissions) {
        Map<Long, SysMenu> byId = all.stream().filter(m -> m.getId() != null).collect(Collectors.toMap(BaseEntity::getId, m -> m, (a, b) -> a));
        HashSet<String> pathSet = new HashSet<String>(menuPaths);
        HashSet<String> permSet = new HashSet<String>(permissions);
        HashSet<Long> seedIds = new HashSet<Long>();
        for (SysMenu m : all) {
            if (m.getId() == null) continue;
            if (m.getPath() != null && pathSet.contains(m.getPath())) {
                seedIds.add(m.getId());
            }
            if (m.getPermission() != null && permSet.contains(m.getPermission())) {
                seedIds.add(m.getId());
            }
        }
        HashSet<Long> withAncestors = new HashSet<Long>(seedIds);
        for (Long mid : seedIds) {
            InitDataRunner.addMenuAncestors(mid, byId, withAncestors);
        }
        return withAncestors;
    }

    /*
     * 按菜单 path 与按钮 permission 收集种子菜单 id → 沿 parentId 展开父级目录 → role_menu 判存插入（仅增不删）。
     * 父级展开复用 addMenuAncestors（与 collectTenantAdminDefaultMenuIds 同源）；设计集解析复用 resolveDesignMenuIds。
     */
    private void bindRoleMenusAndButtons(long opId, String roleCode, List<String> menuPaths, List<String> permissions) {
        SysRole role = this.sysRoleRepository.findByTenantIdIsNullAndCode(roleCode).orElse(null);
        if (role == null) {
            return;
        }
        List<SysMenu> all = this.sysMenuRepository.findAll();
        /* 预设设计集解析与收敛同源：resolveDesignMenuIds（path/permission → 种子 id → 祖先展开）。 */
        Set<Long> withAncestors = InitDataRunner.resolveDesignMenuIds(all, menuPaths, permissions);
        Set<Long> bound = this.sysRoleMenuRepository.findByRoleId(role.getId()).stream().map(SysRoleMenu::getMenuId).collect(Collectors.toCollection(HashSet::new));
        int added = 0;
        for (Long mid : withAncestors) {
            if (mid == null || bound.contains(mid)) continue;
            SysRoleMenu rm = new SysRoleMenu();
            rm.setRoleId(role.getId());
            rm.setMenuId(mid);
            rm.setCreatedBy(Long.valueOf(opId));
            rm.setUpdatedBy(Long.valueOf(opId));
            this.sysRoleMenuRepository.save(rm);
            bound.add(mid);
            ++added;
        }
        if (added > 0) {
            log.info("已为门户角色补绑 {} 个菜单/按钮节点（role={}）", (Object)added, (Object)roleCode);
        }
    }

    /*
     * 遍历 sys_api，按谓词判存补绑 role_api（幂等，仅增不删）。
     */
    private void bindRoleApis(long opId, String roleCode, Predicate<SysApi> allowed) {
        SysRole role = this.sysRoleRepository.findByTenantIdIsNullAndCode(roleCode).orElse(null);
        if (role == null) {
            return;
        }
        Set<Long> bound = this.sysRoleApiRepository.findByRoleId(role.getId()).stream().map(SysRoleApi::getApiId).collect(Collectors.toCollection(HashSet::new));
        List<SysApi> all = this.sysApiRepository.findAll();
        int added = 0;
        for (SysApi a : all) {
            if (a.getId() == null || bound.contains(a.getId()) || !allowed.test(a)) continue;
            SysRoleApi ra = new SysRoleApi();
            ra.setRoleId(role.getId());
            ra.setApiId(a.getId());
            ra.setCreatedBy(Long.valueOf(opId));
            ra.setUpdatedBy(Long.valueOf(opId));
            this.sysRoleApiRepository.save(ra);
            bound.add(a.getId());
            ++added;
        }
        if (added > 0) {
            log.info("已为门户角色补绑 {} 个 API（role={}）", (Object)added, (Object)roleCode);
        }
    }

    /*
     * 认领审核面判定：/account/player-claims/:id/approve|reject。
     * 设计意图（§8.2）：球员认领审核授予球队管理员 + 管理员，会员不授——
     * 故 member 谓词显式排除之；tm/lo 谓词显式包含之（见 isApiAllowedForTeamManager）。
     */
    private static boolean isPlayerClaimReviewPath(String p) {
        return p != null && p.startsWith("/account/player-claims/") && (p.endsWith("/approve") || p.endsWith("/reject"));
    }

    /** 电子秩序册（Issue #310）：球队侧自助路径 /event/:eventId/teams/:teamId/{confirm|decline|roster|withdraw}。 */
    private static boolean isEventTeamSelfServicePath(String p) {
        return p != null && p.startsWith("/event/") && p.contains("/teams/")
                && (p.endsWith("/confirm") || p.endsWith("/decline") || p.endsWith("/roster") || p.endsWith("/withdraw"));
    }

    /**
     * 任务 #36：team_manager 快速纪录链路授权——「明确列举」5 个已登录 sys_api 端点。
     * <p>刻意不用 startsWith("/game") 整包放行（否则 create/update/delete/save-result 一并泄露）。
     * 注意 roster-players 不被 isEventTeamSelfServicePath 命中（后者只匹配 /roster），故须另列。</p>
     * <p>既有库的 sys_role_api 补绑由 Flyway V20261211120000 负责（只改种子码对既有环境无效）。</p>
     */
    private static boolean isTeamManagerRecordApi(SysApi a) {
        String p = a.getPath();
        String m = a.getMethod();
        if (p == null || m == null) {
            return false;
        }
        if ("/game/:id".equals(p) && "GET".equalsIgnoreCase(m)) return true;
        if ("/game/:gameId/stats".equals(p) && "GET".equalsIgnoreCase(m)) return true;
        if ("/game/:id/save-live".equals(p) && "POST".equalsIgnoreCase(m)) return true;
        if ("/game/:id/lineup-snapshot".equals(p) && "POST".equalsIgnoreCase(m)) return true;
        return "/event/:eventId/teams/:teamId/roster-players".equals(p) && "GET".equalsIgnoreCase(m);
    }

    /* member：仅自助端点（本人档案 /account/*、门户公开能力 /portal/*）+ MY TEAM 名册球员数据只读；显式排除认领审核面（会员不授审核）。 */
    private static boolean isApiAllowedForMember(SysApi a) {
        String p = a.getPath();
        if (p == null || p.isBlank()) {
            return false;
        }
        if (InitDataRunner.isPlayerClaimReviewPath(p)) {
            return false;
        }
        if ("/team/:teamId/player-stats".equals(p) && "GET".equalsIgnoreCase(a.getMethod())) {
            return true;
        }
        return p.startsWith("/account/") || p.startsWith("/portal/");
    }

    /* team_manager：member 集 + 阵容模板 + 球员只读（/player/list、/player/team-options）+ /team/ 前缀（排除 /team/delete，不授删除）。 */
    private static boolean isApiAllowedForTeamManager(SysApi a) {
        String p = a.getPath();
        if (p == null || p.isBlank()) {
            return false;
        }
        /* 任务 #36：快速纪录链路 5 个已登录端点——明确列举，绝不以 startsWith("/game") 整包放行。 */
        if (InitDataRunner.isTeamManagerRecordApi(a)) {
            return true;
        }
        /* 认领审核面：授予球队管理员/赛事主办方（勿随 member 排除而丢失）——须置于 member 判定之前。 */
        if (InitDataRunner.isPlayerClaimReviewPath(p)) {
            return true;
        }
        if (InitDataRunner.isApiAllowedForMember(a)) {
            return true;
        }
        if (p.startsWith("/lineup-template")) {
            return true;
        }
        if (p.startsWith("/team/")) {
            /* 不授删除；不授批量建队（仅联盟主办方，见 league_organizer 谓词）。 */
            return !p.startsWith("/team/delete") && !p.startsWith("/team/batch-create");
        }
        /* 电子秩序册（Issue #310）：球队侧自助路径（确认/谢绝/名单查看与提交/撤销报名）授予球队管理员；邀请/移除/锁定等赛事侧不授。 */
        if (InitDataRunner.isEventTeamSelfServicePath(p)) {
            return true;
        }
        return "/player/team-options".equals(p) || "/player/list".equals(p) || "/player/import".equals(p)
                || p.startsWith("/player/remove-from-team");
    }

    /* league_organizer：team_manager 集 + 联盟/赛事/比赛；排除联盟主办方管理（/league/*owner*）与建联盟审核（/league/create-request/*，仅管理员）。 */
    private static boolean isApiAllowedForLeagueOrganizer(SysApi a) {
        String p = a.getPath();
        if (p == null || p.isBlank()) {
            return false;
        }
        if (p.startsWith("/league/create-request")) {
            return false;
        }
        if (p.startsWith("/league/") && p.contains("/owner")) {
            return false;
        }
        /* 球队负责人管理弹窗：主办方需检索用户（/sys/user/list 与 /sys/user/:id 只读两端点，最小放开）。 */
        if ("/sys/user/list".equals(p) || "/sys/user/:id".equals(p)) {
            return "GET".equalsIgnoreCase(a.getMethod());
        }
        /* 批量建队：仅联盟主办方（上方已排除 /team/delete；team_manager 谓词不授该端点）。 */
        if (p.startsWith("/team/batch-create")) {
            return true;
        }
        if (InitDataRunner.isApiAllowedForTeamManager(a)) {
            return true;
        }
        return p.startsWith("/league") || p.startsWith("/event") || p.startsWith("/game");
    }

    private void ensureAdminRoleBindsAllApisIfNeeded() {
        SysRole adminRole = this.sysRoleRepository.findByTenantIdIsNullAndCode("admin").orElse(null);
        if (adminRole == null) {
            return;
        }
        Set<Long> bound = this.sysRoleApiRepository.findByRoleId(adminRole.getId()).stream().map(SysRoleApi::getApiId).collect(Collectors.toCollection(HashSet::new));
        List<SysApi> all = this.sysApiRepository.findAll();
        long opUserId = this.sysUserRepository.findByUsernameAndDeletedAtIsNull("admin").map(BaseEntity::getId).orElse(1L);
        int added = 0;
        for (SysApi a : all) {
            if (bound.contains(a.getId())) continue;
            SysRoleApi ra = new SysRoleApi();
            ra.setRoleId(adminRole.getId());
            ra.setApiId(a.getId());
            ra.setCreatedBy(Long.valueOf(opUserId));
            ra.setUpdatedBy(Long.valueOf(opUserId));
            this.sysRoleApiRepository.save(ra);
            bound.add(a.getId());
            ++added;
        }
        if (added > 0) {
            log.info("\u5df2\u4e3a\u8d85\u7ea7\u7ba1\u7406\u5458\u89d2\u8272\u8865\u7ed1 {} \u4e2a API\uff08\u542b\u65b0\u589e\u63a5\u53e3\uff09", (Object)added);
        }
    }

    private void ensureTenantAdminRoleBindsAllowedApisIfNeeded() {
        SysRole role = this.sysRoleRepository.findByTenantIdIsNullAndCode("tenant_admin").orElse(null);
        if (role == null) {
            return;
        }
        Set<Long> bound = this.sysRoleApiRepository.findByRoleId(role.getId()).stream().map(SysRoleApi::getApiId).collect(Collectors.toCollection(HashSet::new));
        List<SysApi> all = this.sysApiRepository.findAll();
        long opUserId = this.sysUserRepository.findByUsernameAndDeletedAtIsNull("admin").map(BaseEntity::getId).orElse(1L);
        int added = 0;
        for (SysApi a : all) {
            if (!InitDataRunner.isApiAllowedForTenantAdmin((SysApi)a) || bound.contains(a.getId())) continue;
            SysRoleApi ra = new SysRoleApi();
            ra.setRoleId(role.getId());
            ra.setApiId(a.getId());
            ra.setCreatedBy(Long.valueOf(opUserId));
            ra.setUpdatedBy(Long.valueOf(opUserId));
            this.sysRoleApiRepository.save(ra);
            bound.add(a.getId());
            ++added;
        }
        if (added > 0) {
            log.info("\u5df2\u4e3a\u79df\u6237\u7ba1\u7406\u5458\u89d2\u8272\u8865\u7ed1 {} \u4e2a API\uff08\u767d\u540d\u5355\u5185\u65b0\u589e\uff09", (Object)added);
        }
    }

    private void ensureStadiumMenuIfNeeded() {
        boolean alreadyBound;
        boolean exists = this.sysMenuRepository.findAll().stream().anyMatch(m -> "/admin/stadiums".equals(m.getPath()));
        if (exists) {
            return;
        }
        List<SysMenu> all = this.sysMenuRepository.findAll();
        SysMenu businessRoot = all.stream().filter(m -> "/business".equals(m.getPath()) || "\u4e1a\u52a1\u7ba1\u7406".equals(m.getTitle())).findFirst().orElse(null);
        if (businessRoot == null) {
            return;
        }
        long createdBy = all.stream().map(BaseEntity::getCreatedBy).filter(id -> id != null && id > 0L).findFirst().orElse(1L);
        SysMenu stadiumMenu = this.menu(businessRoot.getId(), "\u7403\u573a\u7ba1\u7406", "\u7403\u573a\u7ba1\u7406", "/admin/stadiums", "AdminStadiums", "views/admin/business/Stadiums.vue", "Place", 7, createdBy);
        SysMenu savedMenu = (SysMenu)this.sysMenuRepository.save(stadiumMenu);
        SysRole adminRole = this.sysRoleRepository.findByTenantIdIsNullAndCode("admin").orElse(null);
        if (adminRole != null && !(alreadyBound = this.sysRoleMenuRepository.findByRoleId(adminRole.getId()).stream().anyMatch(rm -> savedMenu.getId().equals(rm.getMenuId())))) {
            SysRoleMenu rm2 = new SysRoleMenu();
            rm2.setRoleId(adminRole.getId());
            rm2.setMenuId(savedMenu.getId());
            this.sysRoleMenuRepository.save(rm2);
            log.info("\u5df2\u8865\u63d2\u83dc\u5355\uff1a\u7403\u573a\u7ba1\u7406");
        }
    }

    private void ensureDefaultStadiumsIfEmpty(long operatorId) {
        if (this.stadiumRepository.countByDeletedAtIsNull() > 0L) {
            return;
        }
        LocalDateTime now = LocalDateTime.now();
        long tid = this.resolveSeedTenantId();
        for (Stadium s : InitDataRunner.defaultStadiumSeeds()) {
            s.setTenantId(Long.valueOf(tid));
            s.setCreatedBy(Long.valueOf(operatorId));
            s.setUpdatedBy(Long.valueOf(operatorId));
            s.setCreatedAt(now);
            s.setUpdatedAt(now);
            this.stadiumRepository.save(s);
        }
        log.info("\u5df2\u521d\u59cb\u5316\u9ed8\u8ba4\u7403\u573a\u6570\u636e\uff084 \u6761\uff09");
    }

    private static Point gcjPoint(double lng, double lat) {
        return GEOM_4326.createPoint(new Coordinate(lng, lat));
    }

    private static List<Stadium> defaultStadiumSeeds() {
        ArrayList<Stadium> list = new ArrayList<Stadium>();
        list.add(InitDataRunner.stadium("\u4e2d\u5c71\u718a\u732b\u7eaa\u5ff5\u7403\u573a", "\u718a\u732b\u7eaa\u5ff5\u7403\u573a", "Panda Memorial Field", "\u5e7f\u4e1c\u7701", "\u4e2d\u5c71\u5e02", "\u5c0f\u6984\u9547", "442000118", "528415", "\u5c0f\u6984\u9547\u4e1c\u5347\u7247\u540c\u5fb7\u8857\uff09", (Point)InitDataRunner.gcjPoint((double)113.29682, (double)22.61505), (StadiumLevel)StadiumLevel.A, (int)3000, (int)1000, (int)100, (int)122, (int)100, (TurfType)TurfType.NATURAL));
        list.add(InitDataRunner.stadium("\u4e2d\u5c71\u4e1c\u5347\u4e2d\u5b66\u7403\u573a", "\u4e1c\u5347\u4e2d\u5b66\u7403\u573a", "Dongsheng HS Field", "\u5e7f\u4e1c\u7701", "\u4e2d\u5c71\u5e02", "\u5c0f\u6984\u9547", "442000118", "528414", "\u4e1c\u5347\u5927\u905328\u53f7\u4e2d\u5c71\u5e02\u4e1c\u5347\u9ad8\u7ea7\u4e2d\u5b66", (Point)InitDataRunner.gcjPoint((double)113.29095, (double)22.61038), (StadiumLevel)StadiumLevel.B, (int)800, (int)400, (int)97, (int)120, (int)97, (TurfType)TurfType.NATURAL));
        list.add(InitDataRunner.stadium("\u5e7f\u5dde\u5e7f\u4f53\u68d2\u7403\u573a", "\u5e7f\u4f53\u68d2\u7403\u573a", "GZSU Baseball Field", "\u5e7f\u4e1c\u7701", "\u5e7f\u5dde\u5e02", "\u5929\u6cb3\u533a", "440106", "510500", "\u5e7f\u5dde\u5927\u9053\u4e2d1268\u53f7\u5e7f\u5dde\u4f53\u80b2\u5b66\u9662\u4e3b\u6821\u533a\u6821\u5185\u68d2\u7403\u573a", (Point)InitDataRunner.gcjPoint((double)113.31805, (double)23.15218), (StadiumLevel)StadiumLevel.B, (int)1500, (int)800, (int)100, (int)122, (int)100, (TurfType)TurfType.NATURAL));
        list.add(InitDataRunner.stadium("\u6df1\u5733\u4e2d\u5c71\u516c\u56ed\u68d2\u7403\u573a", "\u4e2d\u5c71\u516c\u56ed\u68d2\u7403\u573a", "Zhongshan Park SZ", "\u5e7f\u4e1c\u7701", "\u6df1\u5733\u5e02", "\u5357\u5c71\u533a", "440305", "518052", "\u5357\u5c71\u5927\u90533109\u53f7\u6df1\u5733\u4e2d\u5c71\u516c\u56ed\u5185", (Point)InitDataRunner.gcjPoint((double)113.92655, (double)22.53612), (StadiumLevel)StadiumLevel.A, (int)2500, (int)1200, (int)100, (int)125, (int)100, (TurfType)TurfType.NATURAL));
        return list;
    }

    private static Stadium stadium(String name, String shortName, String shortNameEn, String province, String city, String district, String districtAdcode, String postalCode, String addressDetail, Point location, StadiumLevel level, int capacityTotal, int seatingCapacity, int leftM, int centerM, int rightM, TurfType turfType) {
        Stadium s = new Stadium();
        s.setName(name);
        s.setShortName(shortName);
        s.setShortNameEn(shortNameEn);
        s.setAddrProvince(province);
        s.setAddrCity(city);
        s.setAddrDistrict(district);
        s.setAddrDistrictAdcode(districtAdcode);
        s.setPostalCode(postalCode);
        s.setAddressDetail(addressDetail);
        s.setLocation(location);
        s.setLevel(level);
        s.setOperatingStatus(StadiumOperatingStatus.IN_USE);
        s.setCapacityTotal(Integer.valueOf(capacityTotal));
        s.setSeatingCapacity(Integer.valueOf(seatingCapacity));
        s.setFieldDistanceLeftM(Integer.valueOf(leftM));
        s.setFieldDistanceCenterM(Integer.valueOf(centerM));
        s.setFieldDistanceRightM(Integer.valueOf(rightM));
        s.setTurfType(turfType);
        s.setRoofType(RoofType.OPEN);
        return s;
    }

    private void ensureArticleMenuIfNeeded() {
        boolean exists = this.sysMenuRepository.findAll().stream().anyMatch(m -> "/admin/articles".equals(m.getPath()));
        if (exists) {
            return;
        }
        List<SysMenu> all = this.sysMenuRepository.findAll();
        SysMenu systemRoot = all.stream().filter(m -> "/system".equals(m.getPath()) || "\u7cfb\u7edf\u7ba1\u7406".equals(m.getTitle())).findFirst().orElse(null);
        if (systemRoot == null) {
            return;
        }
        long createdBy = all.stream().map(BaseEntity::getCreatedBy).filter(id -> id != null && id > 0L).findFirst().orElse(1L);
        SysMenu articleMenu = this.menu(systemRoot.getId(), "\u6587\u7ae0\u7ba1\u7406", "\u6587\u7ae0\u7ba1\u7406", "/admin/articles", "AdminArticles", "views/admin/business/Content.vue", "Document", 5, createdBy);
        SysMenu saved = (SysMenu)this.sysMenuRepository.save(articleMenu);
        SysRole adminRole = this.sysRoleRepository.findByTenantIdIsNullAndCode("admin").orElse(null);
        if (adminRole != null) {
            this.bindMenuToAdminIfNeeded(adminRole.getId().longValue(), saved.getId().longValue());
        }
        log.info("\u5df2\u8865\u63d2\u83dc\u5355\uff1a\u6587\u7ae0\u7ba1\u7406");
    }

    private void ensureHistoryRecordMenuIfNeeded() {
        boolean alreadyBound;
        List<SysMenu> all = this.sysMenuRepository.findAll();
        SysMenu existed = all.stream().filter(m -> "/admin/history-records".equals(m.getPath()) || "/admin/personnel-changes".equals(m.getPath()) || "AdminHistoryRecords".equals(m.getRouteName()) || "AdminPersonnelChanges".equals(m.getRouteName()) || "views/admin/business/HistoryRecordList.vue".equals(m.getComponent()) || "views/admin/business/PersonnelChangeList.vue".equals(m.getComponent())).findFirst().orElse(null);
        if (existed != null) {
            boolean changed = false;
            if (!"\u6cbf\u9769\u8bb0\u5f55".equals(existed.getName())) {
                existed.setName("\u6cbf\u9769\u8bb0\u5f55");
                changed = true;
            }
            if (!"\u6cbf\u9769\u8bb0\u5f55".equals(existed.getTitle())) {
                existed.setTitle("\u6cbf\u9769\u8bb0\u5f55");
                changed = true;
            }
            if (!"/admin/history-records".equals(existed.getPath())) {
                existed.setPath("/admin/history-records");
                changed = true;
            }
            if (!"AdminHistoryRecords".equals(existed.getRouteName())) {
                existed.setRouteName("AdminHistoryRecords");
                changed = true;
            }
            if (!"views/admin/business/HistoryRecordList.vue".equals(existed.getComponent())) {
                existed.setComponent("views/admin/business/HistoryRecordList.vue");
                changed = true;
            }
            if (changed) {
                this.sysMenuRepository.save(existed);
            }
            return;
        }
        SysMenu businessRoot = all.stream().filter(m -> "/business".equals(m.getPath()) || "\u4e1a\u52a1\u7ba1\u7406".equals(m.getTitle())).findFirst().orElse(null);
        if (businessRoot == null) {
            return;
        }
        long createdBy = all.stream().map(BaseEntity::getCreatedBy).filter(id -> id != null && id > 0L).findFirst().orElse(1L);
        SysMenu personnelMenu = this.menu(businessRoot.getId(), "\u6cbf\u9769\u8bb0\u5f55", "\u6cbf\u9769\u8bb0\u5f55", "/admin/history-records", "AdminHistoryRecords", "views/admin/business/HistoryRecordList.vue", "DocumentCopy", 4, createdBy);
        SysMenu savedMenu = (SysMenu)this.sysMenuRepository.save(personnelMenu);
        SysRole adminRole = this.sysRoleRepository.findByTenantIdIsNullAndCode("admin").orElse(null);
        if (adminRole != null && !(alreadyBound = this.sysRoleMenuRepository.findByRoleId(adminRole.getId()).stream().anyMatch(rm -> savedMenu.getId().equals(rm.getMenuId())))) {
            SysRoleMenu rm2 = new SysRoleMenu();
            rm2.setRoleId(adminRole.getId());
            rm2.setMenuId(savedMenu.getId());
            this.sysRoleMenuRepository.save(rm2);
            log.info("\u5df2\u8865\u63d2\u83dc\u5355\uff1a\u6cbf\u9769\u8bb0\u5f55");
        }
    }

    private void ensureHighlightMomentMenuIfNeeded() {
        boolean exists = this.sysMenuRepository.findAll().stream().anyMatch(m -> "/admin/highlight-moments".equals(m.getPath()));
        if (exists) {
            return;
        }
        List<SysMenu> all = this.sysMenuRepository.findAll();
        SysMenu businessRoot = all.stream().filter(m -> "/business".equals(m.getPath()) || "\u4e1a\u52a1\u7ba1\u7406".equals(m.getTitle())).findFirst().orElse(null);
        if (businessRoot == null) {
            return;
        }
        long createdBy = all.stream().map(BaseEntity::getCreatedBy).filter(id -> id != null && id > 0L).findFirst().orElse(1L);
        int maxSort = all.stream().filter(m -> businessRoot.getId().equals(m.getParentId())).mapToInt(m -> m.getSort() != null ? m.getSort() : 0).max().orElse(0);
        SysMenu highlightMenu = this.menu(businessRoot.getId(), "\u9ad8\u5149\u65f6\u523b", "\u9ad8\u5149\u65f6\u523b", "/admin/highlight-moments", "AdminHighlightMoments", "views/admin/business/HighlightMomentList.vue", "VideoPlay", maxSort + 1, createdBy);
        SysMenu savedMenu = (SysMenu)this.sysMenuRepository.save(highlightMenu);
        SysRole adminRole = this.sysRoleRepository.findByTenantIdIsNullAndCode("admin").orElse(null);
        if (adminRole != null) {
            this.bindMenuToAdminIfNeeded(adminRole.getId().longValue(), savedMenu.getId().longValue());
        }
    }

    private void ensureLineupTemplateMenuIfNeeded() {
        boolean exists = this.sysMenuRepository.findAll().stream().anyMatch(m -> "/admin/lineup-templates".equals(m.getPath()));
        if (exists) {
            return;
        }
        List<SysMenu> all = this.sysMenuRepository.findAll();
        SysMenu businessRoot = all.stream().filter(m -> "/business".equals(m.getPath()) || "\u4e1a\u52a1\u7ba1\u7406".equals(m.getTitle())).findFirst().orElse(null);
        if (businessRoot == null) {
            return;
        }
        long createdBy = all.stream().map(BaseEntity::getCreatedBy).filter(id -> id != null && id > 0L).findFirst().orElse(1L);
        int maxSort = all.stream().filter(m -> businessRoot.getId().equals(m.getParentId())).mapToInt(m -> m.getSort() != null ? m.getSort() : 0).max().orElse(0);
        SysMenu lineupMenu = this.menu(businessRoot.getId(), "\u9635\u5bb9\u6a21\u677f", "\u9635\u5bb9\u6a21\u677f", "/admin/lineup-templates", "AdminLineupTemplates", "views/admin/business/LineupTemplates.vue", "Grid", maxSort + 1, createdBy);
        SysMenu savedMenu = (SysMenu)this.sysMenuRepository.save(lineupMenu);
        SysRole adminRole = this.sysRoleRepository.findByTenantIdIsNullAndCode("admin").orElse(null);
        if (adminRole != null) {
            this.bindMenuToAdminIfNeeded(adminRole.getId().longValue(), savedMenu.getId().longValue());
        }
        log.info("\u5df2\u8865\u63d2\u83dc\u5355\uff1a\u9635\u5bb9\u6a21\u677f");
    }

    private void ensurePlayerClaimMenuIfNeeded() {
        boolean exists = this.sysMenuRepository.findAll().stream().anyMatch(m -> "/admin/player-claims".equals(m.getPath()));
        if (exists) {
            return;
        }
        List<SysMenu> all = this.sysMenuRepository.findAll();
        SysMenu businessRoot = all.stream().filter(m -> "/business".equals(m.getPath()) || "\u4e1a\u52a1\u7ba1\u7406".equals(m.getTitle())).findFirst().orElse(null);
        if (businessRoot == null) {
            return;
        }
        long createdBy = all.stream().map(BaseEntity::getCreatedBy).filter(id -> id != null && id > 0L).findFirst().orElse(1L);
        int maxSort = all.stream().filter(m -> businessRoot.getId().equals(m.getParentId())).mapToInt(m -> m.getSort() != null ? m.getSort() : 0).max().orElse(0);
        SysMenu claimMenu = this.menu(businessRoot.getId(), "\u7403\u5458\u8ba4\u9886\u5ba1\u6838", "\u7403\u5458\u8ba4\u9886\u5ba1\u6838", "/admin/player-claims", "AdminPlayerClaimReview", "views/admin/account/PlayerClaimReview.vue", "Stamp", maxSort + 1, createdBy);
        SysMenu savedMenu = (SysMenu)this.sysMenuRepository.save(claimMenu);
        SysRole adminRole = this.sysRoleRepository.findByTenantIdIsNullAndCode("admin").orElse(null);
        if (adminRole != null) {
            this.bindMenuToAdminIfNeeded(adminRole.getId().longValue(), savedMenu.getId().longValue());
        }
        log.info("\u5df2\u8865\u63d2\u83dc\u5355\uff1a\u7403\u5458\u8ba4\u9886\u5ba1\u6838");
    }

    private void ensureTenantManagementMenusIfNeeded() {
        boolean hasTenants = this.sysMenuRepository.findAll().stream().anyMatch(m -> "/admin/tenants".equals(m.getPath()));
        if (hasTenants) {
            return;
        }
        List<SysMenu> all = this.sysMenuRepository.findAll();
        SysMenu systemRoot = all.stream().filter(m -> "/system".equals(m.getPath()) || "\u7cfb\u7edf\u7ba1\u7406".equals(m.getTitle())).findFirst().orElse(null);
        if (systemRoot == null) {
            return;
        }
        long createdBy = all.stream().map(BaseEntity::getCreatedBy).filter(id -> id != null && id > 0L).findFirst().orElse(1L);
        SysRole adminRole = this.sysRoleRepository.findByTenantIdIsNullAndCode("admin").orElse(null);
        SysMenu m2 = this.menu(systemRoot.getId(), "\u79df\u6237\u7ba1\u7406", "\u79df\u6237\u7ba1\u7406", "/admin/tenants", "AdminTenants", "views/admin/system/Tenants.vue", "OfficeBuilding", 1, createdBy);
        m2 = (SysMenu)this.sysMenuRepository.save(m2);
        if (adminRole != null) {
            this.bindMenuToAdminIfNeeded(adminRole.getId().longValue(), m2.getId().longValue());
        }
        log.info("\u5df2\u8865\u63d2\u83dc\u5355\uff1a\u79df\u6237\u7ba1\u7406");
    }

    private void bindMenuToAdminIfNeeded(long roleId, long menuId) {
        boolean already = this.sysRoleMenuRepository.findByRoleId(Long.valueOf(roleId)).stream().anyMatch(rm -> Objects.equals(menuId, rm.getMenuId()));
        if (already) {
            return;
        }
        SysRoleMenu rm2 = new SysRoleMenu();
        rm2.setRoleId(Long.valueOf(roleId));
        rm2.setMenuId(Long.valueOf(menuId));
        this.sysRoleMenuRepository.save(rm2);
    }

    private void ensureMediaIconGalleryMenusAndApisIfNeeded() {
        SysMenu saved;
        SysMenu m2;
        int maxSort;
        long opId = this.sysUserRepository.findByUsernameAndDeletedAtIsNull("admin").map(BaseEntity::getId).orElse(1L);
        List<ApiDef> apis = List.of(new ApiDef("/sys/media-icon/list", "GET", "\u67e5\u8be2 SVG \u56fe\u6807\u5217\u8868", "\u56fe\u6807\u7ba1\u7406"), new ApiDef("/sys/media-icon/:id", "GET", "\u67e5\u8be2 SVG \u56fe\u6807\u8be6\u60c5", "\u56fe\u6807\u7ba1\u7406"), new ApiDef("/sys/media-icon/create", "POST", "\u521b\u5efa SVG \u56fe\u6807", "\u56fe\u6807\u7ba1\u7406"), new ApiDef("/sys/media-icon/update/:id", "PUT", "\u66f4\u65b0 SVG \u56fe\u6807", "\u56fe\u6807\u7ba1\u7406"), new ApiDef("/sys/media-icon/delete/:id", "DELETE", "\u5220\u9664 SVG \u56fe\u6807", "\u56fe\u6807\u7ba1\u7406"), new ApiDef("/sys/media-icon/upload", "POST", "\u4e0a\u4f20 SVG \u6587\u4ef6", "\u56fe\u6807\u7ba1\u7406"), new ApiDef("/sys/media-gallery/list", "GET", "\u67e5\u8be2\u56fe\u5e93\u5217\u8868", "\u56fe\u5e93\u7ba1\u7406"), new ApiDef("/sys/media-gallery/:id", "GET", "\u67e5\u8be2\u56fe\u5e93\u9879\u8be6\u60c5", "\u56fe\u5e93\u7ba1\u7406"), new ApiDef("/sys/media-gallery/create", "POST", "\u521b\u5efa\u56fe\u5e93\u9879", "\u56fe\u5e93\u7ba1\u7406"), new ApiDef("/sys/media-gallery/update/:id", "PUT", "\u66f4\u65b0\u56fe\u5e93\u9879", "\u56fe\u5e93\u7ba1\u7406"), new ApiDef("/sys/media-gallery/delete/:id", "DELETE", "\u5220\u9664\u56fe\u5e93\u9879", "\u56fe\u5e93\u7ba1\u7406"));
        ArrayList<SysApi> existingApis = new ArrayList<SysApi>(this.sysApiRepository.findAll());
        for (ApiDef a : apis) {
            boolean exists = existingApis.stream().anyMatch(e -> a.path.equals(e.getPath()) && a.method.equalsIgnoreCase(e.getMethod()));
            if (exists) continue;
            SysApi api = new SysApi();
            api.setPath(a.path);
            api.setMethod(a.method);
            api.setDescription(a.desc);
            api.setGroupName(a.group);
            api.setCreatedBy(Long.valueOf(opId));
            api.setUpdatedBy(Long.valueOf(opId));
            existingApis.add((SysApi)this.sysApiRepository.save(api));
        }
        List<SysMenu> allMenus = this.sysMenuRepository.findAll();
        boolean hasIcons = allMenus.stream().anyMatch(m -> "/admin/media-icons".equals(m.getPath()));
        boolean hasGallery = allMenus.stream().anyMatch(m -> "/admin/media-gallery".equals(m.getPath()));
        if (hasIcons && hasGallery) {
            return;
        }
        SysMenu systemRoot = allMenus.stream().filter(m -> "/system".equals(m.getPath()) || "\u7cfb\u7edf\u7ba1\u7406".equals(m.getTitle())).findFirst().orElse(null);
        if (systemRoot == null) {
            return;
        }
        SysRole adminRole = this.sysRoleRepository.findByTenantIdIsNullAndCode("admin").orElse(null);
        if (!hasIcons) {
            maxSort = this.sysMenuRepository.findAll().stream().filter(m -> systemRoot.getId().equals(m.getParentId())).mapToInt(m -> m.getSort() != null ? m.getSort() : 0).max().orElse(0);
            m2 = this.menu(systemRoot.getId(), "\u56fe\u6807\u7ba1\u7406", "\u56fe\u6807\u7ba1\u7406", "/admin/media-icons", "AdminMediaIcons", "views/admin/system/MediaIcons.vue", "Grid", maxSort + 1, opId);
            saved = (SysMenu)this.sysMenuRepository.save(m2);
            if (adminRole != null) {
                this.bindMenuToAdminIfNeeded(adminRole.getId().longValue(), saved.getId().longValue());
            }
            log.info("\u5df2\u8865\u63d2\u83dc\u5355\uff1a\u56fe\u6807\u7ba1\u7406");
        }
        if (!hasGallery) {
            maxSort = this.sysMenuRepository.findAll().stream().filter(m -> systemRoot.getId().equals(m.getParentId())).mapToInt(m -> m.getSort() != null ? m.getSort() : 0).max().orElse(0);
            m2 = this.menu(systemRoot.getId(), "\u56fe\u5e93\u7ba1\u7406", "\u56fe\u5e93\u7ba1\u7406", "/admin/media-gallery", "AdminMediaGallery", "views/admin/system/MediaGallery.vue", "Picture", maxSort + 1, opId);
            saved = (SysMenu)this.sysMenuRepository.save(m2);
            if (adminRole != null) {
                this.bindMenuToAdminIfNeeded(adminRole.getId().longValue(), saved.getId().longValue());
            }
            log.info("\u5df2\u8865\u63d2\u83dc\u5355\uff1a\u56fe\u5e93\u7ba1\u7406");
        }
    }

    private void ensureTenantApisIfNeeded() {
        long opId = this.sysUserRepository.findByUsernameAndDeletedAtIsNull("admin").map(BaseEntity::getId).orElse(1L);
        List<ApiDef> apis = List.of(new ApiDef("/sys/tenant/list", "GET", "\u67e5\u8be2\u79df\u6237\u5217\u8868", "\u79df\u6237\u7ba1\u7406"), new ApiDef("/sys/tenant/scope-options", "GET", "\u79df\u6237\u6570\u636e\u8303\u56f4\u4e0b\u62c9", "\u79df\u6237\u7ba1\u7406"), new ApiDef("/sys/tenant/my-tenants", "GET", "\u5f53\u524d\u7528\u6237\u79df\u6237\u5217\u8868", "\u79df\u6237\u7ba1\u7406"), new ApiDef("/sys/tenant/:id", "GET", "\u67e5\u8be2\u79df\u6237\u8be6\u60c5", "\u79df\u6237\u7ba1\u7406"), new ApiDef("/sys/tenant/create", "POST", "\u521b\u5efa\u79df\u6237", "\u79df\u6237\u7ba1\u7406"), new ApiDef("/sys/tenant/update/:id", "PUT", "\u66f4\u65b0\u79df\u6237", "\u79df\u6237\u7ba1\u7406"), new ApiDef("/sys/tenant/delete/:id", "DELETE", "\u5220\u9664\u79df\u6237", "\u79df\u6237\u7ba1\u7406"), new ApiDef("/sys/user-tenant/list", "GET", "\u67e5\u8be2\u7528\u6237\u79df\u6237\u6210\u5458", "\u79df\u6237\u7ba1\u7406"), new ApiDef("/sys/user-tenant/replace", "PUT", "\u66ff\u6362\u7528\u6237\u79df\u6237\u6210\u5458", "\u79df\u6237\u7ba1\u7406"), new ApiDef("/sys/user-data-scope", "GET", "\u67e5\u8be2\u7528\u6237\u6570\u636e\u8303\u56f4", "\u79df\u6237\u7ba1\u7406"), new ApiDef("/sys/user-data-scope", "PUT", "\u4fdd\u5b58\u7528\u6237\u6570\u636e\u8303\u56f4", "\u79df\u6237\u7ba1\u7406"), new ApiDef("/auth/switch-tenant", "POST", "\u5207\u6362\u79df\u6237", "\u8ba4\u8bc1"));
        ArrayList<SysApi> existing = new ArrayList<SysApi>(this.sysApiRepository.findAll());
        for (ApiDef a : apis) {
            boolean exists = existing.stream().anyMatch(e -> a.path.equals(e.getPath()) && a.method.equalsIgnoreCase(e.getMethod()));
            if (exists) continue;
            SysApi api = new SysApi();
            api.setPath(a.path);
            api.setMethod(a.method);
            api.setDescription(a.desc);
            api.setGroupName(a.group);
            api.setCreatedBy(Long.valueOf(opId));
            api.setUpdatedBy(Long.valueOf(opId));
            SysApi saved = (SysApi)this.sysApiRepository.save(api);
            existing.add(saved);
        }
    }

    private boolean shouldSeedApi(ApiDef a) {
        String p = a.path();
        if (p == null) {
            return true;
        }
        if (p.startsWith("/sys/article") || p.startsWith("/sys/notice")) {
            return this.initSeedProperties.isSeedContentMenusAndApis();
        }
        if (p.startsWith("/sys/login-log") || p.startsWith("/sys/operation-log")) {
            return this.initSeedProperties.isSeedAuditMenusAndApis();
        }
        if (p.startsWith("/league") || p.startsWith("/team") || p.startsWith("/coach") || p.startsWith("/event") || p.startsWith("/game") || p.startsWith("/stats/") || p.startsWith("/player") || p.startsWith("/personnel-change") || p.startsWith("/highlight-moment")) {
            return this.initSeedProperties.isSeedBusinessMenusAndApis();
        }
        return true;
    }

    private void seedMenus(long adminId) {
        SysMenu m1 = (SysMenu)this.sysMenuRepository.save(this.menu(Long.valueOf(0L), "\u5de5\u4f5c\u53f0", "\u5de5\u4f5c\u53f0", "/admin/dashboard", "AdminDashboard", "views/admin/Dashboard.vue", "Odometer", 0, adminId));
        SysMenu m2 = (SysMenu)this.sysMenuRepository.save(this.menu(Long.valueOf(0L), "\u7cfb\u7edf\u7ba1\u7406", "\u7cfb\u7edf\u7ba1\u7406", "/system", null, null, "Setting", 1, adminId));
        SysMenu m4 = (SysMenu)this.sysMenuRepository.save(this.menu(Long.valueOf(0L), "\u7cfb\u7edf\u76d1\u63a7", "\u7cfb\u7edf\u76d1\u63a7", "/monitor", null, null, "Monitor", 2, adminId));
        SysMenu m3 = (SysMenu)this.sysMenuRepository.save(this.menu(Long.valueOf(0L), "\u4e1a\u52a1\u7ba1\u7406", "\u4e1a\u52a1\u7ba1\u7406", "/business", null, null, "Trophy", 3, adminId));
        int ms = 0;
        ArrayList<SysMenu> monitorChildren = new ArrayList<SysMenu>();
        monitorChildren.add(this.menu(m4.getId(), "\u6570\u636e\u76d1\u63a7", "\u6570\u636e\u76d1\u63a7", "/admin/monitor/data", "AdminMonitorData", "views/admin/monitor/DataMonitor.vue", "DataLine", ms++, adminId));
        monitorChildren.add(this.menu(m4.getId(), "\u670d\u52a1\u76d1\u63a7", "\u670d\u52a1\u76d1\u63a7", "/admin/monitor/server", "AdminMonitorServer", "views/admin/monitor/ServerMonitor.vue", "Cpu", ms++, adminId));
        monitorChildren.add(this.menu(m4.getId(), "\u7f13\u5b58\u76d1\u63a7", "\u7f13\u5b58\u76d1\u63a7", "/admin/monitor/cache", "AdminMonitorCache", "views/admin/monitor/CacheMonitor.vue", "Coin", ms++, adminId));
        monitorChildren.add(this.menu(m4.getId(), "\u7f13\u5b58\u5217\u8868", "\u7f13\u5b58\u5217\u8868", "/admin/monitor/cache-list", "AdminMonitorCacheList", "views/admin/monitor/CacheList.vue", "List", ms++, adminId));
        monitorChildren.add(this.menu(m4.getId(), "DevTools \u4e0a\u62a5", "DevTools \u4e0a\u62a5", "/admin/monitor/portal-devtools-report", "AdminMonitorPortalDevtoolsReport", "views/admin/monitor/PortalDevtoolsReportList.vue", "Warning", ms++, adminId));
        monitorChildren.add(this.menu(m4.getId(), "\u95e8\u6237\u8bbf\u95ee\u6253\u70b9", "\u95e8\u6237\u8bbf\u95ee\u6253\u70b9", "/admin/monitor/portal-visit-hit", "AdminMonitorPortalVisitHit", "views/admin/monitor/PortalVisitHitList.vue", "Histogram", ms++, adminId));
        monitorChildren.add(this.menu(m4.getId(), "\u610f\u89c1\u53cd\u9988", "\u610f\u89c1\u53cd\u9988", "/admin/monitor/portal-feedback", "AdminMonitorPortalFeedback", "views/admin/monitor/PortalFeedbackList.vue", "ChatLineRound", ms++, adminId));
        if (this.initSeedProperties.isSeedAuditMenusAndApis()) {
            monitorChildren.add(this.menu(m4.getId(), "\u767b\u5f55\u5386\u53f2", "\u767b\u5f55\u5386\u53f2", "/admin/login-logs", "AdminLoginLogs", "views/admin/system/LoginLogs.vue", "Key", ms++, adminId));
            monitorChildren.add(this.menu(m4.getId(), "\u64cd\u4f5c\u5386\u53f2", "\u64cd\u4f5c\u5386\u53f2", "/admin/operation-logs", "AdminOperationLogs", "views/admin/system/OperationLogs.vue", "DocumentCopy", ms++, adminId));
        }
        this.sysMenuRepository.saveAll(monitorChildren);
        int ss = 0;
        ArrayList<SysMenu> systemChildren = new ArrayList<SysMenu>();
        systemChildren.add(this.menu(m2.getId(), "\u7528\u6237\u7ba1\u7406", "\u7528\u6237\u7ba1\u7406", "/admin/users", "AdminUsers", "views/admin/system/Users.vue", "User", ss++, adminId));
        systemChildren.add(this.menu(m2.getId(), "\u89d2\u8272\u7ba1\u7406", "\u89d2\u8272\u7ba1\u7406", "/admin/roles", "AdminRoles", "views/admin/system/Roles.vue", "UserFilled", ss++, adminId));
        systemChildren.add(this.menu(m2.getId(), "\u83dc\u5355\u7ba1\u7406", "\u83dc\u5355\u7ba1\u7406", "/admin/menus", "AdminMenus", "views/admin/system/Menus.vue", "Menu", ss++, adminId));
        systemChildren.add(this.menu(m2.getId(), "API\u7ba1\u7406", "API\u7ba1\u7406", "/admin/apis", "AdminApis", "views/admin/system/Apis.vue", "Connection", ss++, adminId));
        systemChildren.add(this.menu(m2.getId(), "IP\u7b56\u7565\u7ba1\u7406", "IP\u7b56\u7565\u7ba1\u7406", "/admin/monitor/ip-access-policy", "AdminMonitorIpAccessPolicy", "views/admin/monitor/IpAccessPolicy.vue", "Lock", ss++, adminId));
        systemChildren.add(this.menu(m2.getId(), "IP\u5730\u7406\u4fe1\u606f", "IP\u5730\u7406\u4fe1\u606f", "/admin/ip-location-cache", "AdminIpLocationCache", "views/admin/system/IpLocationCache.vue", "Location", ss++, adminId));
        systemChildren.add(this.menu(m2.getId(), "\u79df\u6237\u7ba1\u7406", "\u79df\u6237\u7ba1\u7406", "/admin/tenants", "AdminTenants", "views/admin/system/Tenants.vue", "OfficeBuilding", ss++, adminId));
        systemChildren.add(this.menu(m2.getId(), "\u914d\u7f6e\u7ba1\u7406", "\u914d\u7f6e\u7ba1\u7406", "/admin/config", "AdminConfig", "views/admin/system/AppConfig.vue", "Tools", ss++, adminId));
        systemChildren.add(this.menu(m2.getId(), "\u5b57\u5178\u7ba1\u7406", "\u5b57\u5178\u7ba1\u7406", "/admin/dict", "AdminDict", "views/admin/system/Dict.vue", "Collection", ss++, adminId));
        if (this.initSeedProperties.isSeedContentMenusAndApis()) {
            systemChildren.add(this.menu(m2.getId(), "\u6587\u7ae0\u7ba1\u7406", "\u6587\u7ae0\u7ba1\u7406", "/admin/articles", "AdminArticles", "views/admin/business/Content.vue", "Document", ss++, adminId));
            systemChildren.add(this.menu(m2.getId(), "\u901a\u77e5\u7ba1\u7406", "\u901a\u77e5\u7ba1\u7406", "/admin/announcements", "AdminAnnouncements", "views/admin/system/Announcements.vue", "Bell", ss++, adminId));
        }
        systemChildren.add(this.menu(m2.getId(), "\u8d44\u6e90\u6587\u4ef6", "\u8d44\u6e90\u6587\u4ef6", "/admin/resources", "AdminResources", "views/admin/system/Resources.vue", "Folder", ss++, adminId));
        systemChildren.add(this.menu(m2.getId(), "\u56fe\u6807\u7ba1\u7406", "\u56fe\u6807\u7ba1\u7406", "/admin/media-icons", "AdminMediaIcons", "views/admin/system/MediaIcons.vue", "Grid", ss++, adminId));
        systemChildren.add(this.menu(m2.getId(), "\u56fe\u5e93\u7ba1\u7406", "\u56fe\u5e93\u7ba1\u7406", "/admin/media-gallery", "AdminMediaGallery", "views/admin/system/MediaGallery.vue", "Picture", ss++, adminId));
        this.sysMenuRepository.saveAll(systemChildren);
        int bs = 0;
        ArrayList<SysMenu> businessChildren = new ArrayList<SysMenu>();
        if (this.initSeedProperties.isSeedBusinessMenusAndApis()) {
            businessChildren.add(this.menu(m3.getId(), "\u8054\u76df\u7ba1\u7406", "\u8054\u76df\u7ba1\u7406", "/admin/leagues", "AdminLeagues", "views/admin/business/Leagues.vue", "Medal", bs++, adminId));
            businessChildren.add(this.menu(m3.getId(), "\u7403\u961f\u7ba1\u7406", "\u7403\u961f\u7ba1\u7406", "/admin/teams", "AdminTeams", "views/admin/business/Teams.vue", "School", bs++, adminId));
            businessChildren.add(this.menu(m3.getId(), "\u9635\u5bb9\u6a21\u677f", "\u9635\u5bb9\u6a21\u677f", "/admin/lineup-templates", "AdminLineupTemplates", "views/admin/business/LineupTemplates.vue", "Grid", bs++, adminId));
            businessChildren.add(this.menu(m3.getId(), "\u6559\u7ec3\u7ba1\u7406", "\u6559\u7ec3\u7ba1\u7406", "/admin/coaches", "AdminCoaches", "views/admin/business/Coaches.vue", "User", bs++, adminId));
            businessChildren.add(this.menu(m3.getId(), "\u7403\u5458\u7ba1\u7406", "\u7403\u5458\u7ba1\u7406", "/admin/players", "AdminPlayerList", "views/admin/business/Players.vue", "User", bs++, adminId));
            businessChildren.add(this.menu(m3.getId(), "\u7403\u5458\u8ba4\u9886\u5ba1\u6838", "\u7403\u5458\u8ba4\u9886\u5ba1\u6838", "/admin/player-claims", "AdminPlayerClaimReview", "views/admin/account/PlayerClaimReview.vue", "Stamp", bs++, adminId));
            businessChildren.add(this.menu(m3.getId(), "\u6cbf\u9769\u8bb0\u5f55", "\u6cbf\u9769\u8bb0\u5f55", "/admin/history-records", "AdminHistoryRecords", "views/admin/business/HistoryRecordList.vue", "DocumentCopy", bs++, adminId));
            businessChildren.add(this.menu(m3.getId(), "\u9ad8\u5149\u65f6\u523b", "\u9ad8\u5149\u65f6\u523b", "/admin/highlight-moments", "AdminHighlightMoments", "views/admin/business/HighlightMomentList.vue", "VideoPlay", bs++, adminId));
            businessChildren.add(this.menu(m3.getId(), "\u8d5b\u4e8b\u7ba1\u7406", "\u8d5b\u4e8b\u7ba1\u7406", "/admin/events", "AdminEvents", "views/admin/business/Events.vue", "Calendar", bs++, adminId));
        }
        if (this.initSeedProperties.isSeedContentMenusAndApis()) {
            businessChildren.add(this.menu(m3.getId(), "\u5185\u5bb9\u7ba1\u7406", "\u5185\u5bb9\u7ba1\u7406", "/admin/content", "AdminContent", "views/admin/business/Content.vue", "Document", bs++, adminId));
        }
        businessChildren.add(this.menu(m3.getId(), "\u7403\u573a\u7ba1\u7406", "\u7403\u573a\u7ba1\u7406", "/admin/stadiums", "AdminStadiums", "views/admin/business/Stadiums.vue", "Place", bs++, adminId));
        this.sysMenuRepository.saveAll(businessChildren);
    }

    private SysMenu menu(Long parentId, String name, String title, String path, String routeName, String component, String icon, int sort, long adminId) {
        SysMenu m = new SysMenu();
        m.setParentId(parentId);
        m.setName(name);
        m.setTitle(title);
        m.setPath(path);
        m.setRouteName(routeName);
        m.setComponent(component);
        m.setIcon(icon);
        m.setSort(Integer.valueOf(sort));
        m.setCreatedBy(Long.valueOf(adminId));
        m.setUpdatedBy(Long.valueOf(adminId));
        boolean directory = !(path == null || !"/system".equals(path) && !"/business".equals(path) && !"/monitor".equals(path) || component != null && !component.isBlank());
        m.setMenuType(Integer.valueOf(directory ? 1 : 2));
        return m;
    }

    private void ensureMenuDirectoryTypesAndDefaultButtons() {
        List<SysMenu> all = this.sysMenuRepository.findAll();
        boolean changed = false;
        for (SysMenu m2 : all) {
            String p = m2.getPath();
            if (p != null && ("/system".equals(p) || "/business".equals(p) || "/monitor".equals(p)) && (m2.getComponent() == null || m2.getComponent().isBlank())) {
                if (Objects.equals(m2.getMenuType(), 1)) continue;
                m2.setMenuType(Integer.valueOf(1));
                changed = true;
                continue;
            }
            if (Objects.equals(m2.getMenuType(), 3) || m2.getMenuType() != null && m2.getPermission() != null && !m2.getPermission().isBlank()) continue;
            m2.setMenuType(Integer.valueOf(2));
            changed = true;
        }
        if (changed) {
            this.sysMenuRepository.saveAll(all);
            log.info("\u5df2\u6821\u6b63\u83dc\u5355\u7c7b\u578b\uff08\u76ee\u5f55/\u83dc\u5355\uff09");
        }
        Map<String, SysMenu> byPath = this.sysMenuRepository.findAll().stream().filter(x -> x.getPath() != null && !x.getPath().isBlank()).collect(Collectors.toMap(SysMenu::getPath, x -> x, (a, b) -> a));
        Map apiLookup = this.buildApiPathMethodLookup();
        long opId = this.sysUserRepository.findByUsernameAndDeletedAtIsNull("admin").map(BaseEntity::getId).orElse(1L);
        List<ButtonSeed> seeds = List.of(new ButtonSeed("/admin/events", "\u53d1\u5e03\u8d5b\u4e8b", "business:event:create", 1, new String[]{"POST|/event/create"}), new ButtonSeed("/admin/events", "\u7f16\u8f91\u8d5b\u4e8b", "business:event:edit", 2, new String[]{"PUT|/event/update/:id"}), new ButtonSeed("/admin/events", "\u5220\u9664\u8d5b\u4e8b", "business:event:delete", 3, new String[]{"DELETE|/event/delete/:id"}), new ButtonSeed("/admin/events", "\u8d5b\u7a0b\u4e0e\u7ed3\u679c", "business:event:games", 4, new String[]{"GET|/game/list"}), new ButtonSeed("/admin/events", "\u5bf9\u6218\u8be6\u60c5", "business:event:bracket", 5, new String[]{"GET|/event/:id"}), new ButtonSeed("/admin/events", "\u5bfc\u5165\u6bd4\u8d5b\u6570\u636e", "business:game:import", 6, new String[]{"POST|/event/:eventId/import-game-result"}), new ButtonSeed("/admin/events", "\u65b0\u589e\u6bd4\u8d5b", "business:game:create", 7, new String[]{"POST|/game/create"}), new ButtonSeed("/admin/events", "\u7f16\u8f91\u6bd4\u8d5b", "business:game:edit", 8, new String[]{"PUT|/game/update/:id"}), new ButtonSeed("/admin/events", "\u5220\u9664\u6bd4\u8d5b", "business:game:delete", 9, new String[]{"DELETE|/game/delete/:id"}), new ButtonSeed("/admin/events", "\u5bfc\u51fa\u6bd4\u8d5b\u6570\u636e", "business:game:export", 10, new String[0]), new ButtonSeed("/admin/events", "\u4fdd\u5b58\u6bd4\u8d5b\u7ed3\u679c", "business:game:saveResult", 11, new String[]{"POST|/game/:id/save-result", "GET|/game/:gameId/lineup-submissions"}), new ButtonSeed("/admin/events", "\u4e00\u952e\u62fc\u56fe", "business:game:collage", 12, new String[0]), new ButtonSeed("/admin/teams", "\u65b0\u589e\u7403\u961f", "business:team:create", 1, new String[]{"POST|/team/create"}), new ButtonSeed("/admin/teams", "\u7f16\u8f91\u7403\u961f", "business:team:edit", 2, new String[]{"PUT|/team/update/:id"}), new ButtonSeed("/admin/teams", "\u5220\u9664\u7403\u961f", "business:team:delete", 3, new String[]{"DELETE|/team/delete/:id"}), new ButtonSeed("/admin/teams", "\u7ba1\u7406\u7403\u5458", "business:team:managePlayers", 4, new String[]{"GET|/player/list"}), new ButtonSeed("/admin/teams", "\u6279\u91cf\u5efa\u961f", "business:team:batchCreate", 5, new String[]{"POST|/team/batch-create"}), new ButtonSeed("/admin/lineup-templates", "\u9635\u5bb9\u6a21\u677f\u5206\u9875\u5217\u8868", "business:lineup-template:manage", 1, new String[]{"GET|/lineup-template/list"}), new ButtonSeed("/admin/lineup-templates", "\u9635\u5bb9\u6a21\u677f\u5217\u8868", "business:lineup-template:manage", 2, new String[]{"GET|/team/:teamId/lineup-template/list"}), new ButtonSeed("/admin/lineup-templates", "\u9635\u5bb9\u6a21\u677f\u8be6\u60c5", "business:lineup-template:manage", 3, new String[]{"GET|/team/:teamId/lineup-template/:id"}), new ButtonSeed("/admin/lineup-templates", "\u65b0\u589e\u9635\u5bb9\u6a21\u677f", "business:lineup-template:manage", 4, new String[]{"POST|/team/:teamId/lineup-template/create"}), new ButtonSeed("/admin/lineup-templates", "\u4ece\u6bd4\u8d5b\u590d\u5236\u6a21\u677f", "business:lineup-template:manage", 5, new String[]{"POST|/team/:teamId/lineup-template/copy-from-game"}), new ButtonSeed("/admin/lineup-templates", "\u7f16\u8f91\u9635\u5bb9\u6a21\u677f", "business:lineup-template:manage", 6, new String[]{"PUT|/team/:teamId/lineup-template/update/:id"}), new ButtonSeed("/admin/lineup-templates", "\u5220\u9664\u9635\u5bb9\u6a21\u677f", "business:lineup-template:manage", 7, new String[]{"DELETE|/team/:teamId/lineup-template/delete/:id"}), new ButtonSeed("/admin/lineup-templates", "\u7403\u961f\u7403\u5458\u9009\u9879", "business:lineup-template:manage", 8, new String[]{"GET|/player/team-options"}), new ButtonSeed("/admin/users", "\u65b0\u589e\u7528\u6237", "sys:user:create", 1, new String[]{"POST|/sys/user/create"}), new ButtonSeed("/admin/users", "\u7f16\u8f91\u7528\u6237", "sys:user:edit", 2, new String[]{"PUT|/sys/user/update/:id"}), new ButtonSeed("/admin/users", "\u5220\u9664\u7528\u6237", "sys:user:delete", 3, new String[]{"DELETE|/sys/user/delete/:id"}), new ButtonSeed("/admin/roles", "\u65b0\u589e\u89d2\u8272", "sys:role:create", 1, new String[]{"POST|/sys/role/create"}), new ButtonSeed("/admin/roles", "\u7f16\u8f91\u89d2\u8272", "sys:role:edit", 2, new String[]{"PUT|/sys/role/update/:id"}), new ButtonSeed("/admin/roles", "\u8bbe\u7f6e\u6743\u9650", "sys:role:permission", 3, new String[]{"PUT|/sys/role/update/:id"}), new ButtonSeed("/admin/menus", "\u65b0\u589e\u83dc\u5355", "sys:menu:create", 1, new String[]{"POST|/sys/menu/create"}), new ButtonSeed("/admin/menus", "\u7f16\u8f91\u83dc\u5355", "sys:menu:edit", 2, new String[]{"PUT|/sys/menu/update/:id"}), new ButtonSeed("/admin/menus", "\u5220\u9664\u83dc\u5355", "sys:menu:delete", 3, new String[]{"DELETE|/sys/menu/delete/:id"}), new ButtonSeed("/admin/players", "新增球员", "business:player:create", 1, new String[]{"POST|/player/create"}), new ButtonSeed("/admin/players", "编辑球员", "business:player:edit", 2, new String[]{"PUT|/player/update/:id"}), new ButtonSeed("/admin/players", "删除球员", "business:player:delete", 3, new String[]{"DELETE|/player/delete/:id"}), new ButtonSeed("/admin/players", "导入球员", "business:player:import", 4, new String[]{"POST|/player/import"}), new ButtonSeed("/admin/leagues", "创建联盟", "business:league:create", 1, new String[]{"POST|/league/create"}), new ButtonSeed("/admin/player-claims", "审核认领", "business:claim:review", 1, new String[]{"POST|/account/player-claims/:id/approve", "POST|/account/player-claims/:id/reject"}), new ButtonSeed("/admin/players", "归还球员", "business:player:return", 5, new String[]{"DELETE|/player/delete/:id"}), new ButtonSeed("/admin/teams", "归还球队", "business:team:return", 6, new String[]{"DELETE|/team/delete/:id"}), new ButtonSeed("/admin/events", "归还赛事", "business:event:return", 13, new String[]{"DELETE|/event/delete/:id"}), new ButtonSeed("/admin/events", "归还比赛", "business:game:return", 14, new String[]{"DELETE|/game/delete/:id"}), new ButtonSeed("/admin/leagues", "归还联盟", "business:league:return", 2, new String[]{"DELETE|/league/delete/:id"}), new ButtonSeed("/admin/leagues", "删除联盟", "business:league:delete", 3, new String[]{"DELETE|/league/delete/:id"}), new ButtonSeed("/admin/coaches", "删除教练", "business:coach:delete", 1, new String[]{"DELETE|/coach/delete/:id"}), new ButtonSeed("/admin/coaches", "归还教练", "business:coach:return", 2, new String[]{"DELETE|/coach/delete/:id"}), new ButtonSeed("/admin/highlight-moments", "删除高光", "business:highlight-moment:delete", 1, new String[]{"DELETE|/highlight-moment/delete/{id}"}), new ButtonSeed("/admin/highlight-moments", "归还高光", "business:highlight-moment:return", 2, new String[]{"DELETE|/highlight-moment/delete/{id}"}), new ButtonSeed("/admin/stadiums", "删除球场", "business:stadium:delete", 1, new String[]{"DELETE|/stadium/delete/:id"}), new ButtonSeed("/admin/stadiums", "归还球场", "business:stadium:return", 2, new String[]{"DELETE|/stadium/delete/:id"}), new ButtonSeed("/admin/players", "\u89e3\u9664\u8ba4\u9886", "business:player:release-claim", 6, new String[]{"POST|/account/player-profile/:playerId/release-claim"}), new ButtonSeed("/admin/leagues", "\u8054\u76df\u7533\u8bf7\u5ba1\u6838", "business:league:requestReview", 4, new String[]{"POST|/league/create-request/:id/approve", "POST|/league/create-request/:id/reject"}), new ButtonSeed("/admin/leagues", "\u4e3b\u529e\u65b9\u7ba1\u7406", "business:league:owners", 5, new String[]{"POST|/league/:id/owner/assign", "DELETE|/league/:id/owner/:userId"}), new ButtonSeed("/admin/leagues", "\u7533\u8bf7\u6210\u7acb\u8054\u76df", "business:league:apply", 6, new String[]{"POST|/portal/league-create"}), new ButtonSeed("/admin/leagues", "\u89e3\u6563\u8054\u76df", "business:league:dissolve", 7, new String[]{"DELETE|/league/delete/:id"}), new ButtonSeed("/admin/leagues", "特殊规则", "business:league:specialRule", 8, new String[]{"GET|/league/:id/special-rules", "PUT|/league/:id/special-rules"}), new ButtonSeed("/admin/teams", "\u89e3\u6563\u7403\u961f", "business:team:dissolve", 7, new String[]{"DELETE|/team/delete/:id"}), new ButtonSeed("/admin/teams", "\u8d1f\u8d23\u4eba\u7ba1\u7406", "business:team:managers", 8, new String[]{"GET|/team/:teamId/managers", "POST|/team/:teamId/managers", "DELETE|/team/:teamId/managers/:userId"}), new ButtonSeed("/admin/players", "移除出球队", "business:player:removeFromTeam", 7, new String[]{"POST|/player/remove-from-team/:id"}), new ButtonSeed("/admin/players", "恢复球员", "business:player:restore", 8, new String[]{"POST|/player/restore/:id"}), new ButtonSeed("/admin/events", "参赛球队", "business:event:teams", 15, new String[]{"GET|/event/:eventId/teams", "POST|/event/:eventId/teams/invite", "POST|/event/:eventId/teams/:teamId/remove", "POST|/event/:eventId/teams/:teamId/lock", "POST|/event/:eventId/teams/:teamId/unlock", "GET|/event/:eventId/teams/:teamId/roster", "PUT|/event/:eventId/teams/:teamId/group"}), new ButtonSeed("/admin/teams", "赛事报名", "business:team:eventRegistration", 9, new String[]{"GET|/team/:teamId/event-registrations", "POST|/event/:eventId/teams/:teamId/confirm", "POST|/event/:eventId/teams/:teamId/decline", "PUT|/event/:eventId/teams/:teamId/roster", "GET|/event/:eventId/teams/:teamId/roster", "POST|/event/:eventId/teams/:teamId/withdraw", "GET|/team/:teamId/lineup-games", "GET|/team/:teamId/lineup-games/:gameId", "PUT|/team/:teamId/lineup-games/:gameId"}), new ButtonSeed("/admin/teams", "邀请球员", "business:team:invitePlayer", 10, new String[]{"GET|/team/:teamId/player-invite-candidates", "POST|/team/:teamId/player-claim-invite"}), new ButtonSeed("/admin/teams", "撤销邀请", "business:team:inviteRevoke", 11, new String[]{"GET|/team/:teamId/player-claim-invites", "POST|/team/:teamId/player-claim-invites/:id/revoke"}), new ButtonSeed("/admin/events", "快速纪录", "business:game:record", 16, new String[]{"GET|/game/:id", "GET|/game/:gameId/stats", "POST|/game/:id/save-live", "POST|/game/:id/lineup-snapshot", "GET|/event/:eventId/teams/:teamId/roster-players"}));
        int inserted = 0;
        for (ButtonSeed s : seeds) {
            boolean exists;
            SysMenu parent = byPath.get(s.parentPath);
            if (parent == null || (exists = this.sysMenuRepository.findAll().stream().anyMatch(m -> Objects.equals(m.getParentId(), parent.getId()) && s.permission.equals(m.getPermission())))) continue;
            SysMenu b2 = new SysMenu();
            b2.setParentId(parent.getId());
            b2.setName(s.title);
            b2.setTitle(s.title);
            b2.setMenuType(Integer.valueOf(3));
            b2.setPermission(s.permission);
            b2.setSort(Integer.valueOf(s.sort));
            b2.setHideMenu(Integer.valueOf(0));
            b2.setCreatedBy(Long.valueOf(opId));
            b2.setUpdatedBy(Long.valueOf(opId));
            b2 = (SysMenu)this.sysMenuRepository.save(b2);
            ++inserted;
            if (s.apiBindings == null || s.apiBindings.length <= 0) continue;
            for (String bind : s.apiBindings) {
                Long apiId = this.resolveApiId(bind, apiLookup);
                if (apiId == null) continue;
                SysMenuApi link = new SysMenuApi();
                link.setMenuId(b2.getId());
                link.setApiId(apiId);
                link.setCreatedBy(Long.valueOf(opId));
                link.setUpdatedBy(Long.valueOf(opId));
                this.sysMenuApiRepository.save(link);
            }
        }
        if (inserted > 0) {
            log.info("\u5df2\u8865\u63d2\u9ed8\u8ba4\u83dc\u5355\u6309\u94ae {} \u6761\uff08\u53ef\u4e0e\u89d2\u8272 permission \u5bf9\u7167\uff09", (Object)inserted);
        }
    }

    private Map<String, Long> buildApiPathMethodLookup() {
        HashMap<String, Long> map = new HashMap<String, Long>();
        for (SysApi a : this.sysApiRepository.findAll()) {
            if (a.getPath() == null || a.getMethod() == null) continue;
            map.put(a.getMethod().trim().toUpperCase() + "|" + a.getPath().trim(), a.getId());
        }
        return map;
    }

    private Long resolveApiId(String methodPath, Map<String, Long> directLookup) {
        String template;
        int bar = methodPath.indexOf(124);
        if (bar < 0) {
            return null;
        }
        String method = methodPath.substring(0, bar).trim().toUpperCase();
        Long id = directLookup.get(method + "|" + (template = methodPath.substring(bar + 1).trim()));
        if (id != null) {
            return id;
        }
        String[] tSeg = template.split("/");
        for (SysApi a : this.sysApiRepository.findAll()) {
            if (a.getMethod() == null || a.getPath() == null || !a.getMethod().trim().equalsIgnoreCase(method) || !InitDataRunner.pathTemplateMatches(a.getPath(), (String)template)) continue;
            return a.getId();
        }
        return null;
    }

    private static boolean pathTemplateMatches(String registered, String seedTemplate) {
        String[] b;
        String[] a = registered.split("/");
        if (a.length != (b = seedTemplate.split("/")).length) {
            return false;
        }
        for (int i = 0; i < a.length; ++i) {
            String x = a[i];
            String y = b[i];
            if (y.startsWith(":") || Objects.equals(x, y)) continue;
            return false;
        }
        return true;
    }

    private void ensureAdminRoleBindsAllMenusIfNeeded() {
        SysRole adminRole = this.sysRoleRepository.findByTenantIdIsNullAndCode("admin").orElse(null);
        if (adminRole == null) {
            return;
        }
        Set<Long> bound = this.sysRoleMenuRepository.findByRoleId(adminRole.getId()).stream().map(SysRoleMenu::getMenuId).collect(Collectors.toCollection(HashSet::new));
        long opUserId = this.sysUserRepository.findByUsernameAndDeletedAtIsNull("admin").map(BaseEntity::getId).orElse(1L);
        int added = 0;
        for (SysMenu m : this.sysMenuRepository.findAll()) {
            if (bound.contains(m.getId())) continue;
            SysRoleMenu rm = new SysRoleMenu();
            rm.setRoleId(adminRole.getId());
            rm.setMenuId(m.getId());
            rm.setCreatedBy(Long.valueOf(opUserId));
            rm.setUpdatedBy(Long.valueOf(opUserId));
            this.sysRoleMenuRepository.save(rm);
            bound.add(m.getId());
            ++added;
        }
        if (added > 0) {
            log.info("\u5df2\u4e3a\u8d85\u7ea7\u7ba1\u7406\u5458\u8865\u7ed1 {} \u4e2a\u83dc\u5355\u8282\u70b9\uff08\u542b\u65b0\u589e\u6309\u94ae\uff09", (Object)added);
        }
    }

    private void seedApis(long adminId) {
        List<ApiDef> apis = List.of(new ApiDef("/auth/login", "POST", "\u767b\u5f55", "\u8ba4\u8bc1"), new ApiDef("/auth/captcha/options", "GET", "\u67e5\u8be2\u767b\u5f55\u9a8c\u8bc1\u7801\u914d\u7f6e", "\u8ba4\u8bc1"), new ApiDef("/auth/captcha/image", "GET", "\u751f\u6210\u767b\u5f55\u56fe\u5f62\u9a8c\u8bc1\u7801", "\u8ba4\u8bc1"), new ApiDef("/auth/captcha/verify-click", "POST", "\u6821\u9a8c\u70b9\u9009\u9a8c\u8bc1\u7801", "\u8ba4\u8bc1"), new ApiDef("/auth/captcha/verify-drag", "POST", "\u6821\u9a8c\u62d6\u62fd\u62fc\u56fe\u9a8c\u8bc1\u7801", "\u8ba4\u8bc1"), new ApiDef("/auth/me", "GET", "\u67e5\u8be2\u5f53\u524d\u7528\u6237", "\u8ba4\u8bc1"), new ApiDef("/auth/change-password", "PATCH", "\u4fee\u6539\u5bc6\u7801", "\u8ba4\u8bc1"), new ApiDef("/sys/user/list", "GET", "\u67e5\u8be2\u7528\u6237\u5217\u8868", "\u7528\u6237\u7ba1\u7406"), new ApiDef("/sys/user/:id", "GET", "\u67e5\u8be2\u7528\u6237\u8be6\u60c5", "\u7528\u6237\u7ba1\u7406"), new ApiDef("/sys/user/create", "POST", "\u521b\u5efa\u7528\u6237", "\u7528\u6237\u7ba1\u7406"), new ApiDef("/sys/user/update/:id", "PUT", "\u66f4\u65b0\u7528\u6237", "\u7528\u6237\u7ba1\u7406"), new ApiDef("/sys/user/delete/:id", "DELETE", "\u5220\u9664\u7528\u6237", "\u7528\u6237\u7ba1\u7406"), new ApiDef("/sys/user-feature/list", "GET", "查询账号功能授权", "权限管理"), new ApiDef("/sys/user-feature/replace", "PUT", "替换账号功能授权", "权限管理"), new ApiDef("/sys/role/list", "GET", "\u67e5\u8be2\u89d2\u8272\u5217\u8868", "\u89d2\u8272\u7ba1\u7406"), new ApiDef("/sys/role/assign-options", "GET", "\u7528\u6237\u7ba1\u7406\u5206\u914d\u89d2\u8272\u9009\u9879", "\u89d2\u8272\u7ba1\u7406"), new ApiDef("/sys/role/:id", "GET", "\u67e5\u8be2\u89d2\u8272\u8be6\u60c5", "\u89d2\u8272\u7ba1\u7406"), new ApiDef("/sys/role/create", "POST", "\u521b\u5efa\u89d2\u8272", "\u89d2\u8272\u7ba1\u7406"), new ApiDef("/sys/role/update/:id", "PUT", "\u66f4\u65b0\u89d2\u8272", "\u89d2\u8272\u7ba1\u7406"), new ApiDef("/sys/role/delete/:id", "DELETE", "\u5220\u9664\u89d2\u8272", "\u89d2\u8272\u7ba1\u7406"), new ApiDef("/sys/menu/list", "GET", "\u67e5\u8be2\u83dc\u5355\u5217\u8868", "\u83dc\u5355\u7ba1\u7406"), new ApiDef("/sys/menu/create", "POST", "\u521b\u5efa\u83dc\u5355", "\u83dc\u5355\u7ba1\u7406"), new ApiDef("/sys/menu/update/:id", "PUT", "\u66f4\u65b0\u83dc\u5355", "\u83dc\u5355\u7ba1\u7406"), new ApiDef("/sys/menu/delete/:id", "DELETE", "\u5220\u9664\u83dc\u5355", "\u83dc\u5355\u7ba1\u7406"), new ApiDef("/sys/api/list", "GET", "\u67e5\u8be2API\u5217\u8868", "API\u7ba1\u7406"), new ApiDef("/sys/api/create", "POST", "\u521b\u5efaAPI", "API\u7ba1\u7406"), new ApiDef("/sys/api/update/:id", "PUT", "\u66f4\u65b0API", "API\u7ba1\u7406"), new ApiDef("/sys/api/delete/:id", "DELETE", "\u5220\u9664API", "API\u7ba1\u7406"), new ApiDef("/sys/dict/type/list", "GET", "\u67e5\u8be2\u5b57\u5178\u7c7b\u578b\u5217\u8868", "\u5b57\u5178\u7c7b\u578b\u7ba1\u7406"), new ApiDef("/sys/dict/type/create", "POST", "\u521b\u5efa\u5b57\u5178\u7c7b\u578b", "\u5b57\u5178\u7c7b\u578b\u7ba1\u7406"), new ApiDef("/sys/dict/type/update/:id", "PUT", "\u66f4\u65b0\u5b57\u5178\u7c7b\u578b", "\u5b57\u5178\u7c7b\u578b\u7ba1\u7406"), new ApiDef("/sys/dict/type/delete/:id", "DELETE", "\u5220\u9664\u5b57\u5178\u7c7b\u578b", "\u5b57\u5178\u7c7b\u578b\u7ba1\u7406"), new ApiDef("/sys/dict/data/list", "GET", "\u67e5\u8be2\u5b57\u5178\u6570\u636e\u5217\u8868", "\u5b57\u5178\u6570\u636e\u7ba1\u7406"), new ApiDef("/sys/dict/data/create", "POST", "\u521b\u5efa\u5b57\u5178\u6570\u636e", "\u5b57\u5178\u6570\u636e\u7ba1\u7406"), new ApiDef("/sys/dict/data/update/:id", "PUT", "\u66f4\u65b0\u5b57\u5178\u6570\u636e", "\u5b57\u5178\u6570\u636e\u7ba1\u7406"), new ApiDef("/sys/dict/data/delete/:id", "DELETE", "\u5220\u9664\u5b57\u5178\u6570\u636e", "\u5b57\u5178\u6570\u636e\u7ba1\u7406"), new ApiDef("/sys/dict/list", "GET", "\u67e5\u8be2\u5b57\u5178\u5217\u8868", "\u5b57\u5178\u7ba1\u7406"), new ApiDef("/sys/dict/create", "POST", "\u521b\u5efa\u5b57\u5178", "\u5b57\u5178\u7ba1\u7406"), new ApiDef("/sys/dict/update/:id", "PUT", "\u66f4\u65b0\u5b57\u5178", "\u5b57\u5178\u7ba1\u7406"), new ApiDef("/sys/dict/delete/:id", "DELETE", "\u5220\u9664\u5b57\u5178", "\u5b57\u5178\u7ba1\u7406"), new ApiDef("/sys/article/list", "GET", "\u67e5\u8be2\u6587\u7ae0\u5217\u8868", "\u6587\u7ae0\u7ba1\u7406"), new ApiDef("/sys/article/platform/list", "GET", "\u67e5\u8be2\u5e73\u53f0\u7ea7\u6587\u7ae0\u5217\u8868\uff08\u95e8\u6237\uff09", "\u6587\u7ae0\u7ba1\u7406"), new ApiDef("/sys/article/:id", "GET", "\u67e5\u8be2\u6587\u7ae0\u8be6\u60c5", "\u6587\u7ae0\u7ba1\u7406"), new ApiDef("/sys/article/create", "POST", "\u521b\u5efa\u6587\u7ae0", "\u6587\u7ae0\u7ba1\u7406"), new ApiDef("/sys/article/update/:id", "PUT", "\u66f4\u65b0\u6587\u7ae0", "\u6587\u7ae0\u7ba1\u7406"), new ApiDef("/sys/article/delete/:id", "DELETE", "\u5220\u9664\u6587\u7ae0", "\u6587\u7ae0\u7ba1\u7406"), new ApiDef("/sys/notice/list", "GET", "\u67e5\u8be2\u7cfb\u7edf\u901a\u77e5\u5217\u8868", "\u901a\u77e5\u7ba1\u7406"), new ApiDef("/sys/notice/:id", "GET", "\u67e5\u8be2\u7cfb\u7edf\u901a\u77e5\u8be6\u60c5", "\u901a\u77e5\u7ba1\u7406"), new ApiDef("/sys/notice/create", "POST", "\u521b\u5efa\u7cfb\u7edf\u901a\u77e5", "\u901a\u77e5\u7ba1\u7406"), new ApiDef("/sys/notice/update/:id", "PUT", "\u66f4\u65b0\u7cfb\u7edf\u901a\u77e5", "\u901a\u77e5\u7ba1\u7406"), new ApiDef("/sys/notice/delete/:id", "DELETE", "\u5220\u9664\u7cfb\u7edf\u901a\u77e5", "\u901a\u77e5\u7ba1\u7406"), new ApiDef("/sys/resource/list", "GET", "\u67e5\u8be2\u8d44\u6e90\u5217\u8868", "\u8d44\u6e90\u7ba1\u7406"), new ApiDef("/sys/resource/create", "POST", "\u521b\u5efa\u8d44\u6e90", "\u8d44\u6e90\u7ba1\u7406"), new ApiDef("/sys/resource/upload", "POST", "\u4e0a\u4f20\u8d44\u6e90", "\u8d44\u6e90\u7ba1\u7406"), new ApiDef("/sys/resource/delete/:id", "DELETE", "\u5220\u9664\u8d44\u6e90", "\u8d44\u6e90\u7ba1\u7406"), new ApiDef("/sys/media-icon/list", "GET", "\u67e5\u8be2 SVG \u56fe\u6807\u5217\u8868", "\u56fe\u6807\u7ba1\u7406"), new ApiDef("/sys/media-icon/:id", "GET", "\u67e5\u8be2 SVG \u56fe\u6807\u8be6\u60c5", "\u56fe\u6807\u7ba1\u7406"), new ApiDef("/sys/media-icon/create", "POST", "\u521b\u5efa SVG \u56fe\u6807", "\u56fe\u6807\u7ba1\u7406"), new ApiDef("/sys/media-icon/update/:id", "PUT", "\u66f4\u65b0 SVG \u56fe\u6807", "\u56fe\u6807\u7ba1\u7406"), new ApiDef("/sys/media-icon/delete/:id", "DELETE", "\u5220\u9664 SVG \u56fe\u6807", "\u56fe\u6807\u7ba1\u7406"), new ApiDef("/sys/media-icon/upload", "POST", "\u4e0a\u4f20 SVG \u6587\u4ef6", "\u56fe\u6807\u7ba1\u7406"), new ApiDef("/sys/media-gallery/list", "GET", "\u67e5\u8be2\u56fe\u5e93\u5217\u8868", "\u56fe\u5e93\u7ba1\u7406"), new ApiDef("/sys/media-gallery/:id", "GET", "\u67e5\u8be2\u56fe\u5e93\u9879\u8be6\u60c5", "\u56fe\u5e93\u7ba1\u7406"), new ApiDef("/sys/media-gallery/create", "POST", "\u521b\u5efa\u56fe\u5e93\u9879", "\u56fe\u5e93\u7ba1\u7406"), new ApiDef("/sys/media-gallery/update/:id", "PUT", "\u66f4\u65b0\u56fe\u5e93\u9879", "\u56fe\u5e93\u7ba1\u7406"), new ApiDef("/sys/media-gallery/delete/:id", "DELETE", "\u5220\u9664\u56fe\u5e93\u9879", "\u56fe\u5e93\u7ba1\u7406"), new ApiDef("/sys/login-log/list", "GET", "\u67e5\u8be2\u767b\u5f55\u8bb0\u5f55\u5217\u8868", "\u767b\u5f55\u5386\u53f2"), new ApiDef("/sys/operation-log/list", "GET", "\u67e5\u8be2\u64cd\u4f5c\u5386\u53f2\u5217\u8868", "\u64cd\u4f5c\u5386\u53f2"), new ApiDef("/sys/config", "GET", "\u67e5\u8be2\u7cfb\u7edf\u914d\u7f6e", "\u914d\u7f6e\u7ba1\u7406"), new ApiDef("/sys/config", "PUT", "\u66f4\u65b0\u7cfb\u7edf\u914d\u7f6e", "\u914d\u7f6e\u7ba1\u7406"), new ApiDef("/sys/monitor/datasource/url", "GET", "\u67e5\u8be2\u6570\u636e\u76d1\u63a7\u5730\u5740", "\u7cfb\u7edf\u76d1\u63a7\u7ba1\u7406"), new ApiDef("/sys/monitor/server", "GET", "\u67e5\u8be2\u670d\u52a1\u76d1\u63a7", "\u7cfb\u7edf\u76d1\u63a7\u7ba1\u7406"), new ApiDef("/sys/monitor/cache", "GET", "\u67e5\u8be2\u7f13\u5b58\u76d1\u63a7", "\u7cfb\u7edf\u76d1\u63a7\u7ba1\u7406"), new ApiDef("/sys/monitor/cache/keys", "GET", "\u67e5\u8be2\u7f13\u5b58\u5217\u8868", "\u7cfb\u7edf\u76d1\u63a7\u7ba1\u7406"), new ApiDef("/sys/monitor/cache/value", "GET", "\u67e5\u8be2\u7f13\u5b58\u503c", "\u7cfb\u7edf\u76d1\u63a7\u7ba1\u7406"), new ApiDef("/sys/monitor/cache/key", "DELETE", "\u5220\u9664\u7f13\u5b58\u952e", "\u7cfb\u7edf\u76d1\u63a7\u7ba1\u7406"), new ApiDef("/sys/monitor/cache/clear", "DELETE", "\u6e05\u7a7a\u7f13\u5b58", "\u7cfb\u7edf\u76d1\u63a7\u7ba1\u7406"), new ApiDef("/sys/ip-access-policy", "GET", "\u67e5\u8be2\u5168\u7ad9 IP \u7b56\u7565", "\u7cfb\u7edf\u76d1\u63a7\u7ba1\u7406"), new ApiDef("/sys/ip-access-policy", "PUT", "\u66f4\u65b0\u5168\u7ad9 IP \u7b56\u7565", "\u7cfb\u7edf\u76d1\u63a7\u7ba1\u7406"), new ApiDef("/sys/ip-access-rule/list", "GET", "\u67e5\u8be2\u5168\u7ad9 IP \u89c4\u5219\u5217\u8868", "\u7cfb\u7edf\u76d1\u63a7\u7ba1\u7406"), new ApiDef("/sys/ip-access-rule/create", "POST", "\u521b\u5efa\u5168\u7ad9 IP \u89c4\u5219", "\u7cfb\u7edf\u76d1\u63a7\u7ba1\u7406"), new ApiDef("/sys/ip-access-rule/update/:id", "PUT", "\u66f4\u65b0\u5168\u7ad9 IP \u89c4\u5219", "\u7cfb\u7edf\u76d1\u63a7\u7ba1\u7406"), new ApiDef("/sys/ip-access-rule/delete/:id", "DELETE", "\u5220\u9664\u5168\u7ad9 IP \u89c4\u5219", "\u7cfb\u7edf\u76d1\u63a7\u7ba1\u7406"), new ApiDef("/sys/ip-location-cache/page", "GET", "\u5206\u9875\u67e5\u8be2 IP \u5f52\u5c5e\u5730\u7f13\u5b58", "IP\u5730\u7406\u4fe1\u606f"), new ApiDef("/sys/ip-location-cache/lbs-providers", "GET", "\u67e5\u8be2\u53ef\u9009 IP \u5f52\u5c5e\u5730\u6570\u636e\u6e90", "IP\u5730\u7406\u4fe1\u606f"), new ApiDef("/sys/ip-location-cache/refresh", "POST", "\u5f3a\u5236\u91cd\u65b0\u89e3\u6790 IP \u5e76\u5199\u56de\u7f13\u5b58", "IP\u5730\u7406\u4fe1\u606f"), new ApiDef("/sys/portal/devtools-report/list", "GET", "\u67e5\u8be2\u95e8\u6237\u5f00\u53d1\u8005\u5de5\u5177\u6253\u5f00\u8bb0\u5f55", "\u7cfb\u7edf\u76d1\u63a7\u7ba1\u7406"), new ApiDef("/sys/portal/visit-hit/list", "GET", "\u67e5\u8be2\u95e8\u6237\u8bbf\u95ee\u6253\u70b9\u660e\u7ec6", "\u7cfb\u7edf\u76d1\u63a7\u7ba1\u7406"), new ApiDef("/sys/portal/ip-location", "GET", "IP \u5f52\u5c5e\u5730\uff08\u9ad8\u5fb7\uff09", "\u7cfb\u7edf\u76d1\u63a7\u7ba1\u7406"), new ApiDef("/sys/portal/ip-location/batch", "POST", "\u6279\u91cf IP \u5f52\u5c5e\u5730\uff08\u9ad8\u5fb7\uff09", "\u7cfb\u7edf\u76d1\u63a7\u7ba1\u7406"), new ApiDef("/league/list", "GET", "\u67e5\u8be2\u8054\u76df\u5217\u8868", "\u8054\u76df\u7ba1\u7406"), new ApiDef("/league/:id", "GET", "\u67e5\u8be2\u8054\u76df\u8be6\u60c5", "\u8054\u76df\u7ba1\u7406"), new ApiDef("/league/create", "POST", "\u521b\u5efa\u8054\u76df", "\u8054\u76df\u7ba1\u7406"), new ApiDef("/league/update/:id", "PUT", "\u66f4\u65b0\u8054\u76df", "\u8054\u76df\u7ba1\u7406"), new ApiDef("/league/delete/:id", "DELETE", "\u5220\u9664\u8054\u76df", "\u8054\u76df\u7ba1\u7406"), new ApiDef("/league/:id/sync-team-regions", "POST", "按联盟行政区划回填参赛球队地区（Issue #751 P3）", "联盟管理"), new ApiDef("/team/list", "GET", "\u67e5\u8be2\u7403\u961f\u5217\u8868", "\u7403\u961f\u7ba1\u7406"), new ApiDef("/team/:id", "GET", "\u67e5\u8be2\u7403\u961f\u8be6\u60c5", "\u7403\u961f\u7ba1\u7406"), new ApiDef("/team/:teamId/player-stats", "GET", "查询球队名册球员数据", "球队管理"), new ApiDef("/team/create", "POST", "\u521b\u5efa\u7403\u961f", "\u7403\u961f\u7ba1\u7406"), new ApiDef("/team/update/:id", "PUT", "\u66f4\u65b0\u7403\u961f", "\u7403\u961f\u7ba1\u7406"), new ApiDef("/team/delete/:id", "DELETE", "\u5220\u9664\u7403\u961f", "\u7403\u961f\u7ba1\u7406"), new ApiDef("/lineup-template/list", "GET", "\u5206\u9875\u67e5\u8be2\u9635\u5bb9\u6a21\u677f\uff08\u53ef\u6309\u7403\u961f\u7b5b\u9009\uff09", "\u9635\u5bb9\u6a21\u677f"), new ApiDef("/team/:teamId/lineup-template/list", "GET", "\u67e5\u8be2\u7403\u961f\u9635\u5bb9\u6a21\u677f\u5217\u8868", "\u9635\u5bb9\u6a21\u677f"), new ApiDef("/team/:teamId/lineup-template/:id", "GET", "\u67e5\u8be2\u7403\u961f\u9635\u5bb9\u6a21\u677f\u8be6\u60c5", "\u9635\u5bb9\u6a21\u677f"), new ApiDef("/team/:teamId/lineup-template/create", "POST", "\u521b\u5efa\u7403\u961f\u9635\u5bb9\u6a21\u677f", "\u9635\u5bb9\u6a21\u677f"), new ApiDef("/team/:teamId/lineup-template/copy-from-game", "POST", "\u4ece\u6bd4\u8d5b\u590d\u5236\u9635\u5bb9\u6a21\u677f", "\u9635\u5bb9\u6a21\u677f"), new ApiDef("/team/:teamId/lineup-template/update/:id", "PUT", "\u66f4\u65b0\u7403\u961f\u9635\u5bb9\u6a21\u677f", "\u9635\u5bb9\u6a21\u677f"), new ApiDef("/team/:teamId/lineup-template/delete/:id", "DELETE", "\u5220\u9664\u7403\u961f\u9635\u5bb9\u6a21\u677f", "\u9635\u5bb9\u6a21\u677f"), new ApiDef("/coach/list", "GET", "\u67e5\u8be2\u6559\u7ec3\u5217\u8868", "\u6559\u7ec3\u7ba1\u7406"), new ApiDef("/coach/:id", "GET", "\u67e5\u8be2\u6559\u7ec3\u8be6\u60c5", "\u6559\u7ec3\u7ba1\u7406"), new ApiDef("/coach/create", "POST", "\u521b\u5efa\u6559\u7ec3", "\u6559\u7ec3\u7ba1\u7406"), new ApiDef("/coach/update/:id", "PUT", "\u66f4\u65b0\u6559\u7ec3", "\u6559\u7ec3\u7ba1\u7406"), new ApiDef("/coach/delete/:id", "DELETE", "\u5220\u9664\u6559\u7ec3", "\u6559\u7ec3\u7ba1\u7406"), new ApiDef("/event/list", "GET", "\u67e5\u8be2\u8d5b\u4e8b\u5217\u8868", "\u8d5b\u4e8b\u7ba1\u7406"), new ApiDef("/event/:id", "GET", "\u67e5\u8be2\u8d5b\u4e8b\u8be6\u60c5", "\u8d5b\u4e8b\u7ba1\u7406"), new ApiDef("/event/create", "POST", "\u521b\u5efa\u8d5b\u4e8b", "\u8d5b\u4e8b\u7ba1\u7406"), new ApiDef("/event/update/:id", "PUT", "\u66f4\u65b0\u8d5b\u4e8b", "\u8d5b\u4e8b\u7ba1\u7406"), new ApiDef("/event/delete/:id", "DELETE", "\u5220\u9664\u8d5b\u4e8b", "\u8d5b\u4e8b\u7ba1\u7406"), new ApiDef("/event/:eventId/import-game-result", "POST", "\u5bfc\u5165\u6bd4\u8d5b\u7ed3\u679c\uff08\u5355\u4e8b\u52a1\uff09", "\u6bd4\u8d5b\u7ba1\u7406"), new ApiDef("/game/list", "GET", "\u67e5\u8be2\u6bd4\u8d5b\u5217\u8868", "\u6bd4\u8d5b\u7ba1\u7406"), new ApiDef("/game/:id", "GET", "\u67e5\u8be2\u6bd4\u8d5b\u8be6\u60c5", "\u6bd4\u8d5b\u7ba1\u7406"), new ApiDef("/game/:gameId/stats", "GET", "\u67e5\u8be2\u6bd4\u8d5b\u7403\u5458\u6570\u636e", "\u6bd4\u8d5b\u7ba1\u7406"), new ApiDef("/game/create", "POST", "\u521b\u5efa\u6bd4\u8d5b", "\u6bd4\u8d5b\u7ba1\u7406"), new ApiDef("/game/update/:id", "PUT", "\u66f4\u65b0\u6bd4\u8d5b", "\u6bd4\u8d5b\u7ba1\u7406"), new ApiDef("/game/delete/:id", "DELETE", "\u5220\u9664\u6bd4\u8d5b", "\u6bd4\u8d5b\u7ba1\u7406"), new ApiDef("/game/:id/save-live", "POST", "\u5b9e\u65f6\u4fdd\u5b58\u6bd4\u8d5b", "\u6bd4\u8d5b\u7ba1\u7406"), new ApiDef("/game/:id/save-result", "POST", "\u4fdd\u5b58\u6bd4\u8d5b\u7ed3\u679c\uff08\u6bd4\u8d5b+\u7edf\u8ba1\u4e8b\u52a1\uff09", "\u6bd4\u8d5b\u7ba1\u7406"), new ApiDef("/game/stats/create", "POST", "\u521b\u5efa\u6bd4\u8d5b\u6570\u636e", "\u6bd4\u8d5b\u7ba1\u7406"), new ApiDef("/game/stats/update/:id", "PUT", "\u66f4\u65b0\u6bd4\u8d5b\u6570\u636e", "\u6bd4\u8d5b\u7ba1\u7406"), new ApiDef("/game/stats/delete/:id", "DELETE", "\u5220\u9664\u6bd4\u8d5b\u6570\u636e", "\u6bd4\u8d5b\u7ba1\u7406"), new ApiDef("/stats/leaders/batting", "GET", "\u67e5\u8be2\u6253\u51fb\u699c", "\u6570\u636e\u6392\u884c\u7ba1\u7406"), new ApiDef("/stats/leaders/pitching", "GET", "\u67e5\u8be2\u6295\u7403\u699c", "\u6570\u636e\u6392\u884c\u7ba1\u7406"), new ApiDef("/stats/leaders/fielding", "GET", "\u67e5\u8be2\u9632\u5b88\u699c", "\u6570\u636e\u6392\u884c\u7ba1\u7406"), new ApiDef("/stats/leaders/fielding-positions", "GET", "查询位置守备榜", "数据排行管理"), new ApiDef("/stats/leaders/team-batting", "GET", "\u67e5\u8be2\u7403\u961f\u8fdb\u653b\u699c", "\u6570\u636e\u6392\u884c\u7ba1\u7406"), new ApiDef("/stats/leaders/team-pitching", "GET", "\u67e5\u8be2\u7403\u961f\u6295\u7403\u699c", "\u6570\u636e\u6392\u884c\u7ba1\u7406"), new ApiDef("/stats/leaders/team-fielding", "GET", "\u67e5\u8be2\u7403\u961f\u9632\u5b88\u699c", "\u6570\u636e\u6392\u884c\u7ba1\u7406"), new ApiDef("/stats/standings", "GET", "\u67e5\u8be2\u7403\u961f\u79ef\u5206\u699c", "\u6570\u636e\u6392\u884c\u7ba1\u7406"), new ApiDef("/stats/star/toplist", "GET", "\u67e5\u8be2\u660e\u661f\u7403\u5458\u5355\u9879\u699c\u805a\u5408", "\u6570\u636e\u6392\u884c\u7ba1\u7406"), new ApiDef("/player/list", "GET", "\u67e5\u8be2\u7403\u5458\u5217\u8868", "\u7403\u5458\u7ba1\u7406"), new ApiDef("/player/team-options", "GET", "\u6309\u7403\u961f\u67e5\u8be2\u7403\u5458\u9009\u9879", "\u7403\u5458\u7ba1\u7406"), new ApiDef("/player/check-full-name", "GET", "\u6821\u9a8c\u7403\u5458\u5168\u540d\u662f\u5426\u91cd\u590d", "\u7403\u5458\u7ba1\u7406"), new ApiDef("/player/:id", "GET", "\u67e5\u8be2\u7403\u5458\u8be6\u60c5", "\u7403\u5458\u7ba1\u7406"), new ApiDef("/player/:id/stats", "GET", "\u67e5\u8be2\u7403\u5458\u6570\u636e\u7edf\u8ba1", "\u7403\u5458\u7ba1\u7406"), new ApiDef("/player/:id/stats/by-season", "GET", "\u67e5\u8be2\u7403\u5458\u6309\u8d5b\u5b63\u7edf\u8ba1", "\u7403\u5458\u7ba1\u7406"), new ApiDef("/player/:id/stats/game-log", "GET", "\u67e5\u8be2\u7403\u5458\u6bd4\u8d5b\u65e5\u5fd7", "\u7403\u5458\u7ba1\u7406"), new ApiDef("/player/:id/stats/drill-down/batting", "GET", "\u7403\u5458\u6570\u636e\u7edf\u8ba1\u94bb\u53d6\uff08\u6253\u51fb\uff09", "\u7403\u5458\u7ba1\u7406"), new ApiDef("/player/:id/stats/drill-down/pitching", "GET", "\u7403\u5458\u6570\u636e\u7edf\u8ba1\u94bb\u53d6\uff08\u6295\u7403\uff09", "\u7403\u5458\u7ba1\u7406"), new ApiDef("/player/:id/stats/drill-down/fielding", "GET", "\u7403\u5458\u6570\u636e\u7edf\u8ba1\u94bb\u53d6\uff08\u9632\u5b88\uff09", "\u7403\u5458\u7ba1\u7406"), new ApiDef("/player/create", "POST", "\u521b\u5efa\u7403\u5458", "\u7403\u5458\u7ba1\u7406"), new ApiDef("/player/update/:id", "PUT", "\u66f4\u65b0\u7403\u5458", "\u7403\u5458\u7ba1\u7406"), new ApiDef("/player/delete/:id", "DELETE", "\u5220\u9664\u7403\u5458", "\u7403\u5458\u7ba1\u7406"), new ApiDef("/player/import", "POST", "\u6279\u91cf\u5bfc\u5165\u7403\u5458", "\u7403\u5458\u7ba1\u7406"), new ApiDef("/personnel-change/list", "GET", "\u67e5\u8be2\u6cbf\u9769\u8bb0\u5f55\u5217\u8868", "\u6cbf\u9769\u7ba1\u7406"), new ApiDef("/personnel-change/create", "POST", "\u521b\u5efa\u6cbf\u9769\u8bb0\u5f55", "\u6cbf\u9769\u7ba1\u7406"), new ApiDef("/highlight-moment/list", "GET", "\u67e5\u8be2\u9ad8\u5149\u65f6\u523b\u5217\u8868", "\u9ad8\u5149\u65f6\u523b\u7ba1\u7406"), new ApiDef("/highlight-moment/create", "POST", "\u521b\u5efa\u9ad8\u5149\u65f6\u523b", "\u9ad8\u5149\u65f6\u523b\u7ba1\u7406"), new ApiDef("/highlight-moment/update/{id}", "PUT", "\u66f4\u65b0\u9ad8\u5149\u65f6\u523b", "\u9ad8\u5149\u65f6\u523b\u7ba1\u7406"), new ApiDef("/highlight-moment/delete/{id}", "DELETE", "\u5220\u9664\u9ad8\u5149\u65f6\u523b", "\u9ad8\u5149\u65f6\u523b\u7ba1\u7406"), new ApiDef("/region/china/children", "GET", "\u4e2d\u56fd\u884c\u653f\u533a\u5212\u5b50\u7ea7\uff08\u7701\u5e02\u533a\u61d2\u52a0\u8f7d\uff09", "\u7403\u573a\u7ba1\u7406"), new ApiDef("/region/china/groups", "GET", "中国七大区分组目录（静态）", "球场管理"), new ApiDef("/stadium/list", "GET", "\u67e5\u8be2\u7403\u573a\u5217\u8868", "\u7403\u573a\u7ba1\u7406"), new ApiDef("/stadium/geojson", "GET", "\u7403\u573a\u5206\u5e03 GeoJSON", "\u7403\u573a\u7ba1\u7406"), new ApiDef("/stadium/nearby", "GET", "\u9644\u8fd1\u7403\u573a", "\u7403\u573a\u7ba1\u7406"), new ApiDef("/stadium/:id", "GET", "\u67e5\u8be2\u7403\u573a\u8be6\u60c5", "\u7403\u573a\u7ba1\u7406"), new ApiDef("/stadium/create", "POST", "\u521b\u5efa\u7403\u573a", "\u7403\u573a\u7ba1\u7406"), new ApiDef("/stadium/update/:id", "PUT", "\u66f4\u65b0\u7403\u573a", "\u7403\u573a\u7ba1\u7406"), new ApiDef("/stadium/delete/:id", "DELETE", "\u5220\u9664\u7403\u573a", "\u7403\u573a\u7ba1\u7406"), new ApiDef("/sys/portal-visit/summary", "GET", "\u95e8\u6237\u8bbf\u95ee\u7edf\u8ba1\uff08PV/UV\uff09", "\u95e8\u6237\u7edf\u8ba1"), new ApiDef("/sys/portal-visit/by-province", "GET", "\u95e8\u6237\u8bbf\u95ee\u6309\u7701\u805a\u5408\uff08PV/UV\uff09", "\u95e8\u6237\u7edf\u8ba1"), new ApiDef("/sys/portal-visit/by-province/cities", "GET", "\u95e8\u6237\u8bbf\u95ee\u6307\u5b9a\u7701\u6309\u5730\u5e02\u805a\u5408\uff08PV/UV\uff09", "\u95e8\u6237\u7edf\u8ba1"), new ApiDef("/portal/devtools/report", "POST", "\u95e8\u6237\u5f00\u53d1\u8005\u5de5\u5177\u6253\u5f00\u4e0a\u62a5", "\u95e8\u6237\u7edf\u8ba1"), new ApiDef("/portal/feedback/captcha-image", "GET", "\u95e8\u6237\u610f\u89c1\u53cd\u9988\u9a8c\u8bc1\u7801", "\u95e8\u6237\u7edf\u8ba1"), new ApiDef("/portal/feedback/submit", "POST", "\u63d0\u4ea4\u95e8\u6237\u610f\u89c1\u53cd\u9988", "\u95e8\u6237\u7edf\u8ba1"), new ApiDef("/portal/feedback/my-list", "GET", "\u67e5\u8be2\u6211\u7684\u95e8\u6237\u610f\u89c1\u53cd\u9988", "\u95e8\u6237\u7edf\u8ba1"), new ApiDef("/sys/portal/feedback/list", "GET", "\u5206\u9875\u67e5\u8be2\u95e8\u6237\u610f\u89c1\u53cd\u9988", "\u7cfb\u7edf\u76d1\u63a7\u7ba1\u7406"), new ApiDef("/sys/portal/feedback/reply", "POST", "\u56de\u590d\u95e8\u6237\u610f\u89c1\u53cd\u9988", "\u7cfb\u7edf\u76d1\u63a7\u7ba1\u7406"));
        for (ApiDef a : apis) {
            if (!this.shouldSeedApi(a)) continue;
            SysApi api = new SysApi();
            api.setPath(a.path());
            api.setMethod(a.method());
            api.setDescription(a.desc());
            api.setGroupName(a.group());
            api.setCreatedBy(Long.valueOf(adminId));
            api.setUpdatedBy(Long.valueOf(adminId));
            this.sysApiRepository.save(api);
        }
    }

    private void seedDict(long adminId) {
        SysDictData dd;
        if (this.sysDictTypeRepository.findAllByType("sys_user_sex").isEmpty()) {
            SysDictType dt = new SysDictType();
            dt.setName("\u7528\u6237\u6027\u522b");
            dt.setType("sys_user_sex");
            dt.setStatus(Integer.valueOf(1));
            dt.setRemark("0\u672a\u77e5 1\u7537 2\u5973");
            dt.setCreatedBy(Long.valueOf(adminId));
            dt.setUpdatedBy(Long.valueOf(adminId));
            dt = (SysDictType)this.sysDictTypeRepository.save(dt);
            for (String[] e : List.of(new String[]{"\u672a\u77e5", "0"}, new String[]{"\u7537", "1"}, new String[]{"\u5973", "2"})) {
                dd = new SysDictData();
                dd.setDictTypeId(dt.getId());
                dd.setLabel(e[0]);
                dd.setValue(e[1]);
                dd.setSort(Integer.valueOf(0));
                dd.setStatus(Integer.valueOf(1));
                dd.setCreatedBy(Long.valueOf(adminId));
                dd.setUpdatedBy(Long.valueOf(adminId));
                this.sysDictDataRepository.save(dd);
            }
        }
        if (this.sysDictTypeRepository.findAllByType("api_group").isEmpty()) {
            SysDictType apiGroup = new SysDictType();
            apiGroup.setName("API\u5206\u7ec4");
            apiGroup.setType("api_group");
            apiGroup.setStatus(Integer.valueOf(1));
            apiGroup.setRemark("API \u6743\u9650\u5206\u7ec4");
            apiGroup.setCreatedBy(Long.valueOf(adminId));
            apiGroup.setUpdatedBy(Long.valueOf(adminId));
            apiGroup = (SysDictType)this.sysDictTypeRepository.save(apiGroup);
            int sort = 0;
            for (String g : List.of("\u8ba4\u8bc1", "\u7528\u6237", "\u89d2\u8272", "\u83dc\u5355", "API\u7ba1\u7406", "\u5b57\u5178\u7c7b\u578b", "\u5b57\u5178\u6570\u636e", "\u5b57\u5178", "\u6587\u7ae0\u7ba1\u7406", "\u901a\u77e5\u7ba1\u7406", "\u8d44\u6e90", "\u56fe\u6807\u7ba1\u7406", "\u56fe\u5e93\u7ba1\u7406", "\u767b\u5f55\u5386\u53f2", "\u64cd\u4f5c\u5386\u53f2", "\u914d\u7f6e", "\u7cfb\u7edf\u76d1\u63a7", "IP\u5730\u7406\u4fe1\u606f", "\u8054\u76df", "\u7403\u961f", "\u6559\u7ec3\u7ba1\u7406", "\u8d5b\u4e8b", "\u6bd4\u8d5b", "\u6570\u636e\u6392\u884c", "\u7403\u5458", "\u5185\u5bb9\u7ba1\u7406", "\u4eba\u4e8b\u53d8\u52a8\u7ba1\u7406", "\u7403\u573a\u7ba1\u7406", "\u95e8\u6237\u7edf\u8ba1")) {
                SysDictData dd2 = new SysDictData();
                dd2.setDictTypeId(apiGroup.getId());
                dd2.setLabel(g);
                dd2.setValue(g);
                dd2.setSort(Integer.valueOf(sort++));
                dd2.setStatus(Integer.valueOf(1));
                dd2.setCreatedBy(Long.valueOf(adminId));
                dd2.setUpdatedBy(Long.valueOf(adminId));
                this.sysDictDataRepository.save(dd2);
            }
        }
        if (this.sysDictTypeRepository.findAllByType("venue").isEmpty()) {
            SysDictType venue = new SysDictType();
            venue.setName("\u6bd4\u8d5b\u573a\u5730");
            venue.setType("venue");
            venue.setStatus(Integer.valueOf(1));
            venue.setRemark("\u7403\u573a/\u573a\u5730");
            venue.setCreatedBy(Long.valueOf(adminId));
            venue.setUpdatedBy(Long.valueOf(adminId));
            venue = (SysDictType)this.sysDictTypeRepository.save(venue);
            for (String[] e : List.of(new String[]{"\u4e3b\u573a", "home"}, new String[]{"\u5ba2\u573a", "away"}, new String[]{"\u4e2d\u7acb", "neutral"})) {
                dd = new SysDictData();
                dd.setDictTypeId(venue.getId());
                dd.setLabel(e[0]);
                dd.setValue(e[1]);
                dd.setSort(Integer.valueOf(0));
                dd.setStatus(Integer.valueOf(1));
                dd.setCreatedBy(Long.valueOf(adminId));
                dd.setUpdatedBy(Long.valueOf(adminId));
                this.sysDictDataRepository.save(dd);
            }
        }
        if (this.sysDictTypeRepository.findAllByType("player_status").isEmpty()) {
            SysDictType playerStatus = new SysDictType();
            playerStatus.setName("\u7403\u5458\u72b6\u6001");
            playerStatus.setType("player_status");
            playerStatus.setStatus(Integer.valueOf(1));
            playerStatus.setRemark("\u5728\u5f79/\u9000\u5f79\u7b49");
            playerStatus.setCreatedBy(Long.valueOf(adminId));
            playerStatus.setUpdatedBy(Long.valueOf(adminId));
            playerStatus = (SysDictType)this.sysDictTypeRepository.save(playerStatus);
            for (String[] e : List.of(new String[]{"\u5728\u5f79", "active"}, new String[]{"\u9000\u5f79", "retired"}, new String[]{"\u4f24\u75c5", "injured"}, new String[]{"\u5176\u4ed6", "other"})) {
                dd = new SysDictData();
                dd.setDictTypeId(playerStatus.getId());
                dd.setLabel(e[0]);
                dd.setValue(e[1]);
                dd.setSort(Integer.valueOf(0));
                dd.setStatus(Integer.valueOf(1));
                dd.setCreatedBy(Long.valueOf(adminId));
                dd.setUpdatedBy(Long.valueOf(adminId));
                this.sysDictDataRepository.save(dd);
            }
        }
        if (this.sysDictTypeRepository.findAllByType("notice_type").isEmpty()) {
            SysDictType noticeType = new SysDictType();
            noticeType.setName("\u5185\u5bb9\u7c7b\u578b");
            noticeType.setType("notice_type");
            noticeType.setStatus(Integer.valueOf(1));
            noticeType.setRemark("\u5185\u5bb9\u7ba1\u7406\uff1a\u95e8\u6237\u8d44\u8baf/\u516c\u544a\u5206\u7c7b");
            noticeType.setCreatedBy(Long.valueOf(adminId));
            noticeType.setUpdatedBy(Long.valueOf(adminId));
            noticeType = (SysDictType)this.sysDictTypeRepository.save(noticeType);
            for (String[] e : List.of(new String[]{"\u8d44\u8baf", "news"}, new String[]{"\u516c\u544a", "announcement"}, new String[]{"\u901a\u77e5", "notice"}, new String[]{"\u516c\u793a", "publicity"})) {
                dd = new SysDictData();
                dd.setDictTypeId(noticeType.getId());
                dd.setLabel(e[0]);
                dd.setValue(e[1]);
                dd.setSort(Integer.valueOf(0));
                dd.setStatus(Integer.valueOf(1));
                dd.setCreatedBy(Long.valueOf(adminId));
                dd.setUpdatedBy(Long.valueOf(adminId));
                this.sysDictDataRepository.save(dd);
            }
        }
        if (this.sysDictTypeRepository.findAllByType("content_format").isEmpty()) {
            SysDictType contentFormat = new SysDictType();
            contentFormat.setName("\u5185\u5bb9\u683c\u5f0f");
            contentFormat.setType("content_format");
            contentFormat.setStatus(Integer.valueOf(1));
            contentFormat.setRemark("\u5185\u5bb9\u7ba1\u7406\uff1aHTML / Markdown");
            contentFormat.setCreatedBy(Long.valueOf(adminId));
            contentFormat.setUpdatedBy(Long.valueOf(adminId));
            contentFormat = (SysDictType)this.sysDictTypeRepository.save(contentFormat);
            for (String[] e : List.of(new String[]{"HTML", "html"}, new String[]{"Markdown", "markdown"})) {
                dd = new SysDictData();
                dd.setDictTypeId(contentFormat.getId());
                dd.setLabel(e[0]);
                dd.setValue(e[1]);
                dd.setSort(Integer.valueOf(0));
                dd.setStatus(Integer.valueOf(1));
                dd.setCreatedBy(Long.valueOf(adminId));
                dd.setUpdatedBy(Long.valueOf(adminId));
                this.sysDictDataRepository.save(dd);
            }
        }
    }

    private void seedConfig(long adminId) {
        for (String[] e : List.of(new String[]{"siteName", "BS Ball"}, new String[]{"siteTitle", "\u8d5b\u4e8b\u4e0e\u6570\u636e\u5c55\u793a"}, new String[]{"publicViewCount", "true"}, new String[]{"portalDevtoolsGuard", "true"}, new String[]{"portalDevtoolsGuardCopyrightNotice", "true"})) {
            SysConfig c = new SysConfig();
            c.setTenantId(Long.valueOf(this.resolveSeedTenantId()));
            c.setConfigKey(e[0]);
            c.setConfigValue(e[1]);
            this.sysConfigRepository.save(c);
        }
    }

    private void seedAdminRoleAndBindUser(long adminId) {
        List<SysMenu> menus = this.sysMenuRepository.findAll();
        List<SysApi> apis = this.sysApiRepository.findAll();
        List<Long> allMenuIds = menus.stream().map(BaseEntity::getId).collect(Collectors.toList());
        List<Long> allApiIds = apis.stream().map(BaseEntity::getId).collect(Collectors.toList());
        List<Long> guestApiIds = apis.stream().filter(arg_0 -> this.isGuestRolePublicGetApi(arg_0)).map(BaseEntity::getId).collect(Collectors.toList());
        SysRole adminRole = this.sysRoleRepository.findByTenantIdIsNullAndCode("admin").orElse(null);
        if (adminRole == null) {
            adminRole = new SysRole();
            adminRole.setName("\u8d85\u7ea7\u7ba1\u7406\u5458");
            adminRole.setCode("admin");
            adminRole.setStatus(Integer.valueOf(1));
            adminRole.setSort(Integer.valueOf(0));
        }
        adminRole.setCreatedBy(Long.valueOf(adminId));
        adminRole.setUpdatedBy(Long.valueOf(adminId));
        adminRole = (SysRole)this.sysRoleRepository.save(adminRole);
        long adminRoleId = adminRole.getId();
        this.sysRoleMenuRepository.deleteByRoleId(Long.valueOf(adminRoleId));
        for (Long menuId : allMenuIds) {
            SysRoleMenu rm = new SysRoleMenu();
            rm.setRoleId(Long.valueOf(adminRoleId));
            rm.setMenuId(menuId);
            rm.setCreatedBy(Long.valueOf(adminId));
            rm.setUpdatedBy(Long.valueOf(adminId));
            this.sysRoleMenuRepository.save(rm);
        }
        this.sysRoleApiRepository.deleteByRoleId(Long.valueOf(adminRoleId));
        for (Long apiId : allApiIds) {
            SysRoleApi ra = new SysRoleApi();
            ra.setRoleId(Long.valueOf(adminRoleId));
            ra.setApiId(apiId);
            ra.setCreatedBy(Long.valueOf(adminId));
            ra.setUpdatedBy(Long.valueOf(adminId));
            this.sysRoleApiRepository.save(ra);
        }
        ArrayList<String> guestMenuPaths = new ArrayList<String>();
        if (this.initSeedProperties.isSeedBusinessMenusAndApis()) {
            guestMenuPaths.add("/admin/leagues");
            guestMenuPaths.add("/admin/teams");
            guestMenuPaths.add("/admin/events");
            guestMenuPaths.add("/admin/players");
        }
        if (this.initSeedProperties.isSeedContentMenusAndApis()) {
            guestMenuPaths.add("/admin/content");
        }
        List<Long> guestMenuIds = menus.stream().filter(m -> m.getPath() != null && guestMenuPaths.contains(m.getPath())).map(BaseEntity::getId).distinct().toList();
        SysRole guestRole = this.sysRoleRepository.findByTenantIdIsNullAndCode("guest").orElse(null);
        if (guestRole == null) {
            guestRole = new SysRole();
            guestRole.setName("\u6e38\u5ba2");
            guestRole.setCode("guest");
            guestRole.setStatus(Integer.valueOf(1));
            guestRole.setSort(Integer.valueOf(99));
        }
        guestRole.setCreatedBy(Long.valueOf(adminId));
        guestRole.setUpdatedBy(Long.valueOf(adminId));
        guestRole = (SysRole)this.sysRoleRepository.save(guestRole);
        this.sysRoleMenuRepository.deleteByRoleId(guestRole.getId());
        for (Long menuId : guestMenuIds) {
            SysRoleMenu rm = new SysRoleMenu();
            rm.setRoleId(guestRole.getId());
            rm.setMenuId(menuId);
            rm.setCreatedBy(Long.valueOf(adminId));
            rm.setUpdatedBy(Long.valueOf(adminId));
            this.sysRoleMenuRepository.save(rm);
        }
        this.sysRoleApiRepository.deleteByRoleId(guestRole.getId());
        for (Long apiId : guestApiIds) {
            SysRoleApi ra = new SysRoleApi();
            ra.setRoleId(guestRole.getId());
            ra.setApiId(apiId);
            ra.setCreatedBy(Long.valueOf(adminId));
            ra.setUpdatedBy(Long.valueOf(adminId));
            this.sysRoleApiRepository.save(ra);
        }
        if (this.sysUserRepository.count() == 0L) {
            SysUser admin = (SysUser)this.sysUserRepository.findById(adminId).orElseThrow();
            SysUserRole ur = new SysUserRole();
            ur.setUserId(admin.getId());
            ur.setRoleId(Long.valueOf(adminRoleId));
            ur.setCreatedBy(Long.valueOf(adminId));
            ur.setUpdatedBy(Long.valueOf(adminId));
            this.sysUserRoleRepository.save(ur);
        } else {
            this.sysUserRepository.findByUsernameAndDeletedAtIsNull("admin").ifPresent(u -> {
                this.sysUserRoleRepository.deleteByUserId(u.getId());
                SysUserRole ur = new SysUserRole();
                ur.setUserId(u.getId());
                ur.setRoleId(Long.valueOf(adminRoleId));
                ur.setCreatedBy(u.getId());
                ur.setUpdatedBy(u.getId());
                this.sysUserRoleRepository.save(ur);
            });
        }
    }

    private String toJsonArray(List<Long> ids) {
        return "[" + ids.stream().map(String::valueOf).collect(Collectors.joining(",")) + "]";
    }

    private boolean isGuestRolePublicGetApi(SysApi a) {
        boolean contentGet;
        if (a.getPath() == null) {
            return false;
        }
        String path = a.getPath();
        // 微信注册/登录为门户公开认证入口（Issue #848，免登录）：
        // 即使部署环境覆盖 APP_GUEST_WHITELIST 未含 /auth/wechat，新装环境也需授予 guest
        if (path.startsWith("/auth/wechat/")) {
            return true;
        }
        if (!"GET".equals(a.getMethod())) {
            return false;
        }
        // 微信 JSSDK 签名是门户公开能力（比赛/球员等分享卡片），新装环境也需授予 guest
        if (path.equals("/wechat/jssdk-config")) {
            return true;
        }
        // 公开个人主页是门户公开能力；即使未开启 business 种子也放行；只匹配 /player/*/clubhouse
        if (path.startsWith("/player/") && path.contains("/clubhouse")) {
            return true;
        }
        // 公开赛事荣誉是门户公开能力（需主办方开启公开开关，服务层校验）；只匹配 /event/*/honors/public
        if (path.startsWith("/event/") && path.endsWith("/honors/public")) {
            return true;
        }
        if (path.contains("/stadium")) {
            return true;
        }
        // 区划目录（省市级联 / 七大区）是门户公开只读数据：新装环境此谓词兜底授予 guest，
        // 避免匿名访客、普通用户与球队管理员在分区页、球队编辑级联上 403（Issue #751）。
        if (path.startsWith("/region/china")) {
            return true;
        }
        boolean businessGet = path.contains("/league") || path.contains("/team") || path.contains("/event") || path.contains("/game") || path.contains("/stats") || path.contains("/player") || path.contains("/coach");
        boolean bl = contentGet = path.contains("/sys/article") || path.contains("/sys/notice");
        if (this.initSeedProperties.isSeedBusinessMenusAndApis() && businessGet) {
            return true;
        }
        return this.initSeedProperties.isSeedContentMenusAndApis() && contentGet;
    }

    @Generated
    public InitDataRunner(SysMenuRepository sysMenuRepository, SysApiRepository sysApiRepository, SysDictTypeRepository sysDictTypeRepository, SysDictDataRepository sysDictDataRepository, SysConfigRepository sysConfigRepository, SysRoleRepository sysRoleRepository, SysUserRepository sysUserRepository, SysRoleMenuRepository sysRoleMenuRepository, SysRoleApiRepository sysRoleApiRepository, SysUserRoleRepository sysUserRoleRepository, StadiumRepository stadiumRepository, TenantProperties tenantProperties, InitSeedProperties initSeedProperties, SysMenuApiRepository sysMenuApiRepository) {
        this.sysMenuRepository = sysMenuRepository;
        this.sysApiRepository = sysApiRepository;
        this.sysDictTypeRepository = sysDictTypeRepository;
        this.sysDictDataRepository = sysDictDataRepository;
        this.sysConfigRepository = sysConfigRepository;
        this.sysRoleRepository = sysRoleRepository;
        this.sysUserRepository = sysUserRepository;
        this.sysRoleMenuRepository = sysRoleMenuRepository;
        this.sysRoleApiRepository = sysRoleApiRepository;
        this.sysUserRoleRepository = sysUserRoleRepository;
        this.stadiumRepository = stadiumRepository;
        this.tenantProperties = tenantProperties;
        this.initSeedProperties = initSeedProperties;
        this.sysMenuApiRepository = sysMenuApiRepository;
    }

    record PortalRole(String code, String name, String desc, int sort) {
    }

    private record ApiDef(String path, String method, String desc, String group) {
    }

    private record ButtonSeed(String parentPath, String title, String permission, int sort, String[] apiBindings) {
    }
}




