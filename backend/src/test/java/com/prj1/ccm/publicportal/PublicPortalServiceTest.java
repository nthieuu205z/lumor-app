package com.prj1.ccm.publicportal;

import com.prj1.ccm.nguoidung.*;
import com.prj1.ccm.toanha.*;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import java.time.*;
import java.util.*;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

class PublicPortalServiceTest {
    private final PublicPortalRepository repository = mock(PublicPortalRepository.class);
    private final PhanQuyenToaService permissions = mock(PhanQuyenToaService.class);
    private final TrangThaiPhongService rooms = mock(TrangThaiPhongService.class);
    private final PublicPortalService service = new PublicPortalService(repository, permissions, rooms,
            Clock.fixed(Instant.parse("2026-11-04T00:00:00Z"), ZoneId.of("Asia/Ho_Chi_Minh")),
            mock(com.prj1.ccm.thongbao.ThongBaoService.class));
    private NguoiDung user(VaiTro role) { return new NguoiDung(3L, "User", "0900000003", "", role, TrangThaiNguoiDung.HOAT_DONG, 0, null); }

    @Test void listAndUpdateRejectAnonymousTenantWorkerAndAdministrator() {
        List<NguoiDung> users = new ArrayList<>(List.of(user(VaiTro.NGUOI_THUE), user(VaiTro.THO), user(VaiTro.QTHT)));
        users.add(null);
        for (NguoiDung user : users) {
            assertThatThrownBy(() -> service.layDanhSachLichHen(null, user)).isInstanceOf(ResponseStatusException.class);
            assertThatThrownBy(() -> service.capNhatTrangThaiLichHen(1L, "HUY", user)).isInstanceOf(ResponseStatusException.class);
        }
        verifyNoInteractions(repository);
    }

    @Test void crossBuildingUpdateCannotReachWriteAndListAlwaysPassesAccountScope() {
        when(repository.timToaNhaCuaLichHen(1L)).thenReturn(Optional.of(2L));
        doThrow(new ResponseStatusException(HttpStatus.FORBIDDEN)).when(permissions).layToaNhaNeuNhanVienDuocXem(user(VaiTro.QUAN_LY), 2L);
        assertThatThrownBy(() -> service.capNhatTrangThaiLichHen(1L, "HUY", user(VaiTro.QUAN_LY))).isInstanceOf(ResponseStatusException.class);
        verify(repository, never()).capNhatTrangThaiLichHen(anyLong(), anyString(), anyLong());
        service.layDanhSachLichHen(null, user(VaiTro.QUAN_LY));
        verify(repository).layDanhSachLichHen(null, 3L);
    }

    @Test void bookingRejectsRoomFromAnotherBuildingBeforeInsert() {
        when(repository.toaNhaDangCongKhai(1L, null)).thenReturn(true);
        when(repository.phongThuocToa(9L, 1L)).thenReturn(false);
        assertThatThrownBy(() -> service.datLichHen(new YeuCauDatLichHen("Khách mới", "0900000009", null, 9L, 1L, LocalDateTime.parse("2026-11-05T10:00:00"), null), null))
                .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("không thuộc");
        verify(repository, never()).luuLichHen(any());
    }

    @Test void publicReadsNeverWriteAndHourlyJobSynchronizesOnlyPublishedBuildings() {
        service.layDanhSachToaNha(null);
        service.layDanhSachPhong(1L, null, null, null, null, true, null);
        service.layChiTietPhong(5L, null);
        verifyNoInteractions(rooms);
        when(repository.layIdToaNhaDangDang()).thenReturn(List.of(1L, 3L));
        service.dongBoPhongToaDangDang();
        verify(rooms).dongBoTheoToaNhaId(1L, null);
        verify(rooms).dongBoTheoToaNhaId(3L, null);
        verifyNoMoreInteractions(rooms);
    }

    @Test void bookingOnUnpublishedBuildingIs404BeforeInsert() {
        when(repository.toaNhaDangCongKhai(1L, null)).thenReturn(false);
        assertThatThrownBy(() -> service.datLichHen(new YeuCauDatLichHen("Khách mới", "0900000009", null, null, 1L, LocalDateTime.parse("2026-11-05T10:00:00"), null), null))
                .isInstanceOfSatisfying(ResponseStatusException.class, e -> assertThat(e.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND));
        verify(repository, never()).luuLichHen(any());
    }
}
