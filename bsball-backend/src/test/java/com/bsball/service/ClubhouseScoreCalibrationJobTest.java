package com.bsball.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.bsball.core.CurrentUserHolder;
import com.bsball.model.entity.SysTenant;
import com.bsball.repository.SysTenantRepository;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.AfterEach;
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
    private ClubhouseEvaluationService evaluationService;
    @Mock
    private ClubhouseScoreCalibrationService calibrationService;

    @InjectMocks
    private ClubhouseScoreCalibrationJob job;

    @AfterEach
    void tearDown() {
        CurrentUserHolder.clear();
    }

    @Test
    @DisplayName("季度校准：对启用租户的棒球/垒球各校准一次，并在租户上下文中计算分布")
    void calibratesActiveTenantForBothModes() {
        SysTenant tenant = tenant(1L, 1);
        when(sysTenantRepository.findAll()).thenReturn(List.of(tenant));
        when(calibrationService.isCalibratedForQuarter(1L, "BASEBALL", "2026-Q4")).thenReturn(false);
        when(calibrationService.isCalibratedForQuarter(1L, "SOFTBALL", "2026-Q4")).thenReturn(false);
        AtomicReference<Long> seenTenant = new AtomicReference<>();
        when(evaluationService.calibrationDistributions(anyString())).thenAnswer(invocation -> {
            seenTenant.set(CurrentUserHolder.getTenantId());
            return distributions();
        });
        double[] thresholds = {35, 45, 52, 58, 64, 70, 78};
        when(calibrationService.calibrate(any())).thenReturn(thresholds);

        int count = job.calibrateIfDue(LocalDate.of(2026, 12, 17));

        assertEquals(2, count);
        assertEquals(1L, seenTenant.get());
        assertNull(CurrentUserHolder.getTenantId());
        verify(calibrationService, times(2)).saveCalibration(eq(1L), anyString(), any(), any(),
                eq("2026-Q4"), eq("2026-12-17"));
    }

    @Test
    @DisplayName("已当季校准的租户直接跳过，不重算")
    void skipsTenantAlreadyCalibratedForQuarter() {
        when(sysTenantRepository.findAll()).thenReturn(List.of(tenant(1L, 1)));
        when(calibrationService.isCalibratedForQuarter(1L, "BASEBALL", "2026-Q4")).thenReturn(true);
        when(calibrationService.isCalibratedForQuarter(1L, "SOFTBALL", "2026-Q4")).thenReturn(true);

        int count = job.calibrateIfDue(LocalDate.of(2026, 12, 17));

        assertEquals(0, count);
        verify(evaluationService, never()).calibrationDistributions(anyString());
        verify(calibrationService, never()).saveCalibration(anyLong(), anyString(), any(), any(),
                anyString(), anyString());
    }

    @Test
    @DisplayName("样本不足导致分项阈值缺失时不写入配置，保留默认/旧阈值")
    void keepsOldThresholdsWhenSampleInsufficient() {
        when(sysTenantRepository.findAll()).thenReturn(List.of(tenant(1L, 1)));
        when(calibrationService.isCalibratedForQuarter(eq(1L), anyString(), eq("2026-Q4"))).thenReturn(false);
        when(evaluationService.calibrationDistributions(anyString())).thenReturn(distributions());
        double[] ok = {35, 45, 52, 58, 64, 70, 78};
        when(calibrationService.calibrate(any()))
                .thenReturn(ok, null, ok, ok, ok, ok, null, ok);

        int count = job.calibrateIfDue(LocalDate.of(2026, 12, 17));

        assertEquals(0, count);
        verify(calibrationService, never()).saveCalibration(anyLong(), anyString(), any(), any(),
                anyString(), anyString());
        assertNull(CurrentUserHolder.getTenantId());
    }

    private static SysTenant tenant(long id, int status) {
        SysTenant tenant = new SysTenant();
        tenant.setId(id);
        tenant.setStatus(status);
        return tenant;
    }

    private static Map<String, List<Double>> distributions() {
        Map<String, List<Double>> out = new LinkedHashMap<>();
        for (String domain : ClubhouseScoreCalibrationService.DOMAINS) {
            List<Double> values = new ArrayList<>();
            for (int i = 1; i <= 20; i++) {
                values.add((double) i * 3);
            }
            out.put(domain, values);
        }
        return out;
    }
}
