package com.bsball.model.dto;

import java.util.Map;
import lombok.Data;

/**
 * MY PAGE 自录比赛记录保存请求。
 * <p>gameday 必填（yyyy-MM-dd）；opponent/score/remark 选填；stats 为攻守数据键值
 * （白名单字段见 {@code MyPageRecordService}，缺省按 0 处理）。</p>
 */
@Data
public class MyPageRecordSaveDTO {
    private String gameday;
    private String opponent;
    private String score;
    private String remark;
    private Map<String, Object> stats;
}
