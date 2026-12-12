/*
 * Issue #751 P3：门户申请建联盟走审批链路时省/市 adcode 透传测试。
 *
 * 覆盖：
 *  - submitOrCreate 需审核：payload 两 adcode 原样随申请单落库（未填保持 null）；空串归一已上提到
 *    唯一收口点 LeagueService.createInternalForTenant，本类不再断言待审分支归一（见该类专项单测）；
 *  - approve：申请单两 adcode 回填 createInternalForTenant 的 League payload（null 安全）；
 *  - 免审核直建：payload 原样传给 LeagueService.createInternal（两 adcode 未被剥离）、不落申请单；
 *  - Bean Validation：League / LeagueCreateRequest 两 adcode 非法码（abc、5 位数字、超 12 位）
 *    被 @Valid 拒绝，合法 6 位码与 null 通过（校验同规：@Size/@Pattern 逐字一致；三实体均带
 *    @Column(length=12)，列映射一致）。
 *
 * 风格：Mockito mock 全部依赖，手工 new LeagueProvisionService，不启动 Spring、不连库
 *       （对齐 LeagueServiceRegionFilterTest / LeagueServiceSyncTeamRegionsTest）。
 */
package com.bsball.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.bsball.core.CurrentUserHolder;
import com.bsball.model.entity.League;
import com.bsball.model.entity.LeagueCreateRequest;
import com.bsball.repository.LeagueCreateRequestRepository;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
@DisplayName("LeagueProvisionService：审批链路透传省/市 adcode（Issue #751 P3）")
class LeagueProvisionServiceRegionAdcodeTest {

    private static final String PROVINCE = "440000";
    private static final String CITY = "440300";

    @Mock
    private SysConfigService sysConfigService;

    @Mock
    private LeagueService leagueService;

    @Mock
    private LeagueCreateRequestRepository leagueCreateRequestRepository;

    @Mock
    private LeagueOwnerAssignService leagueOwnerAssignService;

    @Mock
    private AccountScopeService accountScopeService;

    @Mock
    private TenantQueryPolicyService tenantQueryPolicyService;

    @Mock
    private ApiPermissionService apiPermissionService;

    private LeagueProvisionService service;

    private static ValidatorFactory validatorFactory;
    private static Validator validator;

    @BeforeAll
    static void initValidator() {
        validatorFactory = Validation.buildDefaultValidatorFactory();
        validator = validatorFactory.getValidator();
    }

    @AfterAll
    static void closeValidator() {
        if (validatorFactory != null) {
            validatorFactory.close();
        }
    }

    @BeforeEach
    void setUp() {
        CurrentUserHolder.clear();
        service = new LeagueProvisionService(sysConfigService, leagueService, leagueCreateRequestRepository,
                leagueOwnerAssignService, accountScopeService, tenantQueryPolicyService, apiPermissionService);
    }

    @AfterEach
    void tearDown() {
        CurrentUserHolder.clear();
    }

    // ------------------------------------------------------------- submitOrCreate（需审核）

    @Test
    @DisplayName("submitOrCreate 需审核：payload 两 adcode 随申请单落库")
    void submitOrCreate_needApproval_carriesAdcodes() {
        stubNeedApproval(true);
        when(leagueCreateRequestRepository.save(any(LeagueCreateRequest.class))).thenAnswer(inv -> {
            LeagueCreateRequest r = inv.getArgument(0);
            r.setId(500L);
            return r;
        });

        League payload = new League();
        payload.setName("新联盟");
        payload.setProvinceAdcode(PROVINCE);
        payload.setCityAdcode(CITY);

        Map<String, Object> out = service.submitOrCreate(7L, payload);

        assertEquals(Boolean.TRUE, out.get("pending"));
        ArgumentCaptor<LeagueCreateRequest> captor = ArgumentCaptor.forClass(LeagueCreateRequest.class);
        verify(leagueCreateRequestRepository).save(captor.capture());
        assertEquals(PROVINCE, captor.getValue().getProvinceAdcode());
        assertEquals(CITY, captor.getValue().getCityAdcode());
        verify(leagueService, never()).createInternal(any());
    }

