package com.bsball.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.bsball.model.dto.EventHonorsSaveRequest;
import java.lang.reflect.Method;
import java.util.Arrays;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;

/**
 * 赛事荣誉（Issue #307）控制器映射守卫：防止「服务就位但控制器漏映射」。
 * 断言 GET/PUT {@code /event/{eventId}/honors} 两个端点与前端约定路径一致。
 */
@DisplayName("赛事荣誉 控制器映射守卫（Issue #307）")
class EventHonorsApiMappingTest {

    private static boolean hasGetMapping(Method method, String path) {
        GetMapping mapping = method.getAnnotation(GetMapping.class);
        return mapping != null && Arrays.asList(mapping.value()).contains(path);
    }

    private static boolean hasPutMapping(Method method, String path) {
        PutMapping mapping = method.getAnnotation(PutMapping.class);
        return mapping != null && Arrays.asList(mapping.value()).contains(path);
    }

    @Test
    @DisplayName("GET/PUT /event/{eventId}/honors 均已映射")
    void honorsEndpointsMapped() throws Exception {
        record Expectation(String javaName, Class<?>[] params, String http, String path) {
        }
        List<Expectation> expectations = List.of(
                new Expectation("get", new Class<?>[]{Long.class}, "GET", "/event/{eventId}/honors"),
                new Expectation("save", new Class<?>[]{Long.class, EventHonorsSaveRequest.class},
                        "PUT", "/event/{eventId}/honors"));

        assertEquals(2, expectations.size());
        for (Expectation expectation : expectations) {
            Method method = EventHonorsApi.class.getMethod(expectation.javaName(), expectation.params());
            assertNotNull(method, expectation.path() + " 方法应存在");
            boolean mapped = "GET".equals(expectation.http())
                    ? hasGetMapping(method, expectation.path())
                    : hasPutMapping(method, expectation.path());
            assertTrue(mapped, expectation.http() + " " + expectation.path() + " 应具备对应注解映射");
        }
    }
}
