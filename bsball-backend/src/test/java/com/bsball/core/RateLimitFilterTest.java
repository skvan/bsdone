package com.bsball.core;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletRequest;
import jakarta.servlet.ServletResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.util.ReflectionTestUtils;

class RateLimitFilterTest {

    private RateLimitFilter filter;
    private FilterChain chain;

    @BeforeEach
    void setUp() {
        filter = new RateLimitFilter();
        ReflectionTestUtils.setField(filter, "enabled", true);
        ReflectionTestUtils.setField(filter, "loginLimit", 5);
        ReflectionTestUtils.setField(filter, "druidLoginLimit", 5);
        ReflectionTestUtils.setField(filter, "publicLimit", 300);
        ReflectionTestUtils.setField(filter, "adminLimit", 300);
        ReflectionTestUtils.setField(filter, "windowSec", 60);
        ReflectionTestUtils.setField(filter, "visitPostLimit", 120);
        ReflectionTestUtils.setField(filter, "visitPostWindowSec", 60);
        ReflectionTestUtils.setField(filter, "devtoolsPostLimit", 30);
        ReflectionTestUtils.setField(filter, "devtoolsPostWindowSec", 60);
        ReflectionTestUtils.setField(filter, "noticeIncrementLimit", 60);
        ReflectionTestUtils.setField(filter, "noticeIncrementWindowSec", 60);
        ReflectionTestUtils.setField(filter, "captchaImageLimit", 30);
        ReflectionTestUtils.setField(filter, "captchaImageWindowSec", 60);
        ReflectionTestUtils.setField(filter, "captchaVerifyLimit", 60);
        ReflectionTestUtils.setField(filter, "captchaVerifyWindowSec", 60);
        ReflectionTestUtils.setField(filter, "smsSendLimit", 5);
        ReflectionTestUtils.setField(filter, "smsSendWindowSec", 60);
        ReflectionTestUtils.setField(filter, "statsLimit", 2);
        ReflectionTestUtils.setField(filter, "statsWindowSec", 60);
        ReflectionTestUtils.setField(filter, "trustForwardedHeaders", true);
        ReflectionTestUtils.invokeMethod(filter, "initRateLimitCaches");
        chain = mock(FilterChain.class);
    }

    @Test
    @DisplayName("伪造 XFF 首跳不能绕过登录限流")
    void spoofedXffDoesNotBypassLoginLimit() throws Exception {
        for (int i = 0; i < 5; i++) {
            MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/auth/login");
            request.setRemoteAddr("127.0.0.1");
            request.addHeader("X-Forwarded-For", "10.0.0." + i + ", 7.7.7.7");
            filter.doFilter(request, new MockHttpServletResponse(), chain);
        }
        MockHttpServletRequest spoofed = new MockHttpServletRequest("POST", "/api/auth/login");
        spoofed.setRemoteAddr("127.0.0.1");
        spoofed.addHeader("X-Forwarded-For", "10.0.0.99, 7.7.7.7");
        MockHttpServletResponse blocked = new MockHttpServletResponse();
        filter.doFilter(spoofed, blocked, chain);

        assertEquals(429, blocked.getStatus());
        assertNull(blocked.getHeader("Access-Control-Allow-Origin"));
        verify(chain, times(5)).doFilter(any(ServletRequest.class), any(ServletResponse.class));
    }

    @Test
    @DisplayName("URL 编码的登录路径不能绕过登录限流")
    void encodedLoginPathStillRateLimited() throws Exception {
        for (int i = 0; i < 5; i++) {
            MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/auth/%6Cogin");
            request.setRemoteAddr("127.0.0.1");
            filter.doFilter(request, new MockHttpServletResponse(), chain);
        }
        MockHttpServletRequest sixth = new MockHttpServletRequest("POST", "/api/auth/%6Cogin");
        sixth.setRemoteAddr("127.0.0.1");
        MockHttpServletResponse blocked = new MockHttpServletResponse();
        filter.doFilter(sixth, blocked, chain);

        assertEquals(429, blocked.getStatus());
        verify(chain, times(5)).doFilter(any(ServletRequest.class), any(ServletResponse.class));
    }

    @Test
    @DisplayName("重复斜杠的短信路径不能绕过短信限流")
    void doubleSlashSmsPathStillRateLimited() throws Exception {
        for (int i = 0; i < 5; i++) {
            MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/auth/sms//send");
            request.setRemoteAddr("127.0.0.1");
            filter.doFilter(request, new MockHttpServletResponse(), chain);
        }
        MockHttpServletRequest sixth = new MockHttpServletRequest("POST", "/api/auth/sms//send");
        sixth.setRemoteAddr("127.0.0.1");
        MockHttpServletResponse blocked = new MockHttpServletResponse();
        filter.doFilter(sixth, blocked, chain);

        assertEquals(429, blocked.getStatus());
        verify(chain, times(5)).doFilter(any(ServletRequest.class), any(ServletResponse.class));
    }

    @Test
    @DisplayName("矩阵参数的短信路径不能绕过短信限流")
    void matrixParamSmsPathStillRateLimited() throws Exception {
        for (int i = 0; i < 5; i++) {
            MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/auth/sms;v=1/send");
            request.setRemoteAddr("127.0.0.1");
            filter.doFilter(request, new MockHttpServletResponse(), chain);
        }
        MockHttpServletRequest sixth = new MockHttpServletRequest("POST", "/api/auth/sms;v=1/send");
        sixth.setRemoteAddr("127.0.0.1");
        MockHttpServletResponse blocked = new MockHttpServletResponse();
        filter.doFilter(sixth, blocked, chain);

        assertEquals(429, blocked.getStatus());
        verify(chain, times(5)).doFilter(any(ServletRequest.class), any(ServletResponse.class));
    }

    @Test
    @DisplayName("排行榜接口使用独立分级限额")
    void statsLeadersUseDedicatedLimit() throws Exception {
        MockHttpServletResponse blocked = null;
        for (int i = 0; i < 3; i++) {
            MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/stats/leaders/batting");
            request.setRemoteAddr("127.0.0.1");
            MockHttpServletResponse response = new MockHttpServletResponse();
            filter.doFilter(request, response, chain);
            if (i == 2) {
                blocked = response;
            }
        }
        assertEquals(429, blocked.getStatus());
        verify(chain, times(2)).doFilter(any(ServletRequest.class), any(ServletResponse.class));
    }
}
