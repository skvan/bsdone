package com.bsball.model.dto;

import java.time.LocalDateTime;
import java.util.Map;
import lombok.Data;

/** MY PAGE 自录比赛记录视图（仅返回当前用户本人的记录）。 */
@Data
public class MyPageRecordDto {
    private Long id;
    private String gameday;
    private String opponent;
    private String score;
    private String remark;
    private Map<String, Object> stats;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
