package com.prj1.ccm.architecture;

import com.tngtech.archunit.core.domain.JavaClass;
import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.domain.JavaCodeUnitAccess;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Chặn chỗ MỚI tự lấy giờ không qua đồng hồ nghiệp vụ (spec demo điều khiển). Danh sách cho phép nằm ở
 * src/test/resources/gio-truc-tiep/*.txt, mỗi dòng một chỗ gọi, kèm lý do sau dấu '#'. Thêm chỗ mới -> đỏ "mới";
 * sửa xong một chỗ mà quên xoá dòng -> đỏ "thừa" (danh sách chỉ được co lại).
 * Java quét bytecode bằng ArchUnit (đã có trong build.gradle, chính xác hơn regex: bỏ qua comment, bắt cả static import);
 * SQL nằm trong chuỗi nên ArchUnit không thấy -> quét mã nguồn.
 */
class QuetLayGioTrucTiepTest {
    private static final Set<String> LOP_THOI_GIAN = Set.of(
            "java.time.LocalDate", "java.time.LocalDateTime", "java.time.LocalTime", "java.time.Instant",
            "java.time.OffsetDateTime", "java.time.ZonedDateTime", "java.time.YearMonth", "java.time.Year");
    /** SQL lấy giờ của DB. Lookbehind bỏ qua Java {@code x.now()} / {@code taoNow()}. */
    private static final Pattern GIO_SQL = Pattern.compile(
            "(?i)\\b(current_date|current_timestamp|localtimestamp|clock_timestamp)\\b|(?<![.\\w])now\\(\\)");

    @Test
    void javaKhongTuGoiNowKhongThamSo() {
        assertThat(dongThat(goiGioJava(nhapMaChay())))
                .as("chỗ gọi giờ trực tiếp trong Java (so với gio-truc-tiep/java.txt)")
                .containsExactlyInAnyOrderElementsOf(choPhep("java.txt"));
    }

    @Test
    void sqlTrongJavaKhongDungGioCuaDb() throws IOException {
        assertThat(dongThat(gioSql(Path.of("src/main/java"))))
                .as("SQL lấy giờ của DB trong mã Java (so với gio-truc-tiep/sql.txt)")
                .containsExactlyInAnyOrderElementsOf(choPhep("sql.txt"));
    }

    @Test
    void boQuetThatSuNhinThayChoGoi() {
        // Bộ quét mù (sai gói, sai tên lớp) thì hai test trên xanh với danh sách rỗng: neo vào một chỗ đã biết.
        assertThat(goiGioJava(nhapMaChay())).contains("com.prj1.ccm.auth.AuthClockConfig java.time.Clock.system");
        String mau = MauGoiGio.class.getName().substring(0, MauGoiGio.class.getName().indexOf('$'));
        assertThat(goiGioJava(new ClassFileImporter().importClasses(MauGoiGio.class))).containsExactlyInAnyOrder(
                mau + " java.time.LocalDate.now", mau + " java.time.Instant.now", mau + " java.lang.System.currentTimeMillis",
                mau + " java.util.Date.<init>", mau + " java.time.Clock.systemUTC");
        assertThat(GIO_SQL.matcher("SET x = now() WHERE").find()).isTrue();
        assertThat(GIO_SQL.matcher("WHERE ngay <= current_date").find()).isTrue();
        assertThat(GIO_SQL.matcher("LocalDate.now() Instant.now(clock) taoNow()").find()).isFalse();
    }

    /** Mẫu cho bộ quét: 5 chỗ phải bắt, 2 chỗ qua đồng hồ không được bắt. */
    @SuppressWarnings("unused")
    static class MauGoiGio {
        Object[] goi(java.time.Clock clock) {
            return new Object[]{java.time.LocalDate.now(), java.time.Instant.now(), System.currentTimeMillis(), new java.util.Date(),
                    java.time.Clock.systemUTC(), java.time.LocalDate.now(clock), new java.util.Date(0L)};
        }
    }

    static List<String> goiGioJava(JavaClasses lop) {
        List<String> r = new ArrayList<>();
        for (JavaClass c : lop) {
            for (JavaCodeUnitAccess<?> goi : Stream.concat(c.getMethodCallsFromSelf().stream(), c.getConstructorCallsFromSelf().stream()).toList()) {
                String dich = goi.getTargetOwner().getName();
                String ten = goi.getName();
                int soThamSo = goi.getTarget().getRawParameterTypes().size();
                boolean laGio = LOP_THOI_GIAN.contains(dich) && ten.equals("now") && soThamSo == 0
                        || dich.equals("java.time.Clock") && ten.startsWith("system")
                        || dich.equals("java.lang.System") && ten.equals("currentTimeMillis")
                        || dich.equals("java.util.Date") && ten.equals("<init>") && soThamSo == 0;
                if (laGio) r.add(lopNgoai(c) + " " + dich + "." + ten);
            }
        }
        return r;
    }

    static List<String> gioSql(Path goc) throws IOException {
        List<String> r = new ArrayList<>();
        try (Stream<Path> tep = Files.walk(goc)) {
            for (Path p : tep.filter(x -> x.toString().endsWith(".java")).sorted().toList()) {
                String ten = goc.relativize(p).toString().replace('\\', '/');
                for (String dong : Files.readAllLines(p, StandardCharsets.UTF_8)) {
                    Matcher m = GIO_SQL.matcher(dong);
                    while (m.find()) r.add(ten + " " + m.group().toUpperCase());
                }
            }
        }
        return r;
    }

    private static JavaClasses nhapMaChay() {
        return new ClassFileImporter().withImportOption(new ImportOption.DoNotIncludeTests()).importPackages("com.prj1.ccm");
    }

    private static String lopNgoai(JavaClass c) {
        String ten = c.getName();
        int dollar = ten.indexOf('$');
        return dollar < 0 ? ten : ten.substring(0, dollar);
    }

    private static List<String> dongThat(List<String> ds) {
        return ds.stream().sorted().toList();
    }

    private static List<String> choPhep(String tep) {
        try {
            return Files.readAllLines(Path.of("src/test/resources/gio-truc-tiep", tep), StandardCharsets.UTF_8).stream()
                    .map(d -> d.contains("#") ? d.substring(0, d.indexOf('#')) : d)
                    .map(String::strip).filter(d -> !d.isEmpty()).sorted().toList();
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }
}
