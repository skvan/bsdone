package com.bsball.service.wechat;

import com.bsball.config.AccountProperties;
import com.bsball.config.TenantProperties;
import com.bsball.config.WechatProperties;
import com.bsball.exception.BusinessException;
import com.bsball.model.entity.SysUser;
import com.bsball.model.entity.SysUserWechat;
import com.bsball.model.entity.SysWechatAuthTicket;
import com.bsball.repository.SysRoleRepository;
import com.bsball.repository.SysTenantRepository;
import com.bsball.repository.SysUserRepository;
import com.bsball.repository.SysUserRoleRepository;
import com.bsball.repository.SysUserTenantRepository;
import com.bsball.repository.SysUserWechatRepository;
import com.bsball.repository.SysWechatAuthTicketRepository;
import com.bsball.service.AuthService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@DisplayName("WechatOAuthService：绑定/解绑/绑定状态")
class WechatAccountBindingTest {

    private static final LocalDateTime NOW = LocalDateTime.of(2026, 12, 27, 8, 0);

    @Mock
    WechatOAuthClient client;
    @Mock
    SysWechatAuthTicketRepository ticketRepository;
    @Mock
    SysUserWechatRepository wechatRepository;
    @Mock
    SysUserRepository sysUserRepository;
    @Mock
    SysUserTenantRepository sysUserTenantRepository;
    @Mock
    SysUserRoleRepository sysUserRoleRepository;
    @Mock
    SysRoleRepository sysRoleRepository;
    @Mock
    SysTenantRepository sysTenantRepository;
    @Mock
    AuthService authService;

    WechatProperties props;
    WechatOAuthService service;

    @BeforeEach
    void setUp() {
        props = new WechatProperties();
        props.setAppId("wx-mp");
        props.setAppSecret("mp-secret");
        props.setMpRedirectUri("https://bsdone.com/bs-ball/auth/wechat/callback");
        props.setWebAppId("wx-web");
        props.setWebAppSecret("web-secret");
        props.setWebRedirectUri("https://bsdone.com/bs-ball/auth/wechat/callback-web");
        service = new WechatOAuthService(props, client, ticketRepository, wechatRepository,
                sysUserRepository, sysUserTenantRepository, sysUserRoleRepository, sysRoleRepository,
                sysTenantRepository, new TenantProperties(), new AccountProperties(), authService);
        service.clock = Clock.fixed(Instant.parse("2026-12-27T08:00:00Z"), ZoneOffset.UTC);
    }

    private static SysWechatAuthTicket bindState(String ticket, String scene, Long userId) {
        SysWechatAuthTicket t = new SysWechatAuthTicket();
        t.setId(3L);
        t.setTicket(ticket);
        t.setTicketType("state");
        t.setScene(scene);
        t.setPurpose("bind");
        t.setTenantId(1L);
        t.setUserId(userId);
        t.setExpiresAt(NOW.plusMinutes(5));
        return t;
    }

    private static SysUser user(long id) {
        SysUser u = new SysUser();
        u.setId(id);
        u.setUsername("wxuser" + id);
        u.setStatus(1);
        return u;
    }

    @Test
    @DisplayName("bindStatus：未绑定返回 bound=false；已绑定返回昵称/头像/时间")
    void bindingStatus() {
        when(wechatRepository.findByUserIdAndDeletedAtIsNull(100L)).thenReturn(Optional.empty());
        Map<String, Object> none = service.bindStatus(100L);
        assertEquals(false, none.get("bound"));

        SysUserWechat b = new SysUserWechat();
        b.setUserId(100L);
        b.setNickname("阿明");
        b.setAvatarUrl("https://img/a");
        b.setBoundAt(NOW);
        when(wechatRepository.findByUserIdAndDeletedAtIsNull(100L)).thenReturn(Optional.of(b));
        Map<String, Object> bound = service.bindStatus(100L);
        assertEquals(true, bound.get("bound"));
        assertEquals("阿明", bound.get("nickname"));
        assertEquals("https://img/a", bound.get("avatarUrl"));
        assertEquals(NOW, bound.get("boundAt"));
    }

