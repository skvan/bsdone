package com.bsball.service;

import com.bsball.repository.PortalTrackEventRepository;
import java.time.LocalDate;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@DisplayName("PortalTrackRetentionJob：过期埋点清理")
class PortalTrackRetentionJobTest {

    @Mock
    PortalTrackEventRepository repository;

    PortalTrackRetentionJob job;

    @BeforeEach
    void setUp() {
        job = new PortalTrackRetentionJob(repository);
    }

    @Test
    @DisplayName("retentionDays=0（默认）不清理")
    void disabled_noDelete() {
        ReflectionTestUtils.setField(job, "retentionDays", 0);
        assertEquals(0, job.purgeExpired(LocalDate.of(2026, 12, 28)));
        verifyNoInteractions(repository);
    }

    @Test
    @DisplayName("开启后按 today - retentionDays 截止日删除")
    void enabled_deletesBeforeCutoff() {
        ReflectionTestUtils.setField(job, "retentionDays", 90);
        when(repository.deleteByEventDateBefore(LocalDate.of(2026, 9, 29))).thenReturn(5);
        assertEquals(5, job.purgeExpired(LocalDate.of(2026, 12, 28)));
        verify(repository).deleteByEventDateBefore(LocalDate.of(2026, 9, 29));
    }
}
