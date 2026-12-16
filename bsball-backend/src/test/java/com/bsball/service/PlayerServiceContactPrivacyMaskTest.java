package com.bsball.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.bsball.core.CurrentUserHolder;
import com.bsball.model.dto.EffectiveScope;
import com.bsball.model.entity.Player;
import com.bsball.repository.GamePlayerStatRepository;
import com.bsball.repository.PlayerClaimRepository;
import com.bsball.repository.PlayerRepository;
import com.bsball.repository.PlayerTeamRepository;
import com.bsball.repository.SysUserTenantRepository;
import com.bsball.repository.TeamRepository;
import com.bsball.service.query.ScopeQuerySupport;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

/**
 * Issue #463：公开出口联系方式脱敏（contact_phone_public / contact_email_public）纯单元测试。
 * <p>验证 {@code maskContactForPublicView} 的豁免口径（本人/所属球队管理者/租管/超管不脱敏，
 * 匿名与其他登录用户脱敏；flag 为 null 或非 0 视为公开）与写路径保护
 * （update 继承开关原值、SELF 通道开关编辑与非法值跳过）。
 * 纯 Mockito 风格，不启容器、不连库。
 */
@ExtendWith(MockitoExtension.class)
@DisplayName("PlayerService：联系方式隐私开关与公开出口脱敏（1=公开默认，0=隐藏，null 视为公开）")
class PlayerServiceContactPrivacyMaskTest {

    private static final long TENANT = 9L;
    private static final long VIEWER = 99L;
    private static final long OWNER = 42L;
    private static final long PLAYER_ID = 3L;
    private static final long TEAM_ID = 7L;
    private static final String PHONE = "13800000000";
    private static final String EMAIL = "player@example.com";

    @Mock
    private PlayerRepository playerRepository;

    @Mock
    private TeamRepository teamRepository;

    @Mock
    private PlayerTeamRepository playerTeamRepository;

    @Mock
    private StatsService statsService;

    @Mock
    private AccountScopeService accountScopeService;

    @Mock
    private ScopeQuerySupport scopeQuerySupport;

    @Mock
    private ResourceGuard resourceGuard;

    @Mock
    private PersonnelHistoryRecorder personnelHistoryRecorder;

    @Mock
    private PlayerTeamService playerTeamService;

    @Mock
    private TenantQueryPolicyService tenantQueryPolicyService;

    @Mock
    private SysConfigService sysConfigService;

    @Mock
    private PlayerClaimRepository playerClaimRepository;

    @Mock
    private GamePlayerStatRepository gamePlayerStatRepository;

    @Mock
    private SysUserTenantRepository sysUserTenantRepository;

    private PlayerService service;

    @BeforeEach
    void setUp() {
        CurrentUserHolder.clear();
        service = new PlayerService(playerRepository, teamRepository, playerTeamRepository, statsService,
                accountScopeService, scopeQuerySupport, resourceGuard, personnelHistoryRecorder,
                playerTeamService, tenantQueryPolicyService, sysConfigService, playerClaimRepository,
                gamePlayerStatRepository, sysUserTenantRepository);
    }

    @AfterEach
    void tearDown() {
        CurrentUserHolder.clear();
    }

    // ------------------------------------------------------------------ maskContactForPublicView：脱敏面

    @Test
    @DisplayName("mask：flag=1 + 匿名 → 联系方式保留")
    void mask_flagOne_anonymous_kept() {
        Player p = player(1, 1);

        service.maskContactForPublicView(List.of(p));

        assertEquals(PHONE, p.getContactPhone());
        assertEquals(EMAIL, p.getContactEmail());
    }

    @Test
    @DisplayName("mask：flag=0 + 匿名 → 电话与邮箱均置空（仅内存脱敏，不动 flag）")
    void mask_flagZero_anonymous_masked() {
        Player p = player(0, 0);

        service.maskContactForPublicView(List.of(p));

        assertNull(p.getContactPhone());
        assertNull(p.getContactEmail());
        assertEquals(Integer.valueOf(0), p.getContactPhonePublic());
        assertEquals(Integer.valueOf(0), p.getContactEmailPublic());
    }