    @Test
    @DisplayName("createBindAuthorize：生成 bind 用途 state，记录当前用户")
    void bindAuthorize() {
        Map<String, Object> res = service.createBindAuthorize(100L, 1L, "web");
        assertEquals("wx-web", res.get("appId"));
        assertEquals("snsapi_login", res.get("scope"));
        assertTrue(((String) res.get("authorizeUrl")).contains("state=" + res.get("state") + "#wechat_redirect"));

        ArgumentCaptor<SysWechatAuthTicket> cap = ArgumentCaptor.forClass(SysWechatAuthTicket.class);
        verify(ticketRepository).save(cap.capture());
        SysWechatAuthTicket saved = cap.getValue();
        assertEquals("state", saved.getTicketType());
        assertEquals("bind", saved.getPurpose());
        assertEquals("web", saved.getScene());
        assertEquals(100L, saved.getUserId());
        assertEquals(1L, saved.getTenantId());
        assertEquals(NOW.plusMinutes(10), saved.getExpiresAt());
    }

    @Test
    @DisplayName("createBindAuthorize：场景未配置 → 503")
    void bindAuthorizeNotConfigured() {
        props.setWebRedirectUri("");
        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.createBindAuthorize(100L, 1L, "web"));
        assertEquals(503, ex.getCode());
        verifyNoInteractions(ticketRepository);
    }

    @Test
    @DisplayName("bind：首次绑定成功并返回绑定状态")
    void bindCreatesBinding() {
        SysWechatAuthTicket st = bindState("b-state", "mp", 100L);
        when(ticketRepository.findByTicketAndTicketTypeAndDeletedAtIsNull("b-state", "state"))
                .thenReturn(Optional.of(st));
        when(client.fetchOAuthToken("wx-mp", "mp-secret", "b-code"))
                .thenReturn(new WechatOAuthClient.OAuthTokenResult(true, 0, "ok", "AT", "o-b1", "u-b1", false));
        when(client.fetchOAuthUserInfo("AT", "o-b1"))
                .thenReturn(new WechatOAuthClient.OAuthUserInfoResult(true, 0, "ok", "o-b1", "u-b1", "阿明", "https://img/b1"));
        SysUser u = user(100L);
        when(sysUserRepository.findById(100L)).thenReturn(Optional.of(u));
        when(wechatRepository.findByUnionidAndDeletedAtIsNull("u-b1")).thenReturn(Optional.empty());
        when(wechatRepository.findByOpenidMpAndDeletedAtIsNull("o-b1")).thenReturn(Optional.empty());
        when(wechatRepository.findByUserIdAndDeletedAtIsNull(100L)).thenReturn(Optional.empty());

        Map<String, Object> res = service.bind(100L, "mp", "b-code", "b-state");

        assertEquals(true, res.get("bound"));
        assertEquals("阿明", res.get("nickname"));
        assertEquals("https://img/b1", res.get("avatarUrl"));
        assertEquals(NOW, res.get("boundAt"));
        ArgumentCaptor<SysUserWechat> cap = ArgumentCaptor.forClass(SysUserWechat.class);
        verify(wechatRepository).save(cap.capture());
        SysUserWechat saved = cap.getValue();
        assertEquals(100L, saved.getUserId());
        assertEquals("u-b1", saved.getUnionid());
        assertEquals("o-b1", saved.getOpenidMp());
        assertNull(saved.getOpenidWeb());
        assertEquals("阿明", saved.getNickname());
        assertEquals(NOW, saved.getBoundAt());
        assertEquals(NOW, st.getUsedAt());
    }

    @Test
    @DisplayName("bind：该微信已绑定其他账号 → 400，不写入")
    void bindRejectsWechatBoundToAnotherUser() {
        SysWechatAuthTicket st = bindState("b-state", "mp", 100L);
        when(ticketRepository.findByTicketAndTicketTypeAndDeletedAtIsNull("b-state", "state"))
                .thenReturn(Optional.of(st));
        when(client.fetchOAuthToken("wx-mp", "mp-secret", "b-code"))
                .thenReturn(new WechatOAuthClient.OAuthTokenResult(true, 0, "ok", "AT", "o-x", "u-x", false));
        when(client.fetchOAuthUserInfo("AT", "o-x"))
                .thenReturn(new WechatOAuthClient.OAuthUserInfoResult(true, 0, "ok", "o-x", "u-x", "别人", ""));
        SysUser u = user(100L);
        when(sysUserRepository.findById(100L)).thenReturn(Optional.of(u));
        SysUserWechat other = new SysUserWechat();
        other.setUserId(200L);
        other.setUnionid("u-x");
        when(wechatRepository.findByUnionidAndDeletedAtIsNull("u-x")).thenReturn(Optional.of(other));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.bind(100L, "mp", "b-code", "b-state"));
        assertEquals(400, ex.getCode());
        verify(wechatRepository, never()).save(any());
    }

    @Test
    @DisplayName("bind：当前账号已绑定其他微信 → 400，不覆盖")
    void bindRejectsExistingDifferentWechat() {
        SysWechatAuthTicket st = bindState("b-state", "web", 100L);
        when(ticketRepository.findByTicketAndTicketTypeAndDeletedAtIsNull("b-state", "state"))
                .thenReturn(Optional.of(st));
        when(client.fetchOAuthToken("wx-web", "web-secret", "b-code"))
                .thenReturn(new WechatOAuthClient.OAuthTokenResult(true, 0, "ok", "AT", "o-2", "u-2", false));
        when(client.fetchOAuthUserInfo("AT", "o-2"))
                .thenReturn(new WechatOAuthClient.OAuthUserInfoResult(true, 0, "ok", "o-2", "u-2", "别人", ""));
        SysUser u = user(100L);
        when(sysUserRepository.findById(100L)).thenReturn(Optional.of(u));
        when(wechatRepository.findByUnionidAndDeletedAtIsNull("u-2")).thenReturn(Optional.empty());
        when(wechatRepository.findByOpenidWebAndDeletedAtIsNull("o-2")).thenReturn(Optional.empty());
        SysUserWechat mine = new SysUserWechat();
        mine.setUserId(100L);
        mine.setUnionid("u-1");
        mine.setOpenidMp("o-1");
        when(wechatRepository.findByUserIdAndDeletedAtIsNull(100L)).thenReturn(Optional.of(mine));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.bind(100L, "web", "b-code", "b-state"));
        assertEquals(400, ex.getCode());
        verify(wechatRepository, never()).save(any());
    }

    @Test
    @DisplayName("bind：同一微信（unionid 相同）跨场景补充 openid_web")
    void bindMergesSameWechatAcrossScenes() {
        SysWechatAuthTicket st = bindState("b-state", "web", 100L);
        when(ticketRepository.findByTicketAndTicketTypeAndDeletedAtIsNull("b-state", "state"))
                .thenReturn(Optional.of(st));
        when(client.fetchOAuthToken("wx-web", "web-secret", "b-code"))
                .thenReturn(new WechatOAuthClient.OAuthTokenResult(true, 0, "ok", "AT", "o-web-1", "u-1", false));
        when(client.fetchOAuthUserInfo("AT", "o-web-1"))
                .thenReturn(new WechatOAuthClient.OAuthUserInfoResult(true, 0, "ok", "o-web-1", "u-1", "阿明", ""));
        SysUser u = user(100L);
        when(sysUserRepository.findById(100L)).thenReturn(Optional.of(u));
        SysUserWechat mine = new SysUserWechat();
        mine.setId(9L);
        mine.setUserId(100L);
        mine.setUnionid("u-1");
        mine.setOpenidMp("o-mp-1");
        when(wechatRepository.findByUnionidAndDeletedAtIsNull("u-1")).thenReturn(Optional.of(mine));
        when(wechatRepository.findByUserIdAndDeletedAtIsNull(100L)).thenReturn(Optional.of(mine));

        Map<String, Object> res = service.bind(100L, "web", "b-code", "b-state");

        assertEquals(true, res.get("bound"));
        assertEquals("o-web-1", mine.getOpenidWeb());
        assertEquals("u-1", mine.getUnionid());
        assertEquals("o-mp-1", mine.getOpenidMp());
        verify(wechatRepository).save(mine);
    }

    @Test
    @DisplayName("bind：服务号未绑开放平台时先记 openid_mp，后绑定补 unionid")
    void bindFillsUnionidForSameOpenid() {
        SysWechatAuthTicket st = bindState("b-state", "mp", 100L);
        when(ticketRepository.findByTicketAndTicketTypeAndDeletedAtIsNull("b-state", "state"))
                .thenReturn(Optional.of(st));
        when(client.fetchOAuthToken("wx-mp", "mp-secret", "b-code"))
                .thenReturn(new WechatOAuthClient.OAuthTokenResult(true, 0, "ok", "AT", "o-mp-1", "u-1", false));
        when(client.fetchOAuthUserInfo("AT", "o-mp-1"))
                .thenReturn(new WechatOAuthClient.OAuthUserInfoResult(true, 0, "ok", "o-mp-1", "u-1", "阿明", ""));
        SysUser u = user(100L);
        when(sysUserRepository.findById(100L)).thenReturn(Optional.of(u));
        SysUserWechat mine = new SysUserWechat();
        mine.setId(9L);
        mine.setUserId(100L);
        mine.setOpenidMp("o-mp-1");
        when(wechatRepository.findByUnionidAndDeletedAtIsNull("u-1")).thenReturn(Optional.empty());
        when(wechatRepository.findByOpenidMpAndDeletedAtIsNull("o-mp-1")).thenReturn(Optional.of(mine));
        when(wechatRepository.findByUserIdAndDeletedAtIsNull(100L)).thenReturn(Optional.of(mine));

        Map<String, Object> res = service.bind(100L, "mp", "b-code", "b-state");

        assertEquals(true, res.get("bound"));
        assertEquals("u-1", mine.getUnionid());
        verify(wechatRepository).save(mine);
    }

    @Test
    @DisplayName("bind：state 不属于当前用户 → 400 且不写入绑定")
    void bindRejectsStateOfOtherUser() {
        SysWechatAuthTicket st = bindState("b-state", "mp", 200L);
        when(ticketRepository.findByTicketAndTicketTypeAndDeletedAtIsNull("b-state", "state"))
                .thenReturn(Optional.of(st));
        when(client.fetchOAuthToken("wx-mp", "mp-secret", "b-code"))
                .thenReturn(new WechatOAuthClient.OAuthTokenResult(true, 0, "ok", "AT", "o-x", "u-x", false));
        when(client.fetchOAuthUserInfo("AT", "o-x"))
                .thenReturn(new WechatOAuthClient.OAuthUserInfoResult(true, 0, "ok", "o-x", "u-x", "别人", ""));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.bind(100L, "mp", "b-code", "b-state"));
        assertEquals(400, ex.getCode());
        verify(wechatRepository, never()).save(any());
    }

    @Test
    @DisplayName("unbind：未绑定手机/邮箱 → 400 防锁死")
    void unbindRequiresOtherCredential() {
        SysUser u = user(100L);
        u.setPhoneVerified(0);
        u.setEmailVerified(0);
        when(sysUserRepository.findById(100L)).thenReturn(Optional.of(u));
        SysUserWechat b = new SysUserWechat();
        b.setUserId(100L);
        when(wechatRepository.findByUserIdAndDeletedAtIsNull(100L)).thenReturn(Optional.of(b));

        BusinessException ex = assertThrows(BusinessException.class, () -> service.unbind(100L));
        assertEquals(400, ex.getCode());
        assertNull(b.getDeletedAt());
        verify(wechatRepository, never()).save(any());
    }

    @Test
    @DisplayName("unbind：已绑定手机号 → 软删绑定并返回 bound=false")
    void unbindWithPhoneSucceeds() {
        SysUser u = user(100L);
        u.setPhone("13800138000");
        u.setPhoneVerified(1);
        when(sysUserRepository.findById(100L)).thenReturn(Optional.of(u));
        SysUserWechat b = new SysUserWechat();
        b.setId(9L);
        b.setUserId(100L);
        when(wechatRepository.findByUserIdAndDeletedAtIsNull(100L)).thenReturn(Optional.of(b));

        Map<String, Object> res = service.unbind(100L);

        assertEquals(false, res.get("bound"));
        assertEquals(NOW, b.getDeletedAt());
        assertEquals(NOW, b.getUpdatedAt());
        verify(wechatRepository).save(b);
    }

    @Test
    @DisplayName("unbind：已绑定邮箱（已验证）同样允许解绑")
    void unbindWithEmailSucceeds() {
        SysUser u = user(100L);
        u.setEmail("wx@example.com");
        u.setEmailVerified(1);
        when(sysUserRepository.findById(100L)).thenReturn(Optional.of(u));
        SysUserWechat b = new SysUserWechat();
        b.setId(9L);
        b.setUserId(100L);
        when(wechatRepository.findByUserIdAndDeletedAtIsNull(100L)).thenReturn(Optional.of(b));

        Map<String, Object> res = service.unbind(100L);

        assertEquals(false, res.get("bound"));
        assertEquals(NOW, b.getDeletedAt());
        verify(wechatRepository).save(b);
    }

    @Test
    @DisplayName("unbind：本就未绑定 → 幂等返回 bound=false")
    void unbindWithoutBindingIsIdempotent() {
        SysUser u = user(100L);
        when(sysUserRepository.findById(100L)).thenReturn(Optional.of(u));
        when(wechatRepository.findByUserIdAndDeletedAtIsNull(100L)).thenReturn(Optional.empty());

        Map<String, Object> res = service.unbind(100L);

        assertEquals(false, res.get("bound"));
        verify(wechatRepository, never()).save(any());
        verify(wechatRepository, never()).findByUnionidAndDeletedAtIsNull(anyString());
        assertFalse(res.containsKey("nickname"));
    }
}
