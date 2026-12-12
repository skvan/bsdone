/*
 * 审查遗留修复：GlobalExceptionHandler 对事务提交阶段约束违例的解包映射。
 *
 * 覆盖：TransactionSystemException 包装 ConstraintViolationException → 400；
 *       不含约束违例的事务异常仍 → 500。
 *
 * 风格：纯 JUnit5 + Mockito，不启动 Spring、不连库、不联网。
 */
package com.bsball.core;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.bsball.common.Result;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.ConstraintViolationException;
import jakarta.validation.Path;
import java.util.Set;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.context.MessageSource;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.TransactionSystemException;

@DisplayName("GlobalExceptionHandler：事务异常解包")
class GlobalExceptionHandlerTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler(mock(MessageSource.class));

    @Test
    @DisplayName("TransactionSystemException 包装的约束违例解包为 400")
    void transactionSystemConstraintViolationMapsTo400() {
        ConstraintViolation<?> violation = mock(ConstraintViolation.class);
        Path path = mock(Path.class);
        when(path.toString()).thenReturn("provinceAdcode");
        when(violation.getPropertyPath()).thenReturn(path);
        when(violation.getMessage()).thenReturn("须为6~12位数字");
        ConstraintViolationException cve = new ConstraintViolationException(Set.<ConstraintViolation<?>>of(violation));
        TransactionSystemException wrapped = new TransactionSystemException("Could not commit JPA transaction", cve);

        ResponseEntity<Result<Object>> response = handler.handleTransactionSystem(wrapped);

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals(400, response.getBody().getCode());
        assertTrue(response.getBody().getMsg().contains("provinceAdcode"));
    }

    @Test
    @DisplayName("不含约束违例的事务异常仍返回 500")
    void transactionSystemWithoutViolationStays500() {
        TransactionSystemException wrapped = new TransactionSystemException("boom", new IllegalStateException("x"));

        ResponseEntity<Result<Object>> response = handler.handleTransactionSystem(wrapped);

        assertEquals(HttpStatus.INTERNAL_SERVER_ERROR, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals(500, response.getBody().getCode());
    }
}