    @Test
    @DisplayName("submitOrCreate 需审核：adcode 原样落申请单（空串归一已上提到 createInternalForTenant）")
    void submitOrCreate_needApproval_adcodesPassThroughToRequest() {
        stubNeedApproval(true);
        when(leagueCreateRequestRepository.save(any(LeagueCreateRequest.class))).thenAnswer(inv -> {
            LeagueCreateRequest r = inv.getArgument(0);
            r.setId(501L);
            return r;
        });

        League payload = new League();
        payload.setName("新联盟");
        payload.setProvinceAdcode("");
        payload.setCityAdcode("   ");

        service.submitOrCreate(7L, payload);

        // 评审 Minor 2：待审分支不再各自归一，原值透传落申请单；blank→null 归一由 approve
        // 回填时经唯一收口点 LeagueService.createInternalForTenant 统一完成（见 LeagueService 专项单测）。
        ArgumentCaptor<LeagueCreateRequest> captor = ArgumentCaptor.forClass(LeagueCreateRequest.class);
        verify(leagueCreateRequestRepository).save(captor.capture());
        assertEquals("", captor.getValue().getProvinceAdcode());
        assertEquals("   ", captor.getValue().getCityAdcode());
    }

    @Test
    @DisplayName("submitOrCreate 需审核：未填地区 → 申请单两 adcode 为 null")
    void submitOrCreate_needApproval_noRegion_staysNull() {
        stubNeedApproval(true);
        when(leagueCreateRequestRepository.save(any(LeagueCreateRequest.class))).thenAnswer(inv -> {
            LeagueCreateRequest r = inv.getArgument(0);
            r.setId(502L);
            return r;
        });

        League payload = new League();
        payload.setName("新联盟");

        service.submitOrCreate(7L, payload);

        ArgumentCaptor<LeagueCreateRequest> captor = ArgumentCaptor.forClass(LeagueCreateRequest.class);
        verify(leagueCreateRequestRepository).save(captor.capture());
        assertNull(captor.getValue().getProvinceAdcode());
        assertNull(captor.getValue().getCityAdcode());
    }

    // ------------------------------------------------------------- submitOrCreate（免审核直建）

    @Test
    @DisplayName("submitOrCreate 免审核：payload 原样传给 createInternal（两 adcode 未被剥离）、不落申请单")
    void submitOrCreate_noApproval_adcodesPassThrough() {
        stubNeedApproval(false);
        League payload = new League();
        payload.setName("直建联盟");
        payload.setProvinceAdcode(PROVINCE);
        payload.setCityAdcode(CITY);
        League created = new League();
        created.setId(88L);
        when(leagueService.createInternal(payload)).thenReturn(created);

        Map<String, Object> out = service.submitOrCreate(7L, payload);

        assertEquals(Boolean.FALSE, out.get("pending"));
        ArgumentCaptor<League> leagueCaptor = ArgumentCaptor.forClass(League.class);
        verify(leagueService).createInternal(leagueCaptor.capture());
        assertEquals(PROVINCE, leagueCaptor.getValue().getProvinceAdcode());
        assertEquals(CITY, leagueCaptor.getValue().getCityAdcode());
        verify(leagueCreateRequestRepository, never()).save(any());
    }

    // ------------------------------------------------------------- approve

    @Test
    @DisplayName("approve：申请单两 adcode 回填建联盟 payload（与申请一致）")
    void approve_carriesAdcodesToLeague() {
        LeagueCreateRequest req = pendingRequest(500L);
        req.setProvinceAdcode(PROVINCE);
        req.setCityAdcode(CITY);

        League payload = this.approveAndCapture(req);

        assertEquals(PROVINCE, payload.getProvinceAdcode());
        assertEquals(CITY, payload.getCityAdcode());
    }

    @Test
    @DisplayName("approve：申请单仅填省份 → 建联盟 payload 省份有值、城市为 null")
    void approve_onlyProvince_carriesProvince() {
        LeagueCreateRequest req = pendingRequest(500L);
        req.setProvinceAdcode(PROVINCE);

        League payload = this.approveAndCapture(req);

        assertEquals(PROVINCE, payload.getProvinceAdcode());
        assertNull(payload.getCityAdcode());
    }

    @Test
    @DisplayName("approve：申请单仅填城市 → 建联盟 payload 城市有值、省份为 null")
    void approve_onlyCity_carriesCity() {
        LeagueCreateRequest req = pendingRequest(500L);
        req.setCityAdcode(CITY);

        League payload = this.approveAndCapture(req);

        assertNull(payload.getProvinceAdcode());
        assertEquals(CITY, payload.getCityAdcode());
    }

    @Test
    @DisplayName("approve：申请未填地区 → 建联盟 payload 两 adcode 仍为 null（null 安全）")
    void approve_noRegion_staysNull() {
        League payload = this.approveAndCapture(pendingRequest(500L));

        assertNull(payload.getProvinceAdcode());
        assertNull(payload.getCityAdcode());
    }

