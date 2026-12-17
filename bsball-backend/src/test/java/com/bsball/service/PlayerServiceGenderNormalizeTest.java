package com.bsball.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.bsball.model.entity.Player;
import com.bsball.repository.GamePlayerStatRepository;
import com.bsball.repository.PlayerClaimRepository;
import com.bsball.repository.PlayerRepository;
import com.bsball.repository.PlayerTeamRepository;
import com.bsball.repository.TeamRepository;
import com.bsball.service.query.ScopeQuerySupport;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

/**
 * Issue #532：gender（性别）归一化纯单元测试。
 * <p>仅验证 normalize 链对 create / update 两条路径的性别钳制行为：
 * null 保持不动（DB 可空，运行态视同未知），0~2 合法值原样保留，越界一律钳为 0。
 * 纯 Mockito 风格，不启容器、不连库。
 */
@ExtendWith(MockitoExtension.class)
@DisplayName("PlayerService：gender 性别归一化（0=未知/未填，1=男，2=女，越界钳 0，null 透传）")
class PlayerServiceGenderNormalizeTest {

    private static final long TENANT = 9L;
    private static final long USER = 42L;
    private static final long PLAYER_ID = 3L;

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

    private PlayerService service;

    @BeforeEach
    void setUp() {
        service = new PlayerService(playerRepository, teamRepository, playerTeamRepository, statsService,
                accountScopeService, scopeQuerySupport, resourceGuard, personnelHistoryRecorder,
                playerTeamService, tenantQueryPolicyService, sysConfigService, playerClaimRepository,
                gamePlayerStatRepository, null);
    }

    @Test
    @DisplayName("create：gender=3 越界 → 钳为 0")
    void create_genderAboveRange_clampedToZero() {
        Player entity = draftWithGender(3);
        stubCreatePipeline(entity);

        Player saved = service.create(entity);

        assertEquals(Integer.valueOf(0), saved.getGender());
    }

    @Test
    @DisplayName("create：gender=-1 越界 → 钳为 0")
    void create_genderBelowRange_clampedToZero() {
        Player entity = draftWithGender(-1);
        stubCreatePipeline(entity);

        Player saved = service.create(entity);

        assertEquals(Integer.valueOf(0), saved.getGender());
    }

    @Test
    @DisplayName("create：gender=1 合法值 → 保持 1")
    void create_genderValidKept() {
        Player entity = draftWithGender(1);
        stubCreatePipeline(entity);

        Player saved = service.create(entity);

        assertEquals(Integer.valueOf(1), saved.getGender());
    }

    @Test
    @DisplayName("create：gender=null → 保持 null（非必填，允许未填）")
    void create_genderNullKept() {
        Player entity = draftWithGender(null);
        stubCreatePipeline(entity);

        Player saved = service.create(entity);

        assertNull(saved.getGender());
    }

    @Test
    @DisplayName("create：gender=0 边界值 → 保持 0")
    void create_genderZeroBoundary_kept() {
        Player entity = draftWithGender(0);
        stubCreatePipeline(entity);

        Player saved = service.create(entity);

        assertEquals(Integer.valueOf(0), saved.getGender());
    }

    @Test
    @DisplayName("自助建档：gender 越界钳 0（自助通道已开放，仅钳制）")
    void createSelfProfile_genderInjected_normalizedToZero() {
        stubSelfCreatePipeline();
        // 不设 birthDate → 跳过同名同生日去重查询；gender 越界由 normalize 链钳 0
        Player draft = draftWithGender(3);
        draft.setName("张三");

        Player saved = service.createSelfProfile(USER, draft);

        assertEquals(Integer.valueOf(0), saved.getGender());
        assertEquals(Long.valueOf(USER), saved.getUserId());
    }

    @Test
    @DisplayName("自助建档：gender=1 合法值保留 1")
    void createSelfProfile_genderValid_kept() {
        stubSelfCreatePipeline();
        Player draft = draftWithGender(1);
        draft.setName("张三");

        Player saved = service.createSelfProfile(USER, draft);

        assertEquals(Integer.valueOf(1), saved.getGender());
    }

    @Test
    @DisplayName("update：gender=3 越界 → 钳为 0")
    void update_genderAboveRange_clampedToZero() {
        stubUpdatePipeline();
        Player entity = draftWithGender(3);

        Player saved = service.update(PLAYER_ID, entity);

        assertEquals(Integer.valueOf(0), saved.getGender());
    }

