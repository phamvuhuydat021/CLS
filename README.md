# AI in EMR — Trích Xuất Cận Lâm Sàng Từ Nhiều Hình Ảnh

Ứng dụng web hỗ trợ trích xuất nhanh dữ liệu từ nhiều hình ảnh phiếu xét nghiệm và chẩn đoán hình ảnh sang văn bản chuẩn Bệnh án điện tử (EMR) Việt Nam bằng **Gemini Interactions API**.

## Tính năng chính
- Tải lên nhiều ảnh cùng lúc, kéo thả, chụp camera hoặc dán trực tiếp từ clipboard (`Ctrl + V`).
- Trích xuất có cấu trúc 5 mục (tự động ẩn các chỉ số/mục không có dữ liệu):
  1. **Huyết học**: WBC, NEU (%Neu), Lympho (%Lym), Hb, Hct, PLT, TQ, TCK, INR, Fibrinogen.
  2. **Sinh hoá**: Gan - Protein - NH3, Ure - Creatinin, Glucose - Na - K - Cl - Ca, Tim mạch (troponin T, CKMB, CK, proBNP), CRP - PCT - Lactate, và Khí máu (`pH / PaCO2 / PaO2 / HCO3 (BE: ... Kali: ...)` không kèm đơn vị).
  3. **Chẩn đoán hình ảnh**: tách từng dòng riêng và tô đậm từng đề mục (`Xquang ngực/bụng`, `Siêu âm bụng`, `Siêu âm tim`, `Siêu âm khác`, `CT`, `MRI`).
  4. **Vi sinh**: tách từng dòng (`NS1`, `IgM/IgG Dengue`, `Influenza A/B`).
  5. **TPTNT** (Tổng phân tích nước tiểu): Glucose, Ceton, Bạch cầu, Nitrit, Hồng cầu, Protein.
- **In đậm màu đen chỉ phần số bất thường** (không in đậm đơn vị) ở Huyết học, Sinh hoá, Vi sinh, TPTNT và hỗ trợ sao chép giữ nguyên định dạng in đậm (`text/html`) để dán trực tiếp vào Word / EMR.
- **Phân tích kết quả** dạng gạch đầu dòng: Khí máu (tách 3 dòng: thiếu oxy/dư CO2, rối loạn nguyên phát, rối loạn bù trừ), Nhiễm trùng (tình trạng nhiễm trùng WBC/CRP/PCT, nhiễm trùng tiểu, viêm phổi, sốt xuất huyết), Thiếu máu, Đông máu, Tổn thương cơ quan (gan / thận / tim), Rối loạn điện giải (gom thành 1 mục với từng rối loạn 1 dòng) kèm trích xuất giá trị bất thường in đậm tên xét nghiệm + số.
- **Chế độ Public Web bảo mật** qua Cloudflare Pages (`_worker.js`) với `GEMINI_API_KEY` lưu trong biến môi trường Secret phía máy chủ.

## Triển khai lên Cloudflare Pages (kết nối GitHub)
1. Đưa các tệp `index.html`, `styles.css`, `app.js`, `_worker.js`, `wrangler.jsonc` lên repository GitHub.
2. Trên Cloudflare Dashboard -> **Workers & Pages** -> **Create** -> **Pages** -> **Connect to Git** -> chọn repository.
3. Build output directory để `/` (hoặc trống vì dùng tệp tĩnh gốc).
4. Vào **Settings -> Variables and Secrets** -> thêm Secret tên `GEMINI_API_KEY` rồi bấm **Retry deployment**.
