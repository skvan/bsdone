package com.bsball.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.bsball.mapper.ClubhouseAbilityMapper;
import com.bsball.model.dto.ClubhouseAbilityStatRow;
import com.bsball.model.entity.ClubhouseAbilitySnapshot;
import com.bsball.repository.ClubhouseAbilitySnapshotRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class ClubhouseAbilitySnapshotServiceTest {
    @Mock
    private ClubhouseAbilityMapper mapper;
    @Mock
    private ClubhouseAbilitySnapshotRepository repository;

    private ClubhouseAbilitySnapshotService service;

    @BeforeEach
    void setUp() {
        service = new ClubhouseAbilitySnapshotService(mapper, repository, new ObjectMapper());
    }

    @Test
    @DisplayName("快照缓存：首次按联盟桶生成并持久化，同季度再次读取不再查库")
    void createsAndCachesSnapshot() {
        LocalDate date = LocalDate.of(2026, 12, 21);
        when(repository.findFirstByTenantIdAndGameModeAndLeagueIdAndQuarterAndDeletedAtIsNull(
                1L, "BASEBALL", 2L, "2026-Q4")).thenReturn(Optional.empty());
        when(mapper.selectStatRows(1L, "BASEBALL", null, null, null, 2L))
                .thenReturn(List.of(row(1L, 2L)));

        var snapshot = service.getOrCreateSnapshot(1L, "BASEBALL", 2L, date);
        assertTrue(snapshot != null && snapshot.containsKey("thresholds"));
        verify(repository).save(any(ClubhouseAbilitySnapshot.class));

        var again = service.getOrCreateSnapshot(1L, "BASEBALL", 2L, date);
        assertEquals(snapshot, again);
        verify(mapper).selectStatRows(1L, "BASEBALL", null, null, null, 2L);
    }

    @Test
    @DisplayName("季度任务按联盟桶生成快照，已有缓存/持久化快照的桶不重复计数")
    void ensureQuarterSnapshotsCountsNewBuckets() {
        LocalDate date = LocalDate.of(2026, 12, 21);
        when(mapper.selectLeagueKeys(1L, "BASEBALL")).thenReturn(List.of(2L, 3L));
        when(mapper.selectStatRows(1L, "BASEBALL", null, null, null, 2L))
                .thenReturn(List.of(row(1L, 2L)));
        when(mapper.selectStatRows(1L, "BASEBALL", null, null, null, 3L))
                .thenReturn(List.of(row(2L, 3L)));
        when(repository.findFirstByTenantIdAndGameModeAndLeagueIdAndQuarterAndDeletedAtIsNull(
                anyLong(), anyString(), anyLong(), anyString())).thenReturn(Optional.empty());

        int generated = service.ensureQuarterSnapshots(1L, "BASEBALL", date);
        assertEquals(2, generated);
        assertEquals(0, service.ensureQuarterSnapshots(1L, "BASEBALL", date));
    }

    @Test
    @DisplayName("联盟桶无比赛行时返回 null，不写快照")
    void missingBucketReturnsNull() {
        LocalDate date = LocalDate.of(2026, 12, 21);
        when(repository.findFirstByTenantIdAndGameModeAndLeagueIdAndQuarterAndDeletedAtIsNull(
                1L, "BASEBALL", 9L, "2026-Q4")).thenReturn(Optional.empty());
        when(mapper.selectStatRows(1L, "BASEBALL", null, null, null, 9L)).thenReturn(List.of());

        assertNull(service.getOrCreateSnapshot(1L, "BASEBALL", 9L, date));
        verify(repository, never()).save(any());
    }

    @Test
    @DisplayName("季度标识和运动类型规范化")
    void quarterAndModeHelpers() {
        assertEquals("2026-Q4", ClubhouseAbilitySnapshotService.quarterOf(LocalDate.of(2026, 12, 21)));
        assertEquals("2026-Q1", ClubhouseAbilitySnapshotService.quarterOf(LocalDate.of(2026, 1, 1)));
        assertEquals("SOFTBALL", ClubhouseAbilitySnapshotService.normalizeMode("softball"));
        assertEquals("BASEBALL", ClubhouseAbilitySnapshotService.normalizeMode(null));
    }

    @Test
    @DisplayName("已有持久化快照时直接回读 JSON，不查询比赛行")
    void loadsPersistedSnapshot() throws Exception {
        LocalDate date = LocalDate.of(2026, 12, 21);
        ClubhouseAbilitySnapshot entity = new ClubhouseAbilitySnapshot();
        entity.setPayload(new ObjectMapper().writeValueAsString(java.util.Map.of(
                "d", 0.9, "thresholds", java.util.Map.of("overall", java.util.List.of(1, 2, 3, 4, 5, 6, 7)))));
        when(repository.findFirstByTenantIdAndGameModeAndLeagueIdAndQuarterAndDeletedAtIsNull(
                1L, "BASEBALL", 2L, "2026-Q4")).thenReturn(Optional.of(entity));

        var snapshot = service.getOrCreateSnapshot(1L, "BASEBALL", 2L, date);

        assertEquals(0.9, snapshot.get("d"));
        verify(mapper, never()).selectStatRows(any(), any(), any(), any(), any(), any());
    }

    @Test
    @DisplayName("同桶新季度快照生成后淘汰旧季度缓存")
    void evictsOldQuarterCacheForSameBucket() {
        when(repository.findFirstByTenantIdAndGameModeAndLeagueIdAndQuarterAndDeletedAtIsNull(
                anyLong(), anyString(), anyLong(), anyString())).thenReturn(Optional.empty());
        when(mapper.selectStatRows(1L, "BASEBALL", null, null, null, 2L))
                .thenReturn(List.of(row(1L, 2L)));

        service.getOrCreateSnapshot(1L, "BASEBALL", 2L, LocalDate.of(2026, 12, 21));
        service.getOrCreateSnapshot(1L, "BASEBALL", 2L, LocalDate.of(2027, 1, 5));
        service.getOrCreateSnapshot(1L, "BASEBALL", 2L, LocalDate.of(2026, 12, 21));

        verify(mapper, times(3)).selectStatRows(1L, "BASEBALL", null, null, null, 2L);
    }

    private static ClubhouseAbilityStatRow row(Long playerId, Long leagueId) {
        ClubhouseAbilityStatRow r = new ClubhouseAbilityStatRow();
        r.setPlayerId(playerId);
        r.setGameId(playerId);
        r.setTeamId(1L);
        r.setEventId(1L);
        r.setLeagueId(leagueId);
        r.setGameday("2026-04-01");
        r.setIsPitcher(0);
        r.setPa(3.0);
        r.setAb(2.0);
        r.setH(1.0);
        return r;
    }
}