    @Test
    @DisplayName("update：gender=null → 保持 null（允许清空为未填）")
    void update_genderNullKept() {
        stubUpdatePipeline();
        Player entity = draftWithGender(null);

        Player saved = service.update(PLAYER_ID, entity);

        assertNull(saved.getGender());
    }

    @Test
    @DisplayName("update：gender=2 合法值 → 保持 2")
    void update_genderValidKept() {
        stubUpdatePipeline();
        Player entity = draftWithGender(2);

        Player saved = service.update(PLAYER_ID, entity);

        assertEquals(Integer.valueOf(2), saved.getGender());
    }

    @Test
    @DisplayName("SELF 编辑：gender 白名单值 1/2/0/字符串\"2\" 逐一生效，非法字符串\"abc\" 静默归 0")
    void updateSelfProfile_genderValidForms_applied() {
        when(playerRepository.findById(PLAYER_ID)).thenReturn(
                Optional.of(selfPlayer()), Optional.of(selfPlayer()),
                Optional.of(selfPlayer()), Optional.of(selfPlayer()),
                Optional.of(selfPlayer()));
        when(playerRepository.save(any(Player.class))).thenAnswer(invocation -> invocation.getArgument(0));

        assertEquals(Integer.valueOf(1),
                service.updateSelfProfile(PLAYER_ID, Map.of("gender", 1)).getGender());
        assertEquals(Integer.valueOf(2),
                service.updateSelfProfile(PLAYER_ID, Map.of("gender", 2)).getGender());
        assertEquals(Integer.valueOf(0),
                service.updateSelfProfile(PLAYER_ID, Map.of("gender", 0)).getGender());
        assertEquals(Integer.valueOf(2),
                service.updateSelfProfile(PLAYER_ID, Map.of("gender", "2")).getGender());
        assertEquals(Integer.valueOf(0),
                service.updateSelfProfile(PLAYER_ID, Map.of("gender", "abc")).getGender());
    }

    @Test
    @DisplayName("SELF 编辑：gender=3 越界 → normalize 钳 0")
    void updateSelfProfile_genderAboveRange_clampedToZero() {
        stubSelfEditPipeline();

        Player saved = service.updateSelfProfile(PLAYER_ID, Map.of("gender", 3));

        assertEquals(Integer.valueOf(0), saved.getGender());
    }

    @Test
    @DisplayName("SELF 编辑：gender=null → 清空为 null（非必填，允许未填）")
    void updateSelfProfile_genderNull_clearsField() {
        stubSelfEditPipeline();
        Map<String, Object> body = new HashMap<>();
        body.put("gender", null);

        Player saved = service.updateSelfProfile(PLAYER_ID, body);

        assertNull(saved.getGender());
    }

    @Test
    @DisplayName("SELF 编辑：gender 非标量（Map）→ 跳过保持原值")
    void updateSelfProfile_genderNonScalar_kept() {
        Player p = selfPlayer();
        p.setGender(2);
        when(playerRepository.findById(PLAYER_ID)).thenReturn(Optional.of(p));
        when(playerRepository.save(any(Player.class))).thenAnswer(invocation -> invocation.getArgument(0));
        Map<String, Object> body = new HashMap<>();
        body.put("gender", Map.of());

        Player saved = service.updateSelfProfile(PLAYER_ID, body);

        assertEquals(Integer.valueOf(2), saved.getGender());
        verify(playerRepository).save(p);
    }

