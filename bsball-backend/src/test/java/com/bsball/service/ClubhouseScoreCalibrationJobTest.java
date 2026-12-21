package com.bsball.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.bsball.model.entity.SysTenant;
import com.bsball.repository.SysTenantRepository;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class ClubhouseScoreCalibrationJobTest {
    @Mock
    private SysTenantRepository sysTenantRepository;
    @Mock
    private ClubhouseAbilitySnapshotService snapshotService;

    @InjectMocks
    private ClubhouseScoreCalibrationJob job;

    @Test
    @DisplayName("季度快照任务：对启用租户的棒球/垒球分别生成联盟桶快照并累计数量")
    void generatesSnapshotsForActiveTenantsAndBothModes() {
        when(sysTenantRepository.findAll()).thenReturn(List.of(tenant(1L, 1), tenant(2L, 0)));
        LocalDate date = LocalDate.of(2026, 12, 21);
        when(snapshotService.ensureQuarterSnapshots(1L, "BASEBALL", date)).thenReturn(2);
        when(snapshotService.ensureQuarterSnapshots(1L, "SOFTBALL", date)).thenReturn(1);

        int count = job.calibrateIfDue(date);

        assertEquals(3, count);
        verify(snapshotService).ensureQuarterSnapshots(1L, "BASEBALL", date);
        verify(snapshotService).ensureQuarterSnapshots(1L, "SOFTBALL", date);
    }

    @Test
    @DisplayName("单个租户/运动类型失败不影响其他桶继续生成")
    void continuesWhenOneBucketFails() {
        when(sysTenantRepository.findAll()).thenReturn(List.of(tenant(1L, 1)));
        LocalDate date = LocalDate.of(2026, 12, 21);
        when(snapshotService.ensureQuarterSnapshots(eq(1L), eq("BASEBALL"), eq(date)))
                .thenThrow(new RuntimeException("boom"));
        when(snapshotService.ensureQuarterSnapshots(1L, "SOFTBALL", date)).thenReturn(1);

        int count = job.calibrateIfDue(date);

        assertEquals(1, count);
        verify(snapshotService).ensureQuarterSnapshots(any(Long.class), eq("SOFTBALL"), any(LocalDate.class));
    }

    @Test
    @DisplayName("日期为空时默认取当天，不抛出异常")
    void nullDateUsesToday() {
        when(sysTenantRepository.findAll()).thenReturn(List.of());
        assertEquals(0, job.calibrateIfDue(null));
    }

    private static SysTenant tenant(Long id, int status) {
        SysTenant t = new SysTenant();
        t.setId(id);
        t.setStatus(status);
        return t;
    }
}