    /** approve 公共夹具：stub 超管/申请单/建联盟，返回传给 createInternalForTenant 的 League payload。 */
    private League approveAndCapture(LeagueCreateRequest req) {
        CurrentUserHolder.set(1L, 10L);
        when(apiPermissionService.isSuperAdmin(1L)).thenReturn(true);
        when(leagueCreateRequestRepository.findById(req.getId())).thenReturn(Optional.of(req));
        League created = new League();
        created.setId(88L);
        when(leagueService.createInternalForTenant(any(League.class), eq(10L))).thenReturn(created);
        when(leagueCreateRequestRepository.save(any(LeagueCreateRequest.class))).thenAnswer(inv -> inv.getArgument(0));

        service.approve(1L, req.getId());

        ArgumentCaptor<League> captor = ArgumentCaptor.forClass(League.class);
        verify(leagueService).createInternalForTenant(captor.capture(), eq(10L));
        return captor.getValue();
    }

    // ------------------------------------------------------------- Bean Validation（@Valid 同规）

    @Test
    @DisplayName("League：adcode 非法码（abc / 5 位 / 超 12 位）被拒绝，合法 6 位与 null 通过")
    void validation_league_rejectsInvalidAdcodes() {
        assertTrue(violationPathsOf(leagueWithAdcodes("abc", null)).contains("provinceAdcode"));
        assertTrue(violationPathsOf(leagueWithAdcodes(null, "12345")).contains("cityAdcode"));
        assertTrue(violationPathsOf(leagueWithAdcodes("1234567890123", null)).contains("provinceAdcode"));
        assertTrue(violationPathsOf(leagueWithAdcodes(PROVINCE, CITY)).isEmpty());
        assertTrue(violationPathsOf(leagueWithAdcodes(null, null)).isEmpty());
    }

    @Test
    @DisplayName("LeagueCreateRequest：adcode 校验同规（@Size/@Pattern 逐字一致）")
    void validation_leagueCreateRequest_rejectsInvalidAdcodes() {
        assertTrue(violationPathsOf(requestWithAdcodes("abc", null)).contains("provinceAdcode"));
        assertTrue(violationPathsOf(requestWithAdcodes(null, "12345")).contains("cityAdcode"));
        assertTrue(violationPathsOf(requestWithAdcodes("1234567890123", null)).contains("provinceAdcode"));
        assertTrue(violationPathsOf(requestWithAdcodes(PROVINCE, CITY)).isEmpty());
        assertTrue(violationPathsOf(requestWithAdcodes(null, null)).isEmpty());
    }

    @Test
    @DisplayName("LeagueCreateRequest：两实体同码同判——合法 6~12 位数字在两侧均通过")
    void validation_sameRuleOnBothEntities() {
        String twelveDigits = "123456789012";
        assertTrue(violationPathsOf(leagueWithAdcodes(twelveDigits, twelveDigits)).isEmpty());
        assertTrue(violationPathsOf(requestWithAdcodes(twelveDigits, twelveDigits)).isEmpty());
        assertFalse(violationPathsOf(leagueWithAdcodes("12345", null)).isEmpty());
        assertFalse(violationPathsOf(requestWithAdcodes("12345", null)).isEmpty());
    }

    // ------------------------------------------------------------- helpers

    private void stubNeedApproval(boolean needApproval) {
        when(tenantQueryPolicyService.requiredTenantId()).thenReturn(10L);
        when(sysConfigService.getBoolean(10L, LeagueProvisionService.CONFIG_REQUIRE_APPROVAL, true))
                .thenReturn(needApproval);
    }

    private static LeagueCreateRequest pendingRequest(long id) {
        LeagueCreateRequest req = new LeagueCreateRequest();
        req.setId(id);
        req.setTenantId(10L);
        req.setApplicantUserId(7L);
        req.setName("新联盟");
        req.setNameEn("New League");
        req.setDescription("简介");
        req.setStatus(LeagueCreateRequest.STATUS_PENDING);
        return req;
    }

    private static League leagueWithAdcodes(String provinceAdcode, String cityAdcode) {
        League l = new League();
        l.setName("校验联盟");
        l.setProvinceAdcode(provinceAdcode);
        l.setCityAdcode(cityAdcode);
        return l;
    }

    private static LeagueCreateRequest requestWithAdcodes(String provinceAdcode, String cityAdcode) {
        LeagueCreateRequest r = pendingRequest(1L);
        r.setProvinceAdcode(provinceAdcode);
        r.setCityAdcode(cityAdcode);
        return r;
    }

    private static Set<String> violationPathsOf(Object bean) {
        return validator.validate(bean).stream()
                .map(v -> v.getPropertyPath().toString())
                .collect(Collectors.toSet());
    }
}