    @Test
    @DisplayName("mask：flag=0 + 其他登录用户（非本人/非管理者）→ 脱敏")
    void mask_flagZero_otherLoggedInUser_masked() {
        CurrentUserHolder.set(VIEWER, TENANT);
        Player p = player(0, 0);
        p.setUserId(OWNER);
        when(resourceGuard.isCurrentUserSuperAdmin()).thenReturn(false);
        when(accountScopeService.resolveCurrent()).thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of()));
        when(playerTeamService.currentTeamIdsByPlayerIds(any())).thenReturn(Map.of());

        service.maskContactForPublicView(List.of(p));

        assertNull(p.getContactPhone());
        assertNull(p.getContactEmail());
    }

    @Test
    @DisplayName("mask：flag=null → 视为公开（隐藏面只收窄不扩大）→ 保留")
    void mask_flagNull_treatedAsPublic_kept() {
        Player p = player(null, null);

        service.maskContactForPublicView(List.of(p));

        assertEquals(PHONE, p.getContactPhone());
        assertEquals(EMAIL, p.getContactEmail());
    }

    // ------------------------------------------------------------------ maskContactForPublicView：短路行为

    @Test
    @DisplayName("mask：匿名 + 整页全 flag=1 → 短路返回，不触球队映射查询")
    void mask_anonymous_allPublicFlag_neverQueriesTeamMapping() {
        Player p1 = player(1, 1);
        Player p2 = player(1, 1);
        p2.setId(PLAYER_ID + 1);

        service.maskContactForPublicView(List.of(p1, p2));

        assertEquals(PHONE, p1.getContactPhone());
        assertEquals(EMAIL, p1.getContactEmail());
        assertEquals(PHONE, p2.getContactPhone());
        assertEquals(EMAIL, p2.getContactEmail());
        verify(playerTeamService, never()).currentTeamIdsByPlayerIds(any());
    }

    @Test
    @DisplayName("mask：匿名 + 整页存在 flag=0（混合页）→ 不触球队映射查询，仅 flag==0 字段置空")
    void mask_anonymous_mixedHiddenFlag_neverQueriesTeamMapping() {
        Player hidden = player(0, 1);
        Player open = player(1, 1);
        open.setId(PLAYER_ID + 1);

        service.maskContactForPublicView(List.of(hidden, open));

        assertNull(hidden.getContactPhone());
        assertEquals(EMAIL, hidden.getContactEmail());
        assertEquals(PHONE, open.getContactPhone());
        assertEquals(EMAIL, open.getContactEmail());
        verify(playerTeamService, never()).currentTeamIdsByPlayerIds(any());
    }

    // ------------------------------------------------------------------ maskContactForPublicView：豁免面

    @Test
    @DisplayName("mask：flag=0 + 认领人本人 → 保留")
    void mask_flagZero_selfClaimed_kept() {
        CurrentUserHolder.set(OWNER, TENANT);
        Player p = player(0, 0);
        p.setUserId(OWNER);
        when(resourceGuard.isCurrentUserSuperAdmin()).thenReturn(false);
        when(accountScopeService.resolveCurrent()).thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of()));
        when(playerTeamService.currentTeamIdsByPlayerIds(any())).thenReturn(Map.of());

        service.maskContactForPublicView(List.of(p));

        assertEquals(PHONE, p.getContactPhone());
        assertEquals(EMAIL, p.getContactEmail());
    }

    @Test
    @DisplayName("mask：flag=0 + 超管 → 全部豁免（不触经历/范围查询）")
    void mask_flagZero_superAdmin_kept() {
        CurrentUserHolder.set(VIEWER, TENANT);
        Player p = player(0, 0);
        when(resourceGuard.isCurrentUserSuperAdmin()).thenReturn(true);

        service.maskContactForPublicView(List.of(p));

        assertEquals(PHONE, p.getContactPhone());
        assertEquals(EMAIL, p.getContactEmail());
        verify(playerTeamService, never()).currentTeamIdsByPlayerIds(any());
    }

    @Test
    @DisplayName("mask：flag=0 + 租户管理员（租户内不受限且确属本租户成员）→ 全部豁免（不触经历查询）")
    void mask_flagZero_tenantAdmin_kept() {
        CurrentUserHolder.set(VIEWER, TENANT);
        Player p = player(0, 0);
        when(resourceGuard.isCurrentUserSuperAdmin()).thenReturn(false);
        when(accountScopeService.resolveCurrent()).thenReturn(EffectiveScope.unrestricted());
        when(sysUserTenantRepository.existsByUserIdAndTenantIdAndDeletedAtIsNull(VIEWER, TENANT)).thenReturn(true);

        service.maskContactForPublicView(List.of(p));

        assertEquals(PHONE, p.getContactPhone());
        assertEquals(EMAIL, p.getContactEmail());
        verify(playerTeamService, never()).currentTeamIdsByPlayerIds(any());
    }

    @Test
    @DisplayName("mask：flag=0 + 跨租户管理员（unrestricted 但非本租户成员）→ 不豁免，仍脱敏")
    void mask_flagZero_crossTenantAdmin_masked() {
        CurrentUserHolder.set(VIEWER, TENANT);
        Player p = player(0, 0);
        when(resourceGuard.isCurrentUserSuperAdmin()).thenReturn(false);
        when(accountScopeService.resolveCurrent()).thenReturn(EffectiveScope.unrestricted());
        when(sysUserTenantRepository.existsByUserIdAndTenantIdAndDeletedAtIsNull(VIEWER, TENANT)).thenReturn(false);

        service.maskContactForPublicView(List.of(p));

        assertNull(p.getContactPhone());
        assertNull(p.getContactEmail());
        verify(playerTeamService, never()).currentTeamIdsByPlayerIds(any());
    }

    @Test
    @DisplayName("batchImport overwrite：继承既有联系方式开关，不因导入实体默认 1 把隐藏重置为公开")
    void batchImport_overwrite_inheritsPrivacyFlags() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT);
        Player existing = player(0, 0);
        existing.setName("张三");
        existing.setBirthDate("2000-01-01");
        when(playerRepository.findByDeletedAtIsNullAndTenantId(TENANT)).thenReturn(List.of(existing));
        Player incoming = new Player();
        incoming.setName("张三");
        incoming.setBirthDate("2000-01-01");
        assertEquals(Integer.valueOf(1), incoming.getContactPhonePublic());
        Player[] saved = new Player[1];
        when(playerRepository.save(any(Player.class))).thenAnswer(inv -> {
            Player arg = inv.getArgument(0);
            saved[0] = arg;
            return arg;
        });

        Map<String, Object> result = service.batchImport(List.of(incoming), "overwrite");

        assertEquals(1, result.get("updated"));
        assertNotNull(saved[0]);
        assertEquals(Integer.valueOf(0), saved[0].getContactPhonePublic());
        assertEquals(Integer.valueOf(0), saved[0].getContactEmailPublic());
    }

    @Test
    @DisplayName("mask：flag=0 + 所属球队管理者（canManageTeam 命中，纯读豁免）→ 保留")
    void mask_flagZero_teamManager_kept() {
        CurrentUserHolder.set(VIEWER, TENANT);
        Player p = player(0, 0);
        p.setUserId(OWNER);
        when(resourceGuard.isCurrentUserSuperAdmin()).thenReturn(false);
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(TEAM_ID)));
        when(playerTeamService.currentTeamIdsByPlayerIds(any()))
                .thenReturn(Map.of(PLAYER_ID, Set.of(TEAM_ID)));

        service.maskContactForPublicView(List.of(p));

        assertEquals(PHONE, p.getContactPhone());
        assertEquals(EMAIL, p.getContactEmail());
    }

    // ------------------------------------------------------------------ update：开关继承保护

    @Test
    @DisplayName("update：payload 缺开关列 → 继承 existing 的 flag（防 admin 全量回传清库）")
    void update_missingFlagKeys_inheritExisting() {
        stubUpdatePipeline(0, 0);
        Player entity = new Player();
        entity.setName("张三");

        service.update(PLAYER_ID, entity);

        ArgumentCaptor<Player> cap = ArgumentCaptor.forClass(Player.class);
        verify(playerRepository).save(cap.capture());
        assertEquals(Integer.valueOf(0), cap.getValue().getContactPhonePublic());
        assertEquals(Integer.valueOf(0), cap.getValue().getContactEmailPublic());
    }

    // ------------------------------------------------------------------ updateSelfProfile：SELF 通道开关

    @Test
    @DisplayName("self 通道：contactPhonePublic=0 / contactEmailPublic=0 生效，联系值保留")
    void self_setFlagsZero_appliedAndContactKept() {
        Player existing = player(1, 1);
        when(playerRepository.findById(PLAYER_ID)).thenReturn(Optional.of(existing));
        when(playerRepository.save(any(Player.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Player saved = service.updateSelfProfile(PLAYER_ID,
                Map.of("contactPhonePublic", 0, "contactEmailPublic", 0));

        assertEquals(Integer.valueOf(0), saved.getContactPhonePublic());
        assertEquals(Integer.valueOf(0), saved.getContactEmailPublic());
        assertEquals(PHONE, saved.getContactPhone());
        assertEquals(EMAIL, saved.getContactEmail());
    }

    @Test
    @DisplayName("self 通道：body 缺开关键 → 保留库值")
    void self_missingFlagKeys_kept() {
        Player existing = player(1, 1);
        when(playerRepository.findById(PLAYER_ID)).thenReturn(Optional.of(existing));
        when(playerRepository.save(any(Player.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Player saved = service.updateSelfProfile(PLAYER_ID, Map.of("nickname", "新昵称"));

        assertEquals(Integer.valueOf(1), saved.getContactPhonePublic());
        assertEquals(Integer.valueOf(1), saved.getContactEmailPublic());
    }

    @Test
    @DisplayName("self 通道：开关传非数值 → 跳过（保留库值，隐藏面只收窄不扩大）")
    void self_nonNumericFlag_skipped() {
        Player existing = player(1, 1);
        when(playerRepository.findById(PLAYER_ID)).thenReturn(Optional.of(existing));
        when(playerRepository.save(any(Player.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Player saved = service.updateSelfProfile(PLAYER_ID, Map.of("contactPhonePublic", "yes"));

        assertEquals(Integer.valueOf(1), saved.getContactPhonePublic());
    }

    // ------------------------------------------------------------------ 辅助

    /** 开关样本（phoneFlag/emailFlag 可为 null；联系值恒填，便于断言置空/保留）。 */
    private static Player player(Integer phoneFlag, Integer emailFlag) {
        Player p = new Player();
        p.setId(PLAYER_ID);
        p.setTenantId(TENANT);
        p.setContactPhone(PHONE);
        p.setContactEmail(EMAIL);
        p.setContactPhonePublic(phoneFlag);
        p.setContactEmailPublic(emailFlag);
        return p;
    }

    /** update 路径通用桩：既有档案（flag 取样）+ 租户解析 + 经历计划（空计划）+ 落库透传。
     *  recordPlayerTeamTransitions 显式归 null（Mockito 对包装类型 Long 默认返回 0L，会误入回写分支二次 save）。 */
    private void stubUpdatePipeline(Integer phoneFlag, Integer emailFlag) {
        Player existing = player(phoneFlag, emailFlag);
        when(playerRepository.findById(PLAYER_ID)).thenReturn(Optional.of(existing));
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT);
        when(playerTeamService.plan(any(Player.class), any(), anyBoolean())).thenReturn(emptyPlan());
        when(personnelHistoryRecorder.recordPlayerTeamTransitions(any(Player.class), any(), any())).thenReturn(null);
        when(playerRepository.save(any(Player.class))).thenAnswer(invocation -> invocation.getArgument(0));
    }

    /** 空"当前经历"同步计划：镜像清空、无增删改。 */
    private static PlayerTeamService.PlayerTeamSyncPlan emptyPlan() {
        return new PlayerTeamService.PlayerTeamSyncPlan(List.of(), List.of(), List.of(), null,
                Set.of(), Set.of(), List.of());
    }
}
