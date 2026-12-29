/*
 * 账号权限重构（批次 2 / 批次 3b）：统一写保护组件 ResourceGuard 的单测。
 *
 * 覆盖语义（对照 spec §5.5；Issue #318 起球队维度收敛）：
 *  - 每个守卫：不受限（超管 / 租管）直接放行 + 受限越权 403；
 *  - assertCanManageTeam：命中自有球队集合放行；未命中一律 403（「联盟派生/接管」分支已随「去联盟归属」移除）；
 *  - assertCanCreateUnclaimedPlayer：本队命中放行；其余（含仅联盟身份）→ 403；不受限放行且不查库；
 *  - assertCanEditPlayerProfile：SELF（本人放行 / 他人 403）与 ROSTER（已认领上级只读 403；未认领本队可写）；
 *  - assertCanReviewClaim：reviewerType 不符 / 球队命中 / 未命中 分支；
 *  - 403 / 404 文案逐字一致（见 spec §5.5）。
 *
 * 风格参照 AccountScopeServiceTest：外部依赖一律 Mockito mock，不启动 Spring、不连库；
 * 被测 guard 手工 new（@Generated 构造器注入），CurrentUserHolder 为 ThreadLocal 需逐用例清理。
 */
package com.bsball.service;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.bsball.core.CurrentUserHolder;
import com.bsball.exception.BusinessException;
import com.bsball.model.dto.EffectiveScope;
import com.bsball.model.entity.Event;
import com.bsball.model.entity.EventTeam;
import com.bsball.model.entity.Game;
import com.bsball.model.entity.Player;
import com.bsball.model.entity.PlayerClaim;
import com.bsball.repository.EventRepository;
import com.bsball.repository.EventTeamRepository;
import com.bsball.repository.GameRepository;
import com.bsball.repository.PlayerRepository;
import com.bsball.service.ResourceGuard.PlayerEditChannel;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
@DisplayName("ResourceGuard：统一写保护（403 / 404 判定矩阵）")
class ResourceGuardTest {

    @Mock
    private AccountScopeService accountScopeService;

    @Mock
    private EventRepository eventRepository;

    @Mock
    private GameRepository gameRepository;

    @Mock
    private PlayerRepository playerRepository;

    @Mock
    private PlayerTeamService playerTeamService;

    @Mock
    private ApiPermissionService apiPermissionService;

    // 任务 #36：team 维度比赛守卫 + quick_record 功能授权「或」通道所需依赖
    @Mock
    private EventTeamRepository eventTeamRepository;

    @Mock
    private UserFeatureGrantService userFeatureGrantService;

    private ResourceGuard guard;

    @BeforeEach
    void setUp() {
        // CurrentUserHolder 为 ThreadLocal，用例起点必须清空（与 AccountScopeServiceTest 基线对齐）
        CurrentUserHolder.clear();
        guard = new ResourceGuard(accountScopeService, eventRepository, gameRepository, playerRepository,
                playerTeamService, apiPermissionService, eventTeamRepository, userFeatureGrantService);
    }

    @AfterEach
    void tearDown() {
        // CurrentUserHolder 为 ThreadLocal，用例结束显式清理，避免跨用例污染
        CurrentUserHolder.clear();
    }

    // ------------------------------------------------------------------ assertCanManageLeague

    @Test
    @DisplayName("联盟守卫：不受限直接放行（不触碰任何仓库）")
    void league_unrestricted_passes() {
        when(accountScopeService.resolveCurrent()).thenReturn(EffectiveScope.unrestricted());

        assertDoesNotThrow(() -> guard.assertCanManageLeague(null));
        assertDoesNotThrow(() -> guard.assertCanManageLeague(999L));
    }