    @Test
    @DisplayName("SELF 编辑：白名单外键 teamId 仍被忽略")
    void updateSelfProfile_nonWhitelistedKey_teamIdIgnored() {
        Player p = selfPlayer();
        p.setTeamId(5L);
        when(playerRepository.findById(PLAYER_ID)).thenReturn(Optional.of(p));
        when(playerRepository.save(any(Player.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Player saved = service.updateSelfProfile(PLAYER_ID, Map.of("teamId", 8L));

        assertEquals(Long.valueOf(5L), saved.getTeamId());
    }

    @Test
    @DisplayName("批量导入 overwrite：导入行未带 gender → 保留既有 1")
    void batchImport_overwrite_keepsExistingGender() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT);
        Player existing = new Player();
        existing.setId(7L);
        existing.setTenantId(TENANT);
        existing.setName("张三");
        existing.setBirthDate("2000-01-01");
        existing.setGender(1);
        Player row = new Player();
        row.setName("张三");
        row.setBirthDate("2000-01-01");
        when(playerRepository.findByDeletedAtIsNullAndTenantId(TENANT)).thenReturn(List.of(existing));
        when(playerRepository.save(any(Player.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Map<String, Object> result = service.batchImport(List.of(row), "overwrite");

        assertEquals(Integer.valueOf(1), result.get("updated"));
        assertEquals(Integer.valueOf(1), row.getGender());
        verify(playerRepository).save(row);
    }

    @Test
    @DisplayName("批量导入新增：gender=2 合法值透传落库")
    void batchImport_create_genderValidKept() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT);
        Player row = new Player();
        row.setName("李四");
        row.setBirthDate("2001-02-02");
        row.setGender(2);
        when(playerRepository.findByDeletedAtIsNullAndTenantId(TENANT)).thenReturn(List.of());
        when(playerRepository.save(any(Player.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Map<String, Object> result = service.batchImport(List.of(row), "overwrite");

        assertEquals(Integer.valueOf(1), result.get("created"));
        assertEquals(Integer.valueOf(2), row.getGender());
        verify(playerRepository).save(row);
    }

    @Test
    @DisplayName("批量导入新增：gender=99 越界 → 钳 0（导入路径钳制锚点）")
    void batchImport_create_genderAboveRange_clampedToZero() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT);
        Player row = new Player();
        row.setName("王五");
        row.setBirthDate("2002-03-03");
        row.setGender(99);
        when(playerRepository.findByDeletedAtIsNullAndTenantId(TENANT)).thenReturn(List.of());
        when(playerRepository.save(any(Player.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Map<String, Object> result = service.batchImport(List.of(row), "overwrite");

        assertEquals(Integer.valueOf(1), result.get("created"));
        assertEquals(Integer.valueOf(0), row.getGender());
        verify(playerRepository).save(row);
    }

    /** create 路径通用桩：租户解析 + 经历计划（空计划）+ 落库透传。 */
    private void stubCreatePipeline(Player entity) {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT);
        when(playerTeamService.plan(any(Player.class), any(), anyBoolean())).thenReturn(emptyPlan());
        when(playerRepository.save(any(Player.class))).thenAnswer(invocation -> invocation.getArgument(0));
    }

    /** update 路径通用桩：既有档案 + 租户解析 + 经历计划（空计划）+ 落库透传。 */
    private void stubUpdatePipeline() {
        Player existing = draftWithGender(0);
        existing.setId(PLAYER_ID);
        existing.setTenantId(TENANT);
        when(playerRepository.findById(PLAYER_ID)).thenReturn(Optional.of(existing));
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT);
        when(playerTeamService.plan(any(Player.class), any(), anyBoolean())).thenReturn(emptyPlan());
        when(playerRepository.save(any(Player.class))).thenAnswer(invocation -> invocation.getArgument(0));
    }

    /** 自助建档（认领建档同链复用）通用桩：租户/开关/未关联/未认领 + 落库透传。 */
    private void stubSelfCreatePipeline() {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(TENANT);
        when(sysConfigService.getBoolean(TENANT, "portalPlayerSelfCreateEnabled", true)).thenReturn(true);
        when(playerRepository.findFirstByUserIdAndDeletedAtIsNull(USER)).thenReturn(Optional.empty());
        when(playerClaimRepository.existsByUserIdAndStatusAndDeletedAtIsNull(USER, "approved")).thenReturn(false);
        when(playerRepository.save(any(Player.class))).thenAnswer(invocation -> invocation.getArgument(0));
    }

    /** SELF 编辑（updateSelfProfile）通用桩：既有档案 + 落库透传（guard 为 void mock 默认放行）。 */
    private void stubSelfEditPipeline() {
        when(playerRepository.findById(PLAYER_ID)).thenReturn(Optional.of(selfPlayer()));
        when(playerRepository.save(any(Player.class))).thenAnswer(invocation -> invocation.getArgument(0));
    }

    /** SELF 编辑既有档案样本。 */
    private static Player selfPlayer() {
        Player p = new Player();
        p.setId(PLAYER_ID);
        return p;
    }

    /** 无球队经历的性别样本（teamId 为 null → 租户直接取当前上下文，不触 teamRepository）。 */
    private static Player draftWithGender(Integer gender) {
        Player p = new Player();
        p.setName("张三");
        p.setGender(gender);
        return p;
    }

    /** 空"当前经历"同步计划：镜像清空、无增删改。 */
    private static PlayerTeamService.PlayerTeamSyncPlan emptyPlan() {
        return new PlayerTeamService.PlayerTeamSyncPlan(List.of(), List.of(), List.of(), null,
                Set.of(), Set.of(), List.of());
    }
}
