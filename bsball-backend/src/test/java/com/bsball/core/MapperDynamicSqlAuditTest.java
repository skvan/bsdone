package com.bsball.core;

import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class MapperDynamicSqlAuditTest {

    private static final Pattern DYNAMIC_FRAGMENT = Pattern.compile("\\$\\{([^}]+)}");
    private static final Set<String> AUDITED_FRAGMENTS = Set.of("orderBySql", "valueSql");

    @Test
    @DisplayName("Mapper 仅允许已审计的 ${} 动态片段")
    void onlyAuditedDynamicFragments() throws IOException {
        Path basedir = Path.of(System.getProperty("basedir", System.getProperty("user.dir", ".")));
        Path mapperDir = basedir.resolve("src/main/resources/mapper");
        if (!Files.isDirectory(mapperDir)) {
            mapperDir = Path.of("bsball-backend/src/main/resources/mapper");
        }
        try (Stream<Path> files = Files.list(mapperDir)) {
            for (Path file : files.filter(path -> path.toString().endsWith(".xml")).toList()) {
                Matcher matcher = DYNAMIC_FRAGMENT.matcher(Files.readString(file));
                while (matcher.find()) {
                    String fragment = matcher.group(1).trim();
                    assertTrue(AUDITED_FRAGMENTS.contains(fragment),
                            file.getFileName() + " 含未审计动态片段: " + fragment);
                }
            }
        }
    }
}