    @Test
    @DisplayName("联盟守卫：受限仅放行自有联盟（10 放行 / 11 拒绝 403）")
    void league_restricted_managesOwnLeagueOnly() {
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(10L), Set.of()));

        assertDoesNotThrow(() -> guard.assertCanManageLeague(10L));
        BusinessException ex = assertThrows(BusinessException.class,
                () -> guard.assertCanManageLeague(11L));
        assertEquals(403, ex.getCode());
        assertEquals("无权管理该联盟", ex.getMessage());
    }

    @Test
    @DisplayName("联盟守卫：受限且 leagueId 为 null → 403")
    void league_restricted_null_forbidden() {
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(10L), Set.of()));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> guard.assertCanManageLeague(null));
        assertEquals(403, ex.getCode());
    }

    // ------------------------------------------------------------------ assertCanManageTeam

    @Test
    @DisplayName("球队守卫：不受限直接放行")
    void team_unrestricted_passes() {
        when(accountScopeService.resolveCurrent()).thenReturn(EffectiveScope.unrestricted());

        assertDoesNotThrow(() -> guard.assertCanManageTeam(999L));
    }

    @Test
    @DisplayName("球队守卫：球队管理员不能管理他人球队（100 放行 / 101 拒绝 403）")
    void teamManager_cannotEditOtherTeam() {
        // scope: teamIds=[100]
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(100L)));

        assertDoesNotThrow(() -> guard.assertCanManageTeam(100L));
        BusinessException ex = assertThrows(BusinessException.class,
                () -> guard.assertCanManageTeam(101L));
        assertEquals(403, ex.getCode());
        assertEquals("无权管理该球队", ex.getMessage());
    }

    @Test
    @DisplayName("球队守卫：主办方不可管理球队（联盟派生≠可管理）")
    void organizer_cannotEditTeamProfile() {
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(10L), Set.of()));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> guard.assertCanManageTeam(100L)); // 联盟派生≠可管理
        assertEquals(403, ex.getCode());
    }

    @Test
    @DisplayName("球队守卫：受限且 teamId 为 null → 403")
    void team_restricted_nullId_forbidden() {
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(10L), Set.of()));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> guard.assertCanManageTeam(null));
        assertEquals(403, ex.getCode());
        assertEquals("无权管理该球队", ex.getMessage());
    }

    // ------------------------------------------------------------------ assertCanManageEvent

    @Test
    @DisplayName("赛事守卫：不受限直接放行（不查库）")
    void event_unrestricted_passes() {
        when(accountScopeService.resolveCurrent()).thenReturn(EffectiveScope.unrestricted());

        assertDoesNotThrow(() -> guard.assertCanManageEvent(5L));
        verifyNoInteractions(eventRepository);
    }

    @Test
    @DisplayName("赛事守卫：主办方自有联盟赛事放行（event.leagueId 命中）")
    void event_ownLeague_passes() {
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(10L), Set.of()));
        when(eventRepository.findById(5L)).thenReturn(Optional.of(event(5L, 10L)));

        assertDoesNotThrow(() -> guard.assertCanManageEvent(5L));
    }

    @Test
    @DisplayName("赛事守卫：他方联盟赛事拒绝 403")
    void event_otherLeague_forbidden() {
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(10L), Set.of()));
        when(eventRepository.findById(5L)).thenReturn(Optional.of(event(5L, 11L)));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> guard.assertCanManageEvent(5L));
        assertEquals(403, ex.getCode());
        assertEquals("无权管理该赛事", ex.getMessage());
    }

    @Test
    @DisplayName("赛事守卫：赛事不存在 / leagueId 为空 → 403")
    void event_notFoundOrNullLeague_forbidden() {
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(10L), Set.of()));
        when(eventRepository.findById(5L)).thenReturn(Optional.empty());
        when(eventRepository.findById(6L)).thenReturn(Optional.of(event(6L, null)));

        assertEquals(403, assertThrows(BusinessException.class,
                () -> guard.assertCanManageEvent(5L)).getCode());
        assertEquals(403, assertThrows(BusinessException.class,
                () -> guard.assertCanManageEvent(6L)).getCode());
    }

    @Test
    @DisplayName("赛事守卫：受限且 eventId 为 null → 403（不查库）")
    void event_restricted_nullId_forbidden() {
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(10L), Set.of()));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> guard.assertCanManageEvent(null));
        assertEquals(403, ex.getCode());
        assertEquals("无权管理该赛事", ex.getMessage());
        verifyNoInteractions(eventRepository);
    }

    // ------------------------------------------------------------------ assertCanManageGame

    @Test
    @DisplayName("比赛守卫：不受限直接放行（不查库）")
    void game_unrestricted_passes() {
        when(accountScopeService.resolveCurrent()).thenReturn(EffectiveScope.unrestricted());

        assertDoesNotThrow(() -> guard.assertCanManageGame(7L));
        verifyNoInteractions(gameRepository, eventRepository);
    }

    @Test
    @DisplayName("比赛守卫：经赛事命中自有联盟放行")
    void game_ownLeague_passes() {
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(10L), Set.of()));
        when(gameRepository.findById(7L)).thenReturn(Optional.of(game(7L, 5L)));
        when(eventRepository.findById(5L)).thenReturn(Optional.of(event(5L, 10L)));

        assertDoesNotThrow(() -> guard.assertCanManageGame(7L));
    }

    @Test
    @DisplayName("比赛守卫：赛事属他方联盟 → 403")
    void game_otherLeague_forbidden() {
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(10L), Set.of()));
        when(gameRepository.findById(7L)).thenReturn(Optional.of(game(7L, 5L)));
        when(eventRepository.findById(5L)).thenReturn(Optional.of(event(5L, 11L)));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> guard.assertCanManageGame(7L));
        assertEquals(403, ex.getCode());
        assertEquals("无权管理该比赛", ex.getMessage());
    }

    @Test
    @DisplayName("比赛守卫：比赛不存在 / eventId 为空 / 赛事不存在 → 403")
    void game_missingChain_forbidden() {
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(10L), Set.of()));
        when(gameRepository.findById(7L)).thenReturn(Optional.empty());
        when(gameRepository.findById(8L)).thenReturn(Optional.of(game(8L, null)));
        when(gameRepository.findById(9L)).thenReturn(Optional.of(game(9L, 5L)));
        when(eventRepository.findById(5L)).thenReturn(Optional.empty());

        assertEquals(403, assertThrows(BusinessException.class,
                () -> guard.assertCanManageGame(7L)).getCode());
        assertEquals(403, assertThrows(BusinessException.class,
                () -> guard.assertCanManageGame(8L)).getCode());
        assertEquals(403, assertThrows(BusinessException.class,
                () -> guard.assertCanManageGame(9L)).getCode());
    }

    @Test
    @DisplayName("比赛守卫：受限且 gameId 为 null → 403（不查库）")
    void game_restricted_nullId_forbidden() {
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(10L), Set.of()));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> guard.assertCanManageGame(null));
        assertEquals(403, ex.getCode());
        assertEquals("无权管理该比赛", ex.getMessage());
        verifyNoInteractions(gameRepository, eventRepository);
    }

    // ------------------------------------------------------------------ assertCanManageGame：team 维度（任务 #36）

    @Test
    @DisplayName("比赛守卫（team 维度）：主队 ∈ 自有球队且已登记参赛 → 放行")
    void game_ownTeamRegistered_passes() {
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(100L)));
        when(gameRepository.findById(7L)).thenReturn(Optional.of(game(7L, 5L, 100L, 200L)));
        when(eventRepository.findById(5L)).thenReturn(Optional.of(event(5L, 11L)));
        when(eventTeamRepository.findByEventIdAndTeamIdAndDeletedAtIsNull(5L, 100L))
                .thenReturn(Optional.of(eventTeam(5L, 100L)));

        assertDoesNotThrow(() -> guard.assertCanManageGame(7L));
    }

    @Test
    @DisplayName("比赛守卫（team 维度）：客队 ∈ 自有球队且已登记参赛 → 放行")
    void game_awayTeamRegistered_passes() {
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(200L)));
        when(gameRepository.findById(7L)).thenReturn(Optional.of(game(7L, 5L, 100L, 200L)));
        when(eventRepository.findById(5L)).thenReturn(Optional.of(event(5L, 11L)));
        when(eventTeamRepository.findByEventIdAndTeamIdAndDeletedAtIsNull(5L, 200L))
                .thenReturn(Optional.of(eventTeam(5L, 200L)));

        assertDoesNotThrow(() -> guard.assertCanManageGame(7L));
    }

    @Test
    @DisplayName("比赛守卫（team 维度）：命中自有球队但未登记该赛事 → 403（防跨赛事越权）")
    void game_ownTeamNotRegistered_forbidden() {
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(100L)));
        when(gameRepository.findById(7L)).thenReturn(Optional.of(game(7L, 5L, 100L, 200L)));
        when(eventRepository.findById(5L)).thenReturn(Optional.of(event(5L, 11L)));
        when(eventTeamRepository.findByEventIdAndTeamIdAndDeletedAtIsNull(5L, 100L))
                .thenReturn(Optional.empty());

        BusinessException ex = assertThrows(BusinessException.class,
                () -> guard.assertCanManageGame(7L));
        assertEquals(403, ex.getCode());
        assertEquals("无权管理该比赛", ex.getMessage());
    }

    @Test
    @DisplayName("比赛守卫（team 维度）：两队均非自有 → 403（不查参赛登记）")
    void game_otherTeams_forbidden() {
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(300L)));
        when(gameRepository.findById(7L)).thenReturn(Optional.of(game(7L, 5L, 100L, 200L)));
        when(eventRepository.findById(5L)).thenReturn(Optional.of(event(5L, 11L)));

        assertEquals(403, assertThrows(BusinessException.class,
                () -> guard.assertCanManageGame(7L)).getCode());
        verifyNoInteractions(eventTeamRepository);
    }

    // ------------------------------------------------------------------ assertCanRecordGame：quick_record「或」通道（任务 #36）

    @Test
    @DisplayName("录制守卫：无管理权但已授予 quick_record（同租户）→ 放行")
    void record_quickRecordGrant_passes() {
        CurrentUserHolder.set(7L, 2L);
        when(accountScopeService.resolveCurrent()).thenReturn(EffectiveScope.empty());
        when(gameRepository.findById(7L)).thenReturn(Optional.of(recordableGame(7L, 5L, 2L)));
        when(eventRepository.findById(5L)).thenReturn(Optional.of(event(5L, 11L)));
        when(userFeatureGrantService.hasFeature(7L, 2L, UserFeatureGrantService.FEATURE_QUICK_RECORD))
                .thenReturn(true);

        assertDoesNotThrow(() -> guard.assertCanRecordGame(7L));
    }

    @Test
    @DisplayName("录制守卫：已授予 quick_record 但比赛属他租户 → 403（功能授权不放宽租户隔离）")
    void record_quickRecordGrant_crossTenant_forbidden() {
        CurrentUserHolder.set(7L, 2L);
        when(accountScopeService.resolveCurrent()).thenReturn(EffectiveScope.empty());
        when(gameRepository.findById(7L)).thenReturn(Optional.of(recordableGame(7L, 5L, 3L)));
        when(eventRepository.findById(5L)).thenReturn(Optional.of(event(5L, 11L)));
        when(userFeatureGrantService.hasFeature(7L, 2L, UserFeatureGrantService.FEATURE_QUICK_RECORD))
                .thenReturn(true);

        BusinessException ex = assertThrows(BusinessException.class,
                () -> guard.assertCanRecordGame(7L));
        assertEquals(403, ex.getCode());
        assertEquals("无权管理该比赛", ex.getMessage());
    }

    @Test
    @DisplayName("录制守卫：未授予 quick_record 且无管理权 → 403")
    void record_noGrant_forbidden() {
        CurrentUserHolder.set(7L, 2L);
        when(accountScopeService.resolveCurrent()).thenReturn(EffectiveScope.empty());
        when(gameRepository.findById(7L)).thenReturn(Optional.of(recordableGame(7L, 5L, 2L)));
        when(eventRepository.findById(5L)).thenReturn(Optional.of(event(5L, 11L)));
        when(userFeatureGrantService.hasFeature(7L, 2L, UserFeatureGrantService.FEATURE_QUICK_RECORD))
                .thenReturn(false);

        assertEquals(403, assertThrows(BusinessException.class,
                () -> guard.assertCanRecordGame(7L)).getCode());
    }

    @Test
    @DisplayName("录制守卫：已有管理权时直通，不查功能授权")
    void record_manageableWithoutGrant_passes() {
        when(accountScopeService.resolveCurrent()).thenReturn(EffectiveScope.unrestricted());

        assertDoesNotThrow(() -> guard.assertCanRecordGame(7L));
        verifyNoInteractions(userFeatureGrantService, gameRepository, eventRepository);
    }

    // ------------------------------------------------------------------ assertCanCreatePrivateGame（任务 #70 数据边界二期）

    @Test
    @DisplayName("建私人赛守卫：不受限直接放行（不查功能授权）")
    void createPrivateGame_unrestricted_passes() {
        when(accountScopeService.resolveCurrent()).thenReturn(EffectiveScope.unrestricted());

        assertDoesNotThrow(() -> guard.assertCanCreatePrivateGame(100L));
        verifyNoInteractions(userFeatureGrantService);
    }

    @Test
    @DisplayName("建私人赛守卫：受限＋quick_record 授权＋主队 ∈ 自有球队 → 放行")
    void createPrivateGame_restrictedOwnTeam_passes() {
        CurrentUserHolder.set(7L, 2L);
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(100L)));
        when(userFeatureGrantService.hasFeature(7L, 2L, UserFeatureGrantService.FEATURE_QUICK_RECORD))
                .thenReturn(true);

        assertDoesNotThrow(() -> guard.assertCanCreatePrivateGame(100L));
    }

    @Test
    @DisplayName("建私人赛守卫：无 quick_record 授权 → 403「无权创建私人比赛」")
    void createPrivateGame_noGrant_forbidden() {
        CurrentUserHolder.set(7L, 2L);
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(100L)));
        when(userFeatureGrantService.hasFeature(7L, 2L, UserFeatureGrantService.FEATURE_QUICK_RECORD))
                .thenReturn(false);

        BusinessException ex = assertThrows(BusinessException.class,
                () -> guard.assertCanCreatePrivateGame(100L));
        assertEquals(403, ex.getCode());
        assertEquals("无权创建私人比赛", ex.getMessage());
    }

    @Test
    @DisplayName("建私人赛守卫：主队非自有球队 → 403（客队/他队绑定账号不能代建）")
    void createPrivateGame_otherHomeTeam_forbidden() {
        CurrentUserHolder.set(7L, 2L);
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(300L)));
        when(userFeatureGrantService.hasFeature(7L, 2L, UserFeatureGrantService.FEATURE_QUICK_RECORD))
                .thenReturn(true);

        assertEquals(403, assertThrows(BusinessException.class,
                () -> guard.assertCanCreatePrivateGame(100L)).getCode());
    }

    @Test
    @DisplayName("删私人赛守卫：无 quick_record 授权/非归属队 → 403「无权删除该比赛」（与创建同口径）")
    void deletePrivateGame_forbidden_usesDeleteMessage() {
        CurrentUserHolder.set(7L, 2L);
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(100L)));
        when(userFeatureGrantService.hasFeature(7L, 2L, UserFeatureGrantService.FEATURE_QUICK_RECORD))
                .thenReturn(false);

        BusinessException ex = assertThrows(BusinessException.class,
                () -> guard.assertCanDeletePrivateGame(100L));

        assertEquals(403, ex.getCode());
        assertEquals("无权删除该比赛", ex.getMessage());
    }

    @Test
    @DisplayName("删私人赛守卫：受限＋quick_record 授权＋归属队 ∈ 自有球队 → 放行")
    void deletePrivateGame_restrictedOwnTeam_passes() {
        CurrentUserHolder.set(7L, 2L);
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(100L)));
        when(userFeatureGrantService.hasFeature(7L, 2L, UserFeatureGrantService.FEATURE_QUICK_RECORD))
                .thenReturn(true);

        assertDoesNotThrow(() -> guard.assertCanDeletePrivateGame(100L));
    }

    // ------------------------------------------------------------------ assertCanRecordGame：私人比赛归属收紧（任务 #70 数据边界二期）

    @Test
    @DisplayName("录制守卫（私人比赛）：quick_record ＋ 主队 ∈ 自有球队（无登记行兜底）→ 放行")
    void record_privateGame_ownHomeTeam_passes() {
        CurrentUserHolder.set(7L, 2L);
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(100L)));
        Game g = recordableGame(7L, 5L, 2L);
        g.setHomeTeamId(100L);
        g.setAwayTeamId(200L);
        when(gameRepository.findById(7L)).thenReturn(Optional.of(g));
        Event ev = event(5L, null);
        ev.setEventScope(Event.SCOPE_TEAM_PRIVATE);
        when(eventRepository.findById(5L)).thenReturn(Optional.of(ev));
        when(eventTeamRepository.findByEventIdAndTeamIdAndDeletedAtIsNull(5L, 100L))
                .thenReturn(Optional.empty());
        when(userFeatureGrantService.hasFeature(7L, 2L, UserFeatureGrantService.FEATURE_QUICK_RECORD))
                .thenReturn(true);

        assertDoesNotThrow(() -> guard.assertCanRecordGame(7L));
    }

    @Test
    @DisplayName("录制守卫（私人比赛）：quick_record 但主队非自有球队 → 403（他队绑定账号不可写主队私人比赛）")
    void record_privateGame_otherHomeTeam_forbidden() {
        CurrentUserHolder.set(7L, 2L);
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(300L)));
        Game g = recordableGame(7L, 5L, 2L);
        g.setHomeTeamId(100L);
        g.setAwayTeamId(400L);
        when(gameRepository.findById(7L)).thenReturn(Optional.of(g));
        Event ev = event(5L, null);
        ev.setEventScope(Event.SCOPE_TEAM_PRIVATE);
        when(eventRepository.findById(5L)).thenReturn(Optional.of(ev));
        when(userFeatureGrantService.hasFeature(7L, 2L, UserFeatureGrantService.FEATURE_QUICK_RECORD))
                .thenReturn(true);

        assertEquals(403, assertThrows(BusinessException.class,
                () -> guard.assertCanRecordGame(7L)).getCode());
        verifyNoInteractions(eventTeamRepository);
    }

    // ------------------------------------------------------------------ assertCanManageGame：私人比赛仅主队负责人（任务 #73 B2）

    @Test
    @DisplayName("管理守卫（私人比赛）：客队负责人 ∈ 自有球队＋登记行存在 → 403（方案 A 登记行不构成客队写权）")
    void manageGame_privateGame_awayTeamManager_rejected() {
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(200L)));
        Game g = recordableGame(7L, 5L, 2L);
        g.setHomeTeamId(100L);
        g.setAwayTeamId(200L);
        when(gameRepository.findById(7L)).thenReturn(Optional.of(g));
        Event ev = event(5L, null);
        ev.setEventScope(Event.SCOPE_TEAM_PRIVATE);
        when(eventRepository.findById(5L)).thenReturn(Optional.of(ev));

        assertEquals(403, assertThrows(BusinessException.class,
                () -> guard.assertCanManageGame(7L)).getCode());
        // B2：私人比赛 team 分支 sides 收窄为主队——客队（唯一自有队）不进迭代，登记查询不触
        verifyNoInteractions(eventTeamRepository);
    }

    @Test
    @DisplayName("管理守卫（私人比赛）：主队负责人（登记行存在）→ 放行（主队可写规格）")
    void manageGame_privateGame_homeTeamManager_allowed() {
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(100L)));
        Game g = recordableGame(7L, 5L, 2L);
        g.setHomeTeamId(100L);
        g.setAwayTeamId(200L);
        when(gameRepository.findById(7L)).thenReturn(Optional.of(g));
        Event ev = event(5L, null);
        ev.setEventScope(Event.SCOPE_TEAM_PRIVATE);
        when(eventRepository.findById(5L)).thenReturn(Optional.of(ev));
        when(eventTeamRepository.findByEventIdAndTeamIdAndDeletedAtIsNull(5L, 100L))
                .thenReturn(Optional.of(eventTeam(5L, 100L)));

        assertDoesNotThrow(() -> guard.assertCanManageGame(7L));
    }

    @Test
    @DisplayName("管理守卫（私人比赛·本队先攻）：归属队 ownerTeamId=客队 → 客队负责人（登记行存在）放行")
    void manageGame_privateGame_ownerIsAwayManager_allowed() {
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(200L)));
        Game g = recordableGame(7L, 5L, 2L);
        g.setHomeTeamId(100L);
        g.setAwayTeamId(200L);
        when(gameRepository.findById(7L)).thenReturn(Optional.of(g));
        Event ev = event(5L, null);
        ev.setEventScope(Event.SCOPE_TEAM_PRIVATE);
        ev.setOwnerTeamId(200L);
        when(eventRepository.findById(5L)).thenReturn(Optional.of(ev));
        when(eventTeamRepository.findByEventIdAndTeamIdAndDeletedAtIsNull(5L, 200L))
                .thenReturn(Optional.of(eventTeam(5L, 200L)));

        assertDoesNotThrow(() -> guard.assertCanManageGame(7L));
    }

    @Test
    @DisplayName("管理守卫（私人比赛·本队先攻）：主队负责人非归属队 → 403（sides 只认归属客队，登记查询不触）")
    void manageGame_privateGame_homeNonOwner_rejected() {
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(100L)));
        Game g = recordableGame(7L, 5L, 2L);
        g.setHomeTeamId(100L);
        g.setAwayTeamId(200L);
        when(gameRepository.findById(7L)).thenReturn(Optional.of(g));
        Event ev = event(5L, null);
        ev.setEventScope(Event.SCOPE_TEAM_PRIVATE);
        ev.setOwnerTeamId(200L);
        when(eventRepository.findById(5L)).thenReturn(Optional.of(ev));

        assertEquals(403, assertThrows(BusinessException.class,
                () -> guard.assertCanManageGame(7L)).getCode());
        verifyNoInteractions(eventTeamRepository);
    }

    @Test
    @DisplayName("录制守卫（私人比赛·本队先攻）：quick_record ＋ 归属客队 ∈ 自有球队 → 放行（无登记行兜底）")
    void record_privateGame_ownerIsAwayTeam_passes() {
        CurrentUserHolder.set(7L, 2L);
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(200L)));
        Game g = recordableGame(7L, 5L, 2L);
        g.setHomeTeamId(100L);
        g.setAwayTeamId(200L);
        when(gameRepository.findById(7L)).thenReturn(Optional.of(g));
        Event ev = event(5L, null);
        ev.setEventScope(Event.SCOPE_TEAM_PRIVATE);
        ev.setOwnerTeamId(200L);
        when(eventRepository.findById(5L)).thenReturn(Optional.of(ev));
        when(eventTeamRepository.findByEventIdAndTeamIdAndDeletedAtIsNull(5L, 200L))
                .thenReturn(Optional.empty());
        when(userFeatureGrantService.hasFeature(7L, 2L, UserFeatureGrantService.FEATURE_QUICK_RECORD))
                .thenReturn(true);

        assertDoesNotThrow(() -> guard.assertCanRecordGame(7L));
    }

    @Test
    @DisplayName("管理守卫（正式比赛对照）：客队负责人 → 放行（主/客任一队既有口径不变）")
    void manageGame_officialGame_awayTeamManager_allowed() {
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(200L)));
        Game g = recordableGame(7L, 5L, 2L);
        g.setHomeTeamId(100L);
        g.setAwayTeamId(200L);
        when(gameRepository.findById(7L)).thenReturn(Optional.of(g));
        when(eventRepository.findById(5L)).thenReturn(Optional.of(event(5L, 3L)));
        when(eventTeamRepository.findByEventIdAndTeamIdAndDeletedAtIsNull(5L, 200L))
                .thenReturn(Optional.of(eventTeam(5L, 200L)));

        assertDoesNotThrow(() -> guard.assertCanManageGame(7L));
    }

    // ------------------------------------------------------------------ assertCanCreateUnclaimedPlayer（Issue #318 起口径）

    @Test
    @DisplayName("代建守卫：不受限（租管/超管）放行（不查库）")
    void createPlayer_unrestricted_passes() {
        when(accountScopeService.resolveCurrent()).thenReturn(EffectiveScope.unrestricted());

        assertDoesNotThrow(() -> guard.assertCanCreateUnclaimedPlayer(100L));
        verifyNoInteractions(playerRepository, playerTeamService);
    }

    @Test
    @DisplayName("代建守卫：球队负责人本队放行（不查库——球队有无管理员均无影响）")
    void createPlayer_ownTeam_passes() {
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(100L)));

        assertDoesNotThrow(() -> guard.assertCanCreateUnclaimedPlayer(100L));
        verifyNoInteractions(playerRepository, playerTeamService);
    }

    @Test
    @DisplayName("代建守卫：非本队 → 403「无权代建该球员」（不查库）")
    void createPlayer_otherTeam_forbidden() {
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(100L)));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> guard.assertCanCreateUnclaimedPlayer(101L));
        assertEquals(403, ex.getCode());
        assertEquals("无权代建该球员", ex.getMessage());
        verifyNoInteractions(playerRepository, playerTeamService);
    }

    @Test
    @DisplayName("代建守卫：仅联盟身份（无本队）→ 403（联盟代建分支已随「去联盟归属」移除）")
    void createPlayer_leagueScopeOnly_forbidden() {
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(10L), Set.of()));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> guard.assertCanCreateUnclaimedPlayer(100L));
        assertEquals(403, ex.getCode());
        assertEquals("无权代建该球员", ex.getMessage());
    }

    @Test
    @DisplayName("代建守卫：受限且 teamId 为 null → 403（不查库）")
    void createPlayer_nullTeam_forbidden() {
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(10L), Set.of()));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> guard.assertCanCreateUnclaimedPlayer(null));
        assertEquals(403, ex.getCode());
        assertEquals("无权代建该球员", ex.getMessage());
        verifyNoInteractions(playerRepository, playerTeamService);
    }

    // ------------------------------------------------------------------ assertCanEditPlayerProfile

    @Test
    @DisplayName("编辑档案守卫：不受限放行（不查库）")
    void editPlayer_unrestricted_passes() {
        when(accountScopeService.resolveCurrent()).thenReturn(EffectiveScope.unrestricted());

        assertDoesNotThrow(() -> guard.assertCanEditPlayerProfile(5L, PlayerEditChannel.SELF));
        verifyNoInteractions(playerRepository, playerTeamService);
    }

    @Test
    @DisplayName("编辑档案守卫：球员不存在 → 404")
    void editPlayer_notFound_404() {
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(100L)));
        when(playerRepository.findById(5L)).thenReturn(Optional.empty());

        BusinessException ex = assertThrows(BusinessException.class,
                () -> guard.assertCanEditPlayerProfile(5L, PlayerEditChannel.SELF));
        assertEquals(404, ex.getCode());
        assertEquals("球员不存在", ex.getMessage());
    }

    @Test
    @DisplayName("编辑档案守卫：playerId 为 null → 404（不查库）")
    void editPlayer_nullId_404() {
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(100L)));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> guard.assertCanEditPlayerProfile(null, PlayerEditChannel.SELF));
        assertEquals(404, ex.getCode());
        assertEquals("球员不存在", ex.getMessage());
        verifyNoInteractions(playerRepository, playerTeamService);
    }

    @Test
    @DisplayName("编辑档案守卫：SELF 本人放行")
    void editPlayer_self_ownProfile_passes() {
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of()));
        when(playerRepository.findById(5L)).thenReturn(Optional.of(player(5L, 7L)));
        CurrentUserHolder.set(7L, 2L);

        assertDoesNotThrow(() -> guard.assertCanEditPlayerProfile(5L, PlayerEditChannel.SELF));
    }

    @Test
    @DisplayName("编辑档案守卫：SELF 编辑他人 → 403「只能编辑本人档案」")
    void editPlayer_self_otherProfile_forbidden() {
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of()));
        when(playerRepository.findById(5L)).thenReturn(Optional.of(player(5L, 7L)));
        CurrentUserHolder.set(8L, 2L);

        BusinessException ex = assertThrows(BusinessException.class,
                () -> guard.assertCanEditPlayerProfile(5L, PlayerEditChannel.SELF));
        assertEquals(403, ex.getCode());
        assertEquals("只能编辑本人档案", ex.getMessage());
    }

    @Test
    @DisplayName("编辑档案守卫：ROSTER 已认领 → 上级只读 403（不查经历球队）")
    void editPlayer_roster_claimedPlayer_forbidden() {
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(100L)));
        when(playerRepository.findById(5L)).thenReturn(Optional.of(player(5L, 7L)));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> guard.assertCanEditPlayerProfile(5L, PlayerEditChannel.ROSTER));
        assertEquals(403, ex.getCode());
        assertEquals("球队/联盟不可直接修改已认领球员信息", ex.getMessage());
        verifyNoInteractions(playerTeamService);
    }

    @Test
    @DisplayName("编辑档案守卫：ROSTER 认领本人仍 403（本人编辑走 SELF 通道）")
    void editPlayer_roster_ownClaimedProfile_forbidden() {
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of()));
        when(playerRepository.findById(5L)).thenReturn(Optional.of(player(5L, 7L)));
        CurrentUserHolder.set(7L, 2L);

        BusinessException ex = assertThrows(BusinessException.class,
                () -> guard.assertCanEditPlayerProfile(5L, PlayerEditChannel.ROSTER));
        assertEquals(403, ex.getCode());
        assertEquals("球队/联盟不可直接修改已认领球员信息", ex.getMessage());
        verifyNoInteractions(playerTeamService);
    }

    @Test
    @DisplayName("编辑档案守卫：ROSTER 未认领本队命中放行")
    void editPlayer_roster_teamHit_passes() {
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(100L)));
        when(playerRepository.findById(5L)).thenReturn(Optional.of(player(5L, null)));
        when(playerTeamService.currentTeamIds(5L)).thenReturn(Set.of(200L, 100L));

        assertDoesNotThrow(() -> guard.assertCanEditPlayerProfile(5L, PlayerEditChannel.ROSTER));
    }

    @Test
    @DisplayName("编辑档案守卫：ROSTER 未认领且仅联盟身份（无本队命中）→ 403")
    void editPlayer_roster_leagueScopeOnly_forbidden() {
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(10L), Set.of()));
        when(playerRepository.findById(5L)).thenReturn(Optional.of(player(5L, null)));
        when(playerTeamService.currentTeamIds(5L)).thenReturn(Set.of(100L));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> guard.assertCanEditPlayerProfile(5L, PlayerEditChannel.ROSTER));
        assertEquals(403, ex.getCode());
        assertEquals("无权修改该球员的赛务信息", ex.getMessage());
    }

    @Test
    @DisplayName("编辑档案守卫：ROSTER 未认领当前队未命中 → 403「无权修改该球员的赛务信息」")
    void editPlayer_roster_teamMiss_forbidden() {
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(100L)));
        when(playerRepository.findById(5L)).thenReturn(Optional.of(player(5L, null)));
        when(playerTeamService.currentTeamIds(5L)).thenReturn(Set.of(200L));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> guard.assertCanEditPlayerProfile(5L, PlayerEditChannel.ROSTER));
        assertEquals(403, ex.getCode());
        assertEquals("无权修改该球员的赛务信息", ex.getMessage());
    }

    @Test
    @DisplayName("编辑档案守卫：ROSTER 未认领当前队为空集 → 403（空集不静默放行）")
    void editPlayer_roster_emptyTeams_forbidden() {
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(100L)));
        when(playerRepository.findById(5L)).thenReturn(Optional.of(player(5L, null)));
        when(playerTeamService.currentTeamIds(5L)).thenReturn(Set.of());

        BusinessException ex = assertThrows(BusinessException.class,
                () -> guard.assertCanEditPlayerProfile(5L, PlayerEditChannel.ROSTER));
        assertEquals(403, ex.getCode());
        assertEquals("无权修改该球员的赛务信息", ex.getMessage());
    }

    // ------------------------------------------------------------------ assertCanReviewClaim

    @Test
    @DisplayName("认领审核守卫：不受限放行")
    void reviewClaim_unrestricted_passes() {
        when(accountScopeService.resolveCurrent()).thenReturn(EffectiveScope.unrestricted());

        assertDoesNotThrow(() -> guard.assertCanReviewClaim(null));
        verifyNoInteractions(playerRepository, playerTeamService);
    }

    @Test
    @DisplayName("认领审核守卫：claim 为空 / reviewerType 非 team_manager → 403")
    void reviewClaim_nullOrWrongReviewerType_forbidden() {
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(100L)));

        assertEquals(403, assertThrows(BusinessException.class,
                () -> guard.assertCanReviewClaim(null)).getCode());

        PlayerClaim platformAdmin = new PlayerClaim();
        platformAdmin.setReviewerType("platform_admin");
        BusinessException ex = assertThrows(BusinessException.class,
                () -> guard.assertCanReviewClaim(platformAdmin));
        assertEquals(403, ex.getCode());
        assertEquals("无权审核该认领", ex.getMessage());
    }

    @Test
    @DisplayName("认领审核守卫：team_manager 且球员当前队命中放行")
    void reviewClaim_teamManager_teamHit_passes() {
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(100L)));
        when(playerRepository.findById(50L)).thenReturn(Optional.of(player(50L, null)));
        when(playerTeamService.currentTeamIds(50L)).thenReturn(Set.of(100L));

        assertDoesNotThrow(() -> guard.assertCanReviewClaim(claim(50L)));
    }

    @Test
    @DisplayName("认领审核守卫：team_manager 但球员当前队未命中 → 403")
    void reviewClaim_teamManager_teamMiss_forbidden() {
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(100L)));
        when(playerRepository.findById(50L)).thenReturn(Optional.of(player(50L, null)));
        when(playerTeamService.currentTeamIds(50L)).thenReturn(Set.of(200L));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> guard.assertCanReviewClaim(claim(50L)));
        assertEquals(403, ex.getCode());
        assertEquals("无权审核该认领", ex.getMessage());
    }

    @Test
    @DisplayName("认领审核守卫：currentTeamIds 为空集 → 403（空集不静默放行）")
    void reviewClaim_emptyTeams_forbidden() {
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(100L)));
        when(playerRepository.findById(50L)).thenReturn(Optional.of(player(50L, null)));
        when(playerTeamService.currentTeamIds(50L)).thenReturn(Set.of());

        BusinessException ex = assertThrows(BusinessException.class,
                () -> guard.assertCanReviewClaim(claim(50L)));
        assertEquals(403, ex.getCode());
        assertEquals("无权审核该认领", ex.getMessage());
    }

    @Test
    @DisplayName("认领审核守卫：球员不存在 → 404")
    void reviewClaim_playerNotFound_404() {
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(100L)));
        when(playerRepository.findById(50L)).thenReturn(Optional.empty());

        BusinessException ex = assertThrows(BusinessException.class,
                () -> guard.assertCanReviewClaim(claim(50L)));
        assertEquals(404, ex.getCode());
        assertEquals("球员不存在", ex.getMessage());
    }

    @Test
    @DisplayName("认领审核守卫：playerId 为 null → 404（不查库）")
    void reviewClaim_nullPlayerId_404() {
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(100L)));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> guard.assertCanReviewClaim(claim(null)));
        assertEquals(404, ex.getCode());
        assertEquals("球员不存在", ex.getMessage());
        verifyNoInteractions(playerRepository, playerTeamService);
    }

    // ------------------------------------------------------------------ assertCanReleasePlayerClaim

    @Test
    @DisplayName("解除认领守卫：球员本人（player.userId==当前用户）放行，不触碰租户解析")
    void releaseClaim_self_passes() {
        CurrentUserHolder.set(5L, 2L);
        Player p = releasePlayer(5L, 2L);

        assertDoesNotThrow(() -> guard.assertCanReleasePlayerClaim(p));
        verifyNoInteractions(accountScopeService);
    }

    @Test
    @DisplayName("解除认领守卫：系统超管放行（独立判定，不受租户限制）")
    void releaseClaim_superAdmin_passes() {
        CurrentUserHolder.set(9L, 2L);
        when(apiPermissionService.isSuperAdmin(9L)).thenReturn(true);
        Player p = releasePlayer(5L, 99L);

        assertDoesNotThrow(() -> guard.assertCanReleasePlayerClaim(p));
        verifyNoInteractions(accountScopeService);
    }

    @Test
    @DisplayName("解除认领守卫：租户管理员（不受限且同租户）放行")
    void releaseClaim_tenantAdminSameTenant_passes() {
        CurrentUserHolder.set(9L, 2L);
        when(apiPermissionService.isSuperAdmin(9L)).thenReturn(false);
        when(accountScopeService.resolveCurrent()).thenReturn(EffectiveScope.unrestricted());
        Player p = releasePlayer(5L, 2L);

        assertDoesNotThrow(() -> guard.assertCanReleasePlayerClaim(p));
    }

    @Test
    @DisplayName("解除认领守卫：租户管理员跨租户（player.tenantId 不同）→ 403（防 IDOR）")
    void releaseClaim_tenantAdminCrossTenant_403() {
        CurrentUserHolder.set(9L, 2L);
        when(apiPermissionService.isSuperAdmin(9L)).thenReturn(false);
        when(accountScopeService.resolveCurrent()).thenReturn(EffectiveScope.unrestricted());
        Player p = releasePlayer(5L, 3L);

        BusinessException ex = assertThrows(BusinessException.class,
                () -> guard.assertCanReleasePlayerClaim(p));
        assertEquals(403, ex.getCode());
        assertEquals("无权解除该认领", ex.getMessage());
    }

    @Test
    @DisplayName("解除认领守卫：受限身份（球队负责人等）→ 403；文案「无权解除该认领」")
    void releaseClaim_restricted_forbidden() {
        CurrentUserHolder.set(9L, 2L);
        when(apiPermissionService.isSuperAdmin(9L)).thenReturn(false);
        when(accountScopeService.resolveCurrent())
                .thenReturn(EffectiveScope.restricted(false, Set.of(), Set.of(100L)));
        Player p = releasePlayer(5L, 2L);

        BusinessException ex = assertThrows(BusinessException.class,
                () -> guard.assertCanReleasePlayerClaim(p));
        assertEquals(403, ex.getCode());
        assertEquals("无权解除该认领", ex.getMessage());
    }

    @Test
    @DisplayName("解除认领守卫：player 为 null → 404（不查库）")
    void releaseClaim_nullPlayer_404() {
        BusinessException ex = assertThrows(BusinessException.class,
                () -> guard.assertCanReleasePlayerClaim(null));
        assertEquals(404, ex.getCode());
        assertEquals("球员不存在", ex.getMessage());
        verifyNoInteractions(accountScopeService, playerRepository);
    }

    private static Player releasePlayer(Long boundUserId, Long tenantId) {
        Player p = new Player();
        p.setId(50L);
        p.setUserId(boundUserId);
        p.setTenantId(tenantId);
        return p;
    }

    // ------------------------------------------------------------------ 空域 / 只读放行（§12.2 矩阵：写侧）

    @Test
    @DisplayName("空域账号：联盟/球队/赛事/比赛/代建写一律 403")
    void emptyScope_allWritePath_forbidden() {
        // 门户角色无归属 → 空域（manage 集合为空，绝不放行任何写）
        when(accountScopeService.resolveCurrent()).thenReturn(EffectiveScope.empty());
        // 赛事/比赛链路：资源不存在亦统一 403（隐藏存在性）
        when(eventRepository.findById(5L)).thenReturn(Optional.empty());
        when(gameRepository.findById(7L)).thenReturn(Optional.empty());

        assertEquals(403, assertThrows(BusinessException.class,
                () -> guard.assertCanManageLeague(10L)).getCode());
        assertEquals(403, assertThrows(BusinessException.class,
                () -> guard.assertCanManageTeam(100L)).getCode());
        assertEquals(403, assertThrows(BusinessException.class,
                () -> guard.assertCanManageEvent(5L)).getCode());
        assertEquals(403, assertThrows(BusinessException.class,
                () -> guard.assertCanManageGame(7L)).getCode());
        assertEquals(403, assertThrows(BusinessException.class,
                () -> guard.assertCanCreateUnclaimedPlayer(100L)).getCode());
        // 空域下不触碰球员档案相关依赖
        verifyNoInteractions(playerRepository, playerTeamService);
    }

    @Test
    @DisplayName("空域账号：ROSTER 通道编辑未认领球员赛务信息 → 403（球队未命中）")
    void emptyScope_rosterEdit_forbidden() {
        when(accountScopeService.resolveCurrent()).thenReturn(EffectiveScope.empty());
        when(playerRepository.findById(5L)).thenReturn(Optional.of(player(5L, null)));
        when(playerTeamService.currentTeamIds(5L)).thenReturn(Set.of(200L));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> guard.assertCanEditPlayerProfile(5L, PlayerEditChannel.ROSTER));
        assertEquals(403, ex.getCode());
        assertEquals("无权修改该球员的赛务信息", ex.getMessage());
    }

    @Test
    @DisplayName("guest-like 只读放行：仅读语义，绝不授予任何写（空集仍 403）")
    void guestLikeRead_onlyReads_neverWrites() {
        // guest 读标志仅授予读语义：读放行，但不参与写判定
        EffectiveScope scope = EffectiveScope.restricted(true, Set.of(), Set.of());
        when(accountScopeService.resolveCurrent()).thenReturn(scope);

        // 读侧：guest 只读放行（管理集合为空亦可读）
        assertTrue(scope.canReadLeague(10L));
        assertTrue(scope.canReadTeam(100L));

        // 写侧：guest 读标志不参与写判定：管理集合为空 → 写一律 403
        assertEquals(403, assertThrows(BusinessException.class,
                () -> guard.assertCanManageLeague(10L)).getCode());
        assertEquals(403, assertThrows(BusinessException.class,
                () -> guard.assertCanManageTeam(100L)).getCode());
        assertEquals(403, assertThrows(BusinessException.class,
                () -> guard.assertCanCreateUnclaimedPlayer(100L)).getCode());
    }

    // ------------------------------------------------------------------ 辅助

    private static Event event(Long id, Long leagueId) {
        Event ev = new Event();
        ev.setId(id);
        ev.setLeagueId(leagueId);
        return ev;
    }

    private static Game game(Long id, Long eventId) {
        Game g = new Game();
        g.setId(id);
        g.setEventId(eventId);
        return g;
    }

    private static Game game(Long id, Long eventId, Long homeTeamId, Long awayTeamId) {
        Game g = game(id, eventId);
        g.setHomeTeamId(homeTeamId);
        g.setAwayTeamId(awayTeamId);
        return g;
    }

    private static Game recordableGame(Long id, Long eventId, Long tenantId) {
        Game g = game(id, eventId);
        g.setTenantId(tenantId);
        return g;
    }

    private static EventTeam eventTeam(Long eventId, Long teamId) {
        EventTeam et = new EventTeam();
        et.setEventId(eventId);
        et.setTeamId(teamId);
        return et;
    }

    private static Player player(Long id, Long userId) {
        Player p = new Player();
        p.setId(id);
        p.setUserId(userId);
        return p;
    }

    private static PlayerClaim claim(Long playerId) {
        PlayerClaim c = new PlayerClaim();
        c.setPlayerId(playerId);
        c.setReviewerType(PlayerClaim.REVIEWER_TEAM_MANAGER);
        return c;
    }
}
