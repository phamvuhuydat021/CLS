/**
 * AI in EMR — Trích Xuất Cận Lâm Sàng Từ Nhiều Hình Ảnh
 * Sử dụng Gemini Interactions API (v1/interactions) với Structured JSON Schema
 * và bộ định dạng tất định (deterministic formatter) chuẩn bệnh án Việt Nam.
 */

const STORAGE_KEY_API = "ai_emr_gemini_api_key";
const STORAGE_KEY_MODEL = "ai_emr_gemini_model";
const STORAGE_KEY_MODE = "ai_emr_output_mode";

function labFieldSchema(description) {
  return {
    type: ["object", "null"],
    description,
    properties: {
      gia_tri: {
        type: "string",
        description: "Giá trị kết quả kèm đơn vị gốc hiển thị trong ảnh (trừ Khí máu)."
      },
      bat_thuong: {
        type: "boolean",
        description:
          "true nếu kết quả nằm ngoài khoảng tham chiếu trên phiếu (hoặc có ký hiệu H/L/*/in đậm/màu đỏ, hoặc dương tính với vi sinh); false nếu bình thường."
      }
    },
    required: ["gia_tri", "bat_thuong"]
  };
}

// JSON Schema bắt buộc Gemini trả về đúng các trường cận lâm sàng hoặc null
const CLINICAL_EXTRACTION_SCHEMA = {
  type: "object",
  properties: {
    huyet_hoc: {
      type: "object",
      description: "Các chỉ số xét nghiệm Huyết học & Đông máu kèm đơn vị gốc trong ảnh.",
      properties: {
        wbc: labFieldSchema("Bạch cầu (WBC) kèm đơn vị, ví dụ: '12.4 G/L'"),
        neu_abs: labFieldSchema("Số lượng tuyệt đối bạch cầu đa nhân trung tính (NEU#) kèm đơn vị"),
        neu_pct: labFieldSchema("Tỷ lệ phần trăm bạch cầu đa nhân trung tính (%NEU / NEU%), ví dụ: '74.2%'"),
        lym_abs: labFieldSchema("Số lượng tuyệt đối bạch cầu Lympho (LYM#) kèm đơn vị"),
        lym_pct: labFieldSchema("Tỷ lệ phần trăm bạch cầu Lympho (%LYM / LYM%), ví dụ: '14.5%'"),
        hb: labFieldSchema("Hemoglobin (Hb / HGB) kèm đơn vị, ví dụ: '132 g/L'"),
        hct: labFieldSchema("Hematocrit (Hct / HCT) kèm đơn vị, ví dụ: '39.5%'"),
        plt: labFieldSchema("Tiểu cầu (PLT) kèm đơn vị, ví dụ: '245 G/L'"),
        tq: labFieldSchema("Thời gian Prothrombin (TQ / PT giây hoặc PT%) kèm đơn vị"),
        tck: labFieldSchema("Thời gian thromboplastin từng phần hoạt hoá (TCK / aPTT) kèm đơn vị"),
        inr: labFieldSchema("Chỉ số INR"),
        fibrinogen: labFieldSchema("Fibrinogen kèm đơn vị, ví dụ: '3.4 g/L'")
      },
      required: [
        "wbc", "neu_abs", "neu_pct", "lym_abs", "lym_pct",
        "hb", "hct", "plt", "tq", "tck", "inr", "fibrinogen"
      ]
    },
    sinh_hoa: {
      type: "object",
      description: "Các chỉ số xét nghiệm Sinh hoá máu, Điện giải đồ & Khí máu.",
      properties: {
        ast: labFieldSchema("AST (GOT / SGOT) kèm đơn vị, ví dụ: '42 U/L'"),
        alt: labFieldSchema("ALT (GPT / SGPT) kèm đơn vị, ví dụ: '55 U/L'"),
        bilirubin_tp: labFieldSchema("Bilirubin toàn phần (Bilirubin TP / T-Bil) kèm đơn vị"),
        bilirubin_tt: labFieldSchema("Bilirubin trực tiếp (Bilirubin TT / D-Bil) kèm đơn vị"),
        albumin: labFieldSchema("Albumin máu kèm đơn vị"),
        protein: labFieldSchema("Protein toàn phần (Protein / TP) kèm đơn vị"),
        nh3: labFieldSchema("NH3 (Ammonia / Amoniac máu) kèm đơn vị"),
        ure: labFieldSchema("Ure máu (Urea / BUN) kèm đơn vị"),
        creatinin: labFieldSchema("Creatinin máu (Creatinine) kèm đơn vị"),
        glucose: labFieldSchema("Glucose máu (Đường huyết) kèm đơn vị, ví dụ: '6.8 mmol/L' hoặc '122 mg/dL'"),
        na: labFieldSchema("Natri (Na / Na+) máu kèm đơn vị, ví dụ: '138 mmol/L'"),
        k: labFieldSchema("Kali (K / K+) máu trên phiếu Sinh hoá/Điện giải đồ kèm đơn vị, ví dụ: '3.9 mmol/L'"),
        cl: labFieldSchema("Clo (Cl / Cl-) máu kèm đơn vị, ví dụ: '101 mmol/L'"),
        ca: labFieldSchema("Canxi (Ca / Calcium / Ca toàn phần hoặc Ca2+ ion hoá nếu có) kèm đơn vị"),
        troponin_t: labFieldSchema("Troponin T / hs-Troponin T kèm đơn vị"),
        ckmb: labFieldSchema("CK-MB (CKMB) kèm đơn vị"),
        ck: labFieldSchema("CK toàn phần (CPK / Creatine Kinase) kèm đơn vị"),
        probnp: labFieldSchema("NT-proBNP / proBNP kèm đơn vị"),
        crp: labFieldSchema("CRP / hs-CRP kèm đơn vị"),
        pct: labFieldSchema("Procalcitonin (PCT) kèm đơn vị"),
        lactate: labFieldSchema("Lactate máu (Acid Lactic) kèm đơn vị"),
        khi_mau: {
          type: ["object", "null"],
          description: "Thông số Khí máu (trả về null nếu không có phiếu khí máu trong ảnh). TẤT CẢ con số trong khí máu KHÔNG ghi đơn vị.",
          properties: {
            ph: { type: ["string", "null"], description: "Giá trị số pH (không đơn vị), ví dụ: '7.32'" },
            paco2: { type: ["string", "null"], description: "Giá trị số PaCO2 / pCO2 (không đơn vị), ví dụ: '28'" },
            pao2: { type: ["string", "null"], description: "Giá trị số PaO2 / pO2 (không đơn vị), ví dụ: '92'" },
            hco3: { type: ["string", "null"], description: "Giá trị số HCO3- / cHCO3- (không đơn vị), ví dụ: '14.2'" },
            be: { type: ["string", "null"], description: "Giá trị số BE / Base Excess giữ dấu +/- (không đơn vị), ví dụ: '-10.5'" },
            kali: { type: ["string", "null"], description: "Giá trị số Kali / K+ trên phiếu khí máu nếu có (không đơn vị), ví dụ: '3.8'" }
          },
          required: ["ph", "paco2", "pao2", "hco3", "be", "kali"]
        }
      },
      required: [
        "ast", "alt", "bilirubin_tp", "bilirubin_tt", "albumin", "protein", "nh3",
        "ure", "creatinin", "glucose", "na", "k", "cl", "ca",
        "troponin_t", "ckmb", "ck", "probnp", "crp", "pct", "lactate", "khi_mau"
      ]
    },
    chan_doan_hinh_anh: {
      type: "object",
      description: "Kết quả / Kết luận các cận lâm sàng Chẩn đoán hình ảnh.",
      properties: {
        sieu_am_bung: { type: ["string", "null"], description: "Kết luận và thông số chính của Siêu âm bụng (giữ nguyên đơn vị đo nếu có)" },
        sieu_am_tim: { type: ["string", "null"], description: "Kết luận và thông số chính của Siêu âm tim (ví dụ EF %, PAPs mmHg, kích thước/van tim...)" },
        sieu_am_khac: { type: ["string", "null"], description: "Kết luận của các siêu âm khác (màng phổi, mạch máu, tuyến giáp, phần mềm, sản phụ khoa...)" },
        xquang_ct_mri: {
          type: "array",
          description: "Danh sách từng kết quả Xquang, CT, MRI có trong ảnh (trả về mảng rỗng [] nếu không có). Ghi rõ loại kỹ thuật và vùng chụp.",
          items: {
            type: "object",
            properties: {
              loai_va_vung: {
                type: "string",
                description: "Ghi rõ kỹ thuật + vùng chụp theo chuẩn: 'Xquang ngực', 'Xquang bụng', 'CT sọ não', 'CT ngực', 'CT bụng', 'MRI sọ não', 'MRI cột sống', 'MRI ngực', 'MRI bụng'..."
              },
              ket_qua: {
                type: "string",
                description: "Kết luận / mô tả chính ngắn gọn (giữ nguyên đơn vị đo kích thước nếu có)"
              }
            },
            required: ["loai_va_vung", "ket_qua"]
          }
        }
      },
      required: ["sieu_am_bung", "sieu_am_tim", "sieu_am_khac", "xquang_ct_mri"]
    },
    vi_sinh: {
      type: "object",
      description: "Các kết quả xét nghiệm Vi sinh / Test nhanh truyền nhiễm (Dengue, Cúm).",
      properties: {
        ns1: labFieldSchema("Kết quả Dengue NS1 Ag (ví dụ: 'Dương tính' hoặc 'Âm tính'). Trả về null nếu không có."),
        igm_dengue: labFieldSchema("Kết quả Dengue IgM (ví dụ: 'Dương tính' hoặc 'Âm tính'). Trả về null nếu không có."),
        igg_dengue: labFieldSchema("Kết quả Dengue IgG (ví dụ: 'Dương tính' hoặc 'Âm tính'). Trả về null nếu không có."),
        influenza_a: labFieldSchema("Kết quả test nhanh cúm Influenza A (ví dụ: 'Dương tính' hoặc 'Âm tính'). Nếu phiếu ghi gộp 'Influenza A/B: Âm tính' thì điền 'Âm tính'. Trả về null nếu không có."),
        influenza_b: labFieldSchema("Kết quả test nhanh cúm Influenza B (ví dụ: 'Dương tính' hoặc 'Âm tính'). Nếu phiếu ghi gộp 'Influenza A/B: Âm tính' thì điền 'Âm tính'. Trả về null nếu không có.")
      },
      required: ["ns1", "igm_dengue", "igg_dengue", "influenza_a", "influenza_b"]
    },
    tptnt: {
      type: "object",
      description: "Tổng phân tích nước tiểu (TPTNT): Glucose, Ceton, Bạch cầu, Nitrit, Hồng cầu, Protein kèm đơn vị/kí hiệu gốc trên phiếu.",
      properties: {
        glucose: labFieldSchema("Glucose niệu (GLU / Glucose nước tiểu) kèm đơn vị/kí hiệu nếu có (vd: 'Âm tính', '14 mmol/L', '2+'). Trả về null nếu không có."),
        ceton: labFieldSchema("Ceton / Ketone niệu (KET / Ceton / Ketones) kèm đơn vị/kí hiệu nếu có. Trả về null nếu không có."),
        bach_cau: labFieldSchema("Bạch cầu niệu (LEU / Leukocytes / Bạch cầu) kèm đơn vị/kí hiệu nếu có (vd: '500 Leu/uL', '3+', 'Âm tính'). Trả về null nếu không có."),
        nitrit: labFieldSchema("Nitrit niệu (NIT / Nitrite) (vd: 'Dương tính', 'Âm tính'). Trả về null nếu không có."),
        hong_cau: labFieldSchema("Hồng cầu niệu (BLD / ERY / Erythrocytes / Blood / Hồng cầu) kèm đơn vị/kí hiệu nếu có. Trả về null nếu không có."),
        protein: labFieldSchema("Protein niệu (PRO / Protein nước tiểu) kèm đơn vị/kí hiệu nếu có (vd: '0.3 g/L', '1+', 'Âm tính'). Trả về null nếu không có.")
      },
      required: ["glucose", "ceton", "bach_cau", "nitrit", "hong_cau", "protein"]
    },
    phan_tich: {
      type: "object",
      description: "Phân tích kết quả ngắn gọn theo đúng 5 nhóm: Nhiễm trùng, Thiếu máu, Rối loạn đông máu, Tổn thương cơ quan (gan/thận/tim/hô hấp), Rối loạn điện giải. Trả về null (hoặc [] cho roi_loan_dien_giai) nếu nhóm nào hoàn toàn không có dữ liệu.",
      properties: {
        nhiem_trung: {
          type: ["string", "null"],
          description: "Đánh giá có nhiễm trùng hay không và trích giá trị WBC, Neu, CRP, PCT kèm đơn vị nếu có (ví dụ: 'Có dấu hiệu nhiễm trùng (WBC 13.6 G/L, Neu 78.7%, CRP 42.5 mg/L, PCT 0.68 ng/mL)' hoặc 'Chưa ghi nhận nhiễm trùng (WBC 6.8 G/L, Neu 58%, CRP 2.1 mg/L)'). Trả về null nếu không có WBC/Neu/CRP/PCT."
        },
        thieu_mau: {
          type: ["string", "null"],
          description: "Đánh giá có thiếu máu hay không, mức độ, nêu rõ Hb và Hct kèm đơn vị (ví dụ: 'Không thiếu máu (Hb 134 g/L, Hct 40.2%)' hoặc 'Thiếu máu mức độ vừa (Hb 88 g/L, Hct 27.4%)'). Trả về null nếu không có Hb và Hct."
        },
        roi_loan_dong_mau: {
          type: ["string", "null"],
          description: "Nêu giá trị PLT, TQ, TCK, INR, Fibrinogen kèm đơn vị (chỉ số nào có) và kết luận rối loạn đông máu kiểu gì (ví dụ: '(PLT 98 G/L, TQ 12.6 giây, TCK 31.4 giây, INR 1.04, Fibrinogen 3.6 g/L) => Giảm tiểu cầu đơn thuần, đông máu huyết tương bình thường'). Trả về null nếu không có PLT và các chỉ số đông máu."
        },
        ton_thuong_gan: {
          type: ["string", "null"],
          description: "Đánh giá tổn thương gan, nêu rõ AST, ALT, Bilirubin TP, Bilirubin TT kèm đơn vị nếu có (ví dụ: 'Tăng men gan nhẹ (AST 86 U/L, ALT 94 U/L, Bilirubin TP 17.4 µmol/L, Bilirubin TT 5.1 µmol/L)'). Trả về null nếu không có dữ liệu gan."
        },
        ton_thuong_than: {
          type: ["string", "null"],
          description: "Đánh giá tổn thương thận, nêu rõ Ure, Creatinin kèm đơn vị nếu có (ví dụ: 'Chức năng thận bình thường (Ure 6.9 mmol/L, Creatinin 96 µmol/L)' hoặc 'Tổn thương thận (Ure 14.2 mmol/L, Creatinin 186 µmol/L)'). Trả về null nếu không có Ure và Creatinin."
        },
        ton_thuong_tim: {
          type: ["string", "null"],
          description: "Đánh giá tổn thương tim, nêu rõ troponin T, CKMB, proBNP kèm đơn vị nếu có (ví dụ: 'Tăng dấu ấn suy tim (troponin T 12 ng/L, proBNP 420 pg/mL)'). Trả về null nếu không có dữ liệu tim."
        },
        ton_thuong_ho_hap: {
          type: ["string", "null"],
          description: "Đánh giá tổn thương hô hấp dựa vào tỷ số P/F (PaO2/FiO2; nếu có FiO2 trên phiếu thì tính P/F = PaO2/FiO2, nếu không ghi FiO2 thì dùng khí phòng FiO2 = 0.21 hoặc nhận định theo PaO2) => phân loại mức độ thiếu oxy (nhẹ/trung bình/nặng/không thiếu oxy; ví dụ: 'P/F 438 => Không giảm oxy máu' hoặc 'P/F 185 => Thiếu oxy máu mức độ trung bình'). Trả về null nếu không có PaO2/khí máu."
        },
        roi_loan_dien_giai: {
          type: "array",
          description: "Danh sách từng rối loạn điện giải kèm mức độ nhẹ/trung bình/nặng (ví dụ: ['Hạ Natri: Na 131 mmol/L — mức độ nhẹ', 'Tăng Kali: K 5.8 mmol/L — mức độ nhẹ']). Nếu tất cả bình thường trả về ['Điện giải đồ bình thường']. Nếu không có XN điện giải thì trả về [].",
          items: { type: "string" }
        }
      },
      required: [
        "nhiem_trung", "thieu_mau", "roi_loan_dong_mau",
        "ton_thuong_gan", "ton_thuong_than", "ton_thuong_tim", "ton_thuong_ho_hap",
        "roi_loan_dien_giai"
      ]
    }
  },
  required: ["huyet_hoc", "sinh_hoa", "chan_doan_hinh_anh", "vi_sinh", "tptnt", "phan_tich"]
};

const SYSTEM_INSTRUCTION = `Bạn là chuyên gia trích xuất dữ liệu cận lâm sàng y khoa Việt Nam từ hình ảnh phiếu xét nghiệm và phiếu chẩn đoán hình ảnh để đưa vào Bệnh án điện tử (EMR).

QUY TẮC BẮT BUỘC:
1. Tổng hợp dữ liệu từ TẤT CẢ các hình ảnh người dùng cung cấp.
2. CHỈ trích xuất kết quả thực tế của bệnh nhân. TUYỆT ĐỐI KHÔNG lấy cột "Khoảng tham chiếu / Trị số bình thường / Reference range".
3. Đánh dấu bất thường (bat_thuong):
   - Với từng chỉ số Huyết học, Sinh hoá, Vi sinh: đặt bat_thuong = true nếu giá trị nằm ngoài khoảng tham chiếu in trên phiếu (hoặc được đánh dấu H / High / L / Low / * / mũi tên / in đậm / tô màu đỏ), hoặc kết quả Vi sinh là Dương tính / Positive / Reactive / (+). Ngược lại đặt bat_thuong = false.
4. LUÔN LUÔN giữ nguyên ĐƠN VỊ gốc hiển thị trên hình ảnh đi kèm ngay sau con số trong gia_tri cho Huyết học và Sinh hoá thường quy (ví dụ: "12.5 G/L", "135 g/L", "39.8%", "12.4 giây", "92 µmol/L", "6.8 mmol/L", "138 mmol/L"). Không tự ý quy đổi đơn vị.
   NGOẠI LỆ DUY NHẤT — PHẦN KHÍ MÁU (khi_mau):
   - KHÔNG trích đơn vị cho các thông số khí máu (ph, paco2, pao2, hco3, be, kali chỉ ghi con số thuần tuý, ví dụ ph: "7.31", paco2: "28", pao2: "92", hco3: "14.2", be: "-10.8", kali: "3.8"). Nếu có PaO2 và FiO2 (hoặc khí phòng FiO2 0.21), tính P/F và đánh giá mức độ thiếu oxy vào phan_tich.ton_thuong_ho_hap.
5. KHÔNG lặp lại tên chỉ số bên trong giá trị (ví dụ trường wbc.gia_tri chỉ trả về "12.5 G/L", không trả về "WBC: 12.5 G/L").
6. Đối chiếu đúng tên viết tắt tương đương trên phiếu xét nghiệm Việt Nam:
   - Huyết học: WBC = Tổng số bạch cầu; NEU# = neu_abs; NEU% = neu_pct; LYM# = lym_abs; LYM% = lym_pct; Hb = HGB; Hct = HCT; PLT = Tiểu cầu; TQ = PT (giây, s); TCK = aPTT / APTT; INR = INR; Fibrinogen = Fib.
   - Sinh hoá: AST = GOT / SGOT; ALT = GPT / SGPT; Bilirubin TP = Bilirubin toàn phần / T-Bil; Bilirubin TT = Bilirubin trực tiếp / D-Bil; Protein = Protein toàn phần / TP; NH3 = Ammonia; Ure = Urea; Creatinin = Creatinine; Glucose = Đường huyết / Glu; Na = Natri / Na+; K = Kali / K+ (trên phiếu Sinh hoá/Điện giải đồ); Cl = Clo / Cl-; Ca = Canxi / Calcium / Ca toàn phần / Ca2+; troponin T = Troponin T / hs-Troponin T; CKMB = CK-MB; CK = CPK; proBNP = NT-proBNP / proBNP; CRP = CRP / hs-CRP; PCT = Procalcitonin; Lactate = Lactat / Acid lactic (nếu Lactate nằm trên phiếu khí máu vẫn điền vào lactate kèm đơn vị).
7. Chẩn đoán hình ảnh:
   - Siêu âm bụng, Siêu âm tim, Siêu âm khác: trích phần KẾT LUẬN ngắn gọn kèm các số đo quan trọng + đơn vị (như EF 62%, PAPs 28 mmHg...).
   - Xquang / CT / MRI (trường xquang_ct_mri): tách từng phiếu chụp thành phần tử riêng và ghi rõ loại kỹ thuật + vùng chụp ở loai_va_vung theo đúng mẫu:
     + X-quang: "Xquang ngực", "Xquang bụng" (hoặc vùng tương ứng, luôn dùng từ "Xquang").
     + CT-Scanner / CLVT: "CT sọ não", "CT ngực", "CT bụng" (hoặc vùng tương ứng).
     + MRI / CHT: "MRI sọ não", "MRI cột sống", "MRI ngực", "MRI bụng" (hoặc vùng tương ứng).
8. Vi sinh (vi_sinh):
   - Trích NS1 Ag (Dengue NS1), IgM Dengue, IgG Dengue, Influenza A, Influenza B (giữ rõ Dương tính / Âm tính như trên phiếu; nếu phiếu ghi gộp "Influenza A/B: Âm tính" thì điền "Âm tính" cho cả influenza_a và influenza_b).
9. Tổng phân tích nước tiểu (tptnt):
   - Trích từ phiếu Tổng phân tích nước tiểu (TPTNT / 10 thông số nước tiểu): Glucose (GLU), Ceton (KET / Ketone), Bạch cầu (LEU / Leukocytes), Nitrit (NIT), Hồng cầu (BLD / ERY / Blood), Protein (PRO). Giữ nguyên giá trị + đơn vị/dấu `+` trên phiếu (ví dụ "Âm tính", "Negative", "500 Leu/uL", "2+", "0.3 g/L"). Đặt bat_thuong = true nếu dương tính, có dấu `+`, Trace/Vết, hoặc > 0 / ngoài ngưỡng bình thường.
10. Phân tích kết quả (phan_tich): dựa trên đúng các số liệu đã trích xuất được từ hình ảnh, đưa ra kết luận ngắn gọn theo đúng 5 nhóm sau:
   - nhiem_trung: Có nhiễm trùng hay không, nêu giá trị các chỉ số có trong ảnh (WBC ..., Neu ..., CRP ..., PCT ... kèm đơn vị). Trả về null nếu không có WBC/Neu/CRP/PCT.
   - thieu_mau: Có thiếu máu hay không và mức độ, nêu rõ (Hb ..., Hct ... kèm đơn vị). Trả về null nếu không có Hb và Hct.
   - roi_loan_dong_mau: Nêu các chỉ số có trong ảnh (PLT ..., TQ ..., TCK ..., INR ..., Fibrinogen ... kèm đơn vị) => kết luận rối loạn đông máu kiểu gì (giảm tiểu cầu, rối loạn đường nội sinh/ngoại sinh/toàn bộ, tăng/giảm fibrinogen, nghi DIC, hoặc đông máu bình thường). Trả về null nếu không có dữ liệu.
   - Tổn thương cơ quan (4 trường con; trả về null cho cơ quan nào không có xét nghiệm tương ứng):
     + ton_thuong_gan: Nêu (AST ..., ALT ..., Bilirubin TP ..., Bilirubin TT ... kèm đơn vị) => nhận định tổn thương gan.
     + ton_thuong_than: Nêu (Ure ..., Creatinin ... kèm đơn vị) => nhận định tổn thương thận.
     + ton_thuong_tim: Nêu (troponin T ..., CKMB ..., proBNP ... kèm đơn vị) => nhận định tổn thương tim.
     + ton_thuong_ho_hap: Tính P/F = PaO2 / FiO2 (nếu phiếu không ghi FiO2 nhưng ghi khí phòng thì dùng 0.21; nếu không rõ FiO2 thì nêu PaO2 và ước tính P/F nếu hợp lý) => phân loại mức độ thiếu oxy (P/F > 300: không giảm oxy máu; 200 < P/F <= 300: thiếu oxy mức độ nhẹ; 100 < P/F <= 200: thiếu oxy mức độ trung bình; P/F <= 100: thiếu oxy mức độ nặng).
   - roi_loan_dien_giai: Mảng chuỗi, tách MỖI rối loạn điện giải thành 1 dòng riêng theo mẫu "Hạ/Tăng Natri: <giá trị> — mức độ nhẹ/trung bình/nặng", "Hạ/Tăng Kali: <giá trị> — mức độ nhẹ/trung bình/nặng" (Natri nhẹ 130-134 hoặc 146-149, trung bình 125-129 hoặc 150-159, nặng <125 hoặc >=160 mmol/L; Kali nhẹ 3.0-3.4 hoặc 5.1-5.9, trung bình 2.5-2.9 hoặc 6.0-6.4, nặng <2.5 hoặc >=6.5 mmol/L). Nếu bình thường trả về ["Điện giải đồ bình thường"]. Nếu không có XN điện giải trả về [].
11. Nếu bất kỳ chỉ số hoặc mục nào KHÔNG xuất hiện trong các hình ảnh, BẮT BUỘC trả về null (hoặc [] cho xquang_ct_mri, roi_loan_dien_giai). Tuyệt đối không bịa số liệu, không trả về "Không có" hay "N/A".`;

// State
const state = {
  images: [], // { id, name, dataUrl, base64, mimeType, width, height }
  lastExtractedJson: null,
  lastFormatted: null,
  lightboxIndex: 0,
  isExtracting: false,
  serverProxyAvailable: false,
  serverKeyConfigured: false
};

// DOM Elements
const els = {
  toggleSettingsBtn: document.getElementById("toggleSettingsBtn"),
  settingsBtnLabel: document.getElementById("settingsBtnLabel"),
  settingsPanel: document.getElementById("settingsPanel"),
  apiKeyInput: document.getElementById("apiKeyInput"),
  apiKeyLabelText: document.getElementById("apiKeyLabelText"),
  apiKeyHintText: document.getElementById("apiKeyHintText"),
  apiKeyStatusDot: document.getElementById("apiKeyStatusDot"),
  toggleKeyVisibilityBtn: document.getElementById("toggleKeyVisibilityBtn"),
  saveApiKeyBtn: document.getElementById("saveApiKeyBtn"),
  modelSelect: document.getElementById("modelSelect"),

  dropzone: document.getElementById("dropzone"),
  fileInput: document.getElementById("fileInput"),
  cameraInput: document.getElementById("cameraInput"),
  browseFilesBtn: document.getElementById("browseFilesBtn"),
  cameraBtn: document.getElementById("cameraBtn"),
  loadSampleBtn: document.getElementById("loadSampleBtn"),
  clearImagesBtn: document.getElementById("clearImagesBtn"),

  galleryContainer: document.getElementById("galleryContainer"),
  imageCountLabel: document.getElementById("imageCountLabel"),
  imageGrid: document.getElementById("imageGrid"),

  extractBtn: document.getElementById("extractBtn"),
  extractIcon: document.getElementById("extractIcon"),
  extractSpinner: document.getElementById("extractSpinner"),
  extractBtnText: document.getElementById("extractBtnText"),

  outputModeSelect: document.getElementById("outputModeSelect"),
  headingStyleSelect: document.getElementById("headingStyleSelect"),
  bulletStyleSelect: document.getElementById("bulletStyleSelect"),
  previewDemoOutputBtn: document.getElementById("previewDemoOutputBtn"),
  copyBtn: document.getElementById("copyBtn"),
  copyBtnText: document.getElementById("copyBtnText"),
  downloadTxtBtn: document.getElementById("downloadTxtBtn"),

  alertBox: document.getElementById("alertBox"),
  statsBar: document.getElementById("statsBar"),
  statDetected: document.getElementById("statDetected"),
  statAbnormal: document.getElementById("statAbnormal"),
  statTime: document.getElementById("statTime"),
  statTokens: document.getElementById("statTokens"),

  richEditorWrapper: document.getElementById("richEditorWrapper"),
  outputRichEditor: document.getElementById("outputRichEditor"),
  plainEditorWrapper: document.getElementById("plainEditorWrapper"),
  outputTextarea: document.getElementById("outputTextarea"),
  analysisContainer: document.getElementById("analysisContainer"),
  analysisContent: document.getElementById("analysisContent"),
  copyAnalysisBtn: document.getElementById("copyAnalysisBtn"),
  copyAnalysisBtnText: document.getElementById("copyAnalysisBtnText"),

  lightboxModal: document.getElementById("lightboxModal"),
  lightboxBackdrop: document.getElementById("lightboxBackdrop"),
  lightboxTitle: document.getElementById("lightboxTitle"),
  lightboxImg: document.getElementById("lightboxImg"),
  prevImgBtn: document.getElementById("prevImgBtn"),
  nextImgBtn: document.getElementById("nextImgBtn"),
  closeLightboxBtn: document.getElementById("closeLightboxBtn"),

  toast: document.getElementById("toast")
};

// Initialization
async function init() {
  const savedKey = localStorage.getItem(STORAGE_KEY_API) || "";
  const savedModel = localStorage.getItem(STORAGE_KEY_MODEL) || "gemini-3.5-flash-lite";
  const savedMode = localStorage.getItem(STORAGE_KEY_MODE) || "rich";

  els.apiKeyInput.value = savedKey;
  if ([...els.modelSelect.options].some((o) => o.value === savedModel)) {
    els.modelSelect.value = savedModel;
  } else {
    els.modelSelect.value = "gemini-3.5-flash-lite";
    localStorage.setItem(STORAGE_KEY_MODEL, "gemini-3.5-flash-lite");
  }
  if ([...els.outputModeSelect.options].some((o) => o.value === savedMode)) {
    els.outputModeSelect.value = savedMode;
  }

  syncEditorModeVisibility();
  bindEvents();
  await detectServerBackend(savedKey);
}

async function detectServerBackend(savedKey) {
  if (window.location.protocol === "http:" || window.location.protocol === "https:") {
    try {
      const resp = await fetch("/api/config", { cache: "no-store" });
      if (resp.ok) {
        const cfg = await resp.json();
        state.serverProxyAvailable = true;
        state.serverKeyConfigured = Boolean(cfg?.serverKeyConfigured);
      }
    } catch {
      state.serverProxyAvailable = false;
      state.serverKeyConfigured = false;
    }
  }

  updateApiKeyStatus(savedKey);

  if (state.serverKeyConfigured) {
    els.settingsPanel.hidden = true;
    els.settingsBtnLabel.textContent = "Tuỳ chọn AI (Sẵn sàng)";
    els.apiKeyLabelText.textContent = "API Key cá nhân (Không bắt buộc — Đã có sẵn AI hệ thống)";
    els.apiKeyInput.placeholder = "Để trống để dùng AI tích hợp sẵn của trang web...";
    els.apiKeyHintText.textContent = "Hệ thống đã tích hợp sẵn API Key bảo mật trên máy chủ. Bạn có thể sử dụng ngay.";
  } else if (state.serverProxyAvailable && !savedKey) {
    els.settingsPanel.hidden = false;
    els.settingsBtnLabel.textContent = "Cấu hình AI";
    els.apiKeyLabelText.textContent = "Gemini API Key (Hoặc cài GEMINI_API_KEY trên Cloudflare)";
    els.apiKeyInput.placeholder = "Nhập tạm API Key hoặc cấu hình biến GEMINI_API_KEY trên Cloudflare...";
    els.apiKeyHintText.textContent = "Mẹo cho Admin: Thêm biến môi trường GEMINI_API_KEY trong Cloudflare -> Settings -> Variables and Secrets để mọi người dùng không cần nhập key.";
  } else if (!savedKey) {
    els.settingsPanel.hidden = false;
    els.settingsBtnLabel.textContent = "Cấu hình API Key";
    els.apiKeyLabelText.textContent = "Gemini API Key (Chế độ chạy file nội bộ)";
    els.apiKeyInput.placeholder = "Nhập Gemini API Key (AIza...)";
    els.apiKeyHintText.textContent = "Đang mở trực tiếp từ ổ đĩa máy tính nên cần nhập API Key lưu trên trình duyệt.";
  } else {
    els.settingsPanel.hidden = true;
  }
}

function updateApiKeyStatus(key) {
  const hasLocalKey = Boolean(key && key.trim().length > 10);
  const isReady = state.serverKeyConfigured || hasLocalKey;
  els.apiKeyStatusDot.className = `status-dot ${isReady ? "status-ready" : "status-missing"}`;
}

function showToast(msg) {
  els.toast.textContent = msg;
  els.toast.hidden = false;
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    els.toast.hidden = true;
  }, 2600);
}

function showAlert(msg, type = "error") {
  if (!msg) {
    els.alertBox.hidden = true;
    els.alertBox.textContent = "";
    return;
  }
  els.alertBox.className = `alert alert-${type}`;
  els.alertBox.textContent = msg;
  els.alertBox.hidden = false;
}

function syncEditorModeVisibility() {
  const mode = els.outputModeSelect.value;
  const isRich = mode === "rich";
  els.richEditorWrapper.hidden = !isRich;
  els.plainEditorWrapper.hidden = isRich;
}

function updateActionButtonsEnabled() {
  const isRich = els.outputModeSelect.value === "rich";
  const hasContent = isRich
    ? els.outputRichEditor.innerText.trim().length > 0
    : els.outputTextarea.value.trim().length > 0;
  els.copyBtn.disabled = !hasContent;
  els.downloadTxtBtn.disabled = !hasContent;
}

// Event Bindings
function bindEvents() {
  els.toggleSettingsBtn.addEventListener("click", () => {
    els.settingsPanel.hidden = !els.settingsPanel.hidden;
  });

  els.toggleKeyVisibilityBtn.addEventListener("click", () => {
    els.apiKeyInput.type = els.apiKeyInput.type === "password" ? "text" : "password";
  });

  els.saveApiKeyBtn.addEventListener("click", () => {
    const key = els.apiKeyInput.value.trim();
    localStorage.setItem(STORAGE_KEY_API, key);
    updateApiKeyStatus(key);
    if (key) {
      showToast("Đã lưu Gemini API Key trên trình duyệt.");
      showAlert("");
    } else {
      showToast("Đã xoá Gemini API Key.");
    }
  });

  els.apiKeyInput.addEventListener("input", () => {
    const key = els.apiKeyInput.value.trim();
    localStorage.setItem(STORAGE_KEY_API, key);
    updateApiKeyStatus(key);
  });

  els.modelSelect.addEventListener("change", () => {
    localStorage.setItem(STORAGE_KEY_MODEL, els.modelSelect.value);
  });

  // File Browse & Dropzone
  els.browseFilesBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    els.fileInput.click();
  });

  els.cameraBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    els.cameraInput.click();
  });

  els.dropzone.addEventListener("click", (e) => {
    if (e.target.closest("button")) return;
    els.fileInput.click();
  });

  els.dropzone.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      els.fileInput.click();
    }
  });

  els.fileInput.addEventListener("change", async (e) => {
    await addFiles(e.target.files);
    els.fileInput.value = "";
  });

  els.cameraInput.addEventListener("change", async (e) => {
    await addFiles(e.target.files);
    els.cameraInput.value = "";
  });

  // Drag & Drop
  ["dragenter", "dragover"].forEach((evt) => {
    els.dropzone.addEventListener(evt, (e) => {
      e.preventDefault();
      els.dropzone.classList.add("dragover");
    });
  });

  ["dragleave", "drop"].forEach((evt) => {
    els.dropzone.addEventListener(evt, (e) => {
      e.preventDefault();
      els.dropzone.classList.remove("dragover");
    });
  });

  els.dropzone.addEventListener("drop", async (e) => {
    if (e.dataTransfer?.files?.length) {
      await addFiles(e.dataTransfer.files);
    }
  });

  // Global Paste (Ctrl + V)
  window.addEventListener("paste", async (e) => {
    if (e.target === els.apiKeyInput || e.target === els.outputTextarea || els.outputRichEditor.contains(e.target)) {
      return;
    }
    const items = e.clipboardData?.items || [];
    const imageFiles = [];
    for (const item of items) {
      if (item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (file) imageFiles.push(file);
      }
    }
    if (imageFiles.length > 0) {
      e.preventDefault();
      await addFiles(imageFiles);
      showToast(`Đã dán ${imageFiles.length} ảnh từ Clipboard.`);
    }
  });

  els.clearImagesBtn.addEventListener("click", () => {
    state.images = [];
    renderGallery();
  });

  els.loadSampleBtn.addEventListener("click", async () => {
    await generateSampleMedicalImages();
  });

  // Preview Demo Output Format
  els.previewDemoOutputBtn.addEventListener("click", () => {
    const sampleData = {
      huyet_hoc: {
        wbc: { gia_tri: "13.6 G/L", bat_thuong: true },
        neu_abs: { gia_tri: "10.7 G/L", bat_thuong: true },
        neu_pct: { gia_tri: "78.7%", bat_thuong: true },
        lym_abs: { gia_tri: "1.8 G/L", bat_thuong: false },
        lym_pct: { gia_tri: "13.2%", bat_thuong: true },
        hb: { gia_tri: "134 g/L", bat_thuong: false },
        hct: { gia_tri: "40.2%", bat_thuong: false },
        plt: { gia_tri: "98 G/L", bat_thuong: true },
        tq: { gia_tri: "12.6 giây", bat_thuong: false },
        tck: { gia_tri: "31.4 giây", bat_thuong: false },
        inr: { gia_tri: "1.04", bat_thuong: false },
        fibrinogen: { gia_tri: "3.6 g/L", bat_thuong: false }
      },
      sinh_hoa: {
        ast: { gia_tri: "86 U/L", bat_thuong: true },
        alt: { gia_tri: "94 U/L", bat_thuong: true },
        bilirubin_tp: { gia_tri: "17.4 µmol/L", bat_thuong: false },
        bilirubin_tt: { gia_tri: "5.1 µmol/L", bat_thuong: false },
        albumin: { gia_tri: "37.5 g/L", bat_thuong: false },
        protein: { gia_tri: "69 g/L", bat_thuong: false },
        nh3: null,
        ure: { gia_tri: "6.9 mmol/L", bat_thuong: false },
        creatinin: { gia_tri: "96 µmol/L", bat_thuong: false },
        glucose: { gia_tri: "11.4 mmol/L", bat_thuong: true },
        na: { gia_tri: "131 mmol/L", bat_thuong: true },
        k: { gia_tri: "3.8 mmol/L", bat_thuong: false },
        cl: { gia_tri: "96 mmol/L", bat_thuong: true },
        ca: { gia_tri: "2.24 mmol/L", bat_thuong: false },
        troponin_t: { gia_tri: "12 ng/L", bat_thuong: false },
        ckmb: null,
        ck: null,
        probnp: { gia_tri: "420 pg/mL", bat_thuong: true },
        crp: { gia_tri: "42.5 mg/L", bat_thuong: true },
        pct: { gia_tri: "0.68 ng/mL", bat_thuong: true },
        lactate: { gia_tri: "2.6 mmol/L", bat_thuong: true },
        khi_mau: {
          ph: "7.31",
          paco2: "28",
          pao2: "92",
          hco3: "14.2",
          be: "-10.8",
          kali: "3.8"
        }
      },
      chan_doan_hinh_anh: {
        sieu_am_bung: "Gan nhiễm mỡ độ I, dịch ổ bụng lượng ít vùng hạ vị.",
        sieu_am_tim: "Chức năng tâm thu thất trái bảo tồn, EF 61%, PAPs 26 mmHg.",
        sieu_am_khac: "Siêu âm màng phổi phải có lớp dịch dày 12 mm.",
        xquang_ct_mri: [
          {
            loai_va_vung: "Xquang ngực",
            ket_qua: "Bóng tim không to, mờ không đồng nhất đáy phổi phải."
          },
          {
            loai_va_vung: "CT sọ não",
            ket_qua: "Chưa ghi nhận tổn thương xuất huyết hay nhồi máu nhu mô não."
          },
          {
            loai_va_vung: "MRI cột sống",
            ket_qua: "Thoát vị đĩa đệm L4-L5 nhẹ, không chèn ép tuỷ."
          }
        ]
      },
      vi_sinh: {
        ns1: { gia_tri: "Dương tính", bat_thuong: true },
        igm_dengue: { gia_tri: "Dương tính", bat_thuong: true },
        igg_dengue: { gia_tri: "Âm tính", bat_thuong: false },
        influenza_a: { gia_tri: "Âm tính", bat_thuong: false },
        influenza_b: { gia_tri: "Âm tính", bat_thuong: false }
      },
      tptnt: {
        glucose: { gia_tri: "14 mmol/L", bat_thuong: true },
        ceton: { gia_tri: "Âm tính", bat_thuong: false },
        bach_cau: { gia_tri: "500 Leu/uL", bat_thuong: true },
        nitrit: { gia_tri: "Dương tính", bat_thuong: true },
        hong_cau: { gia_tri: "25 Ery/uL", bat_thuong: true },
        protein: { gia_tri: "Âm tính", bat_thuong: false }
      },
      phan_tich: {
        nhiem_trung: "Có dấu hiệu nhiễm trùng (WBC 13.6 G/L, Neu 78.7%, CRP 42.5 mg/L, PCT 0.68 ng/mL).",
        thieu_mau: "Không thiếu máu (Hb 134 g/L, Hct 40.2%).",
        roi_loan_dong_mau: "(PLT 98 G/L, TQ 12.6 giây, TCK 31.4 giây, INR 1.04, Fibrinogen 3.6 g/L) => Giảm tiểu cầu đơn thuần, đông máu huyết tương bình thường.",
        ton_thuong_gan: "Tổn thương gan nhẹ (AST 86 U/L, ALT 94 U/L, Bilirubin TP 17.4 µmol/L, Bilirubin TT 5.1 µmol/L).",
        ton_thuong_than: "Chức năng thận bình thường (Ure 6.9 mmol/L, Creatinin 96 µmol/L).",
        ton_thuong_tim: "Tăng proBNP 420 pg/mL, troponin T bình thường (troponin T 12 ng/L).",
        ton_thuong_ho_hap: "P/F 245 => Thiếu oxy máu mức độ nhẹ.",
        roi_loan_dien_giai: [
          "Hạ Natri: Na 131 mmol/L — mức độ nhẹ",
          "Hạ Clo: Cl 96 mmol/L — mức độ nhẹ"
        ]
      }
    };

    state.lastExtractedJson = sampleData;
    const formatted = applyFormattedOutput();
    els.statsBar.hidden = false;
    els.statDetected.textContent = `Mẫu minh hoạ: ${formatted.fieldCount} thông số / ${formatted.sectionCount} mục`;
    els.statAbnormal.hidden = formatted.abnormalCount === 0;
    els.statAbnormal.textContent = `${formatted.abnormalCount} chỉ số bất thường (tô đậm)`;
    els.statTime.textContent = "0.0s";
    els.statTokens.textContent = "Mẫu minh hoạ";
    showToast("Đã hiển thị định dạng đầu ra mẫu.");
  });

  // Format style & output mode toggles
  els.outputModeSelect.addEventListener("change", () => {
    localStorage.setItem(STORAGE_KEY_MODE, els.outputModeSelect.value);
    syncEditorModeVisibility();
    if (state.lastExtractedJson) {
      applyFormattedOutput();
    } else {
      updateActionButtonsEnabled();
    }
  });

  els.headingStyleSelect.addEventListener("change", () => {
    if (state.lastExtractedJson) applyFormattedOutput();
  });

  els.bulletStyleSelect.addEventListener("change", () => {
    if (state.lastExtractedJson) applyFormattedOutput();
  });

  els.outputTextarea.addEventListener("input", updateActionButtonsEnabled);
  els.outputRichEditor.addEventListener("input", updateActionButtonsEnabled);

  // Extract
  els.extractBtn.addEventListener("click", runExtraction);

  // Copy (supports Rich Text HTML + Plain Text when in Rich Mode!)
  els.copyBtn.addEventListener("click", copyCurrentOutput);
  els.copyAnalysisBtn.addEventListener("click", copyAnalysisOutput);

  els.downloadTxtBtn.addEventListener("click", () => {
    const mode = els.outputModeSelect.value;
    const text =
      mode === "rich"
        ? state.lastFormatted?.plainText || els.outputRichEditor.innerText
        : els.outputTextarea.value;
    if (!text.trim()) return;
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
    a.href = url;
    a.download = `can-lam-sang-${stamp}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  });

  // Lightbox
  els.closeLightboxBtn.addEventListener("click", closeLightbox);
  els.lightboxBackdrop.addEventListener("click", closeLightbox);
  els.prevImgBtn.addEventListener("click", () => navigateLightbox(-1));
  els.nextImgBtn.addEventListener("click", () => navigateLightbox(1));

  window.addEventListener("keydown", (e) => {
    if (!els.lightboxModal.hidden) {
      if (e.key === "Escape") closeLightbox();
      if (e.key === "ArrowLeft") navigateLightbox(-1);
      if (e.key === "ArrowRight") navigateLightbox(1);
    } else if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      if (!els.extractBtn.disabled && !state.isExtracting) {
        runExtraction();
      }
    }
  });
}

async function copyCurrentOutput() {
  const mode = els.outputModeSelect.value;
  if (mode === "rich") {
    const rawText = els.outputRichEditor.innerText.trim();
    if (!rawText) return;
    const cleanHtml = buildClipboardHtmlFromRichEditor(els.outputRichEditor);

    try {
      if (navigator.clipboard && typeof ClipboardItem !== "undefined") {
        const htmlBlob = new Blob([cleanHtml], { type: "text/html" });
        const textBlob = new Blob([rawText], { type: "text/plain" });
        await navigator.clipboard.write([
          new ClipboardItem({
            "text/html": htmlBlob,
            "text/plain": textBlob
          })
        ]);
      } else {
        copyRichSelectionFallback(els.outputRichEditor);
      }
      els.copyBtnText.textContent = "Đã sao chép!";
      showToast("Đã sao chép kèm định dạng tô đậm (dán vào Word / EMR).");
      setTimeout(() => {
        els.copyBtnText.textContent = "Sao chép";
      }, 1800);
      return;
    } catch {
      if (copyRichSelectionFallback(els.outputRichEditor)) {
        els.copyBtnText.textContent = "Đã sao chép!";
        showToast("Đã sao chép định dạng tô đậm.");
        setTimeout(() => {
          els.copyBtnText.textContent = "Sao chép";
        }, 1800);
        return;
      }
    }
  }

  const text = mode === "rich" ? els.outputRichEditor.innerText : els.outputTextarea.value;
  if (!text.trim()) return;
  try {
    await navigator.clipboard.writeText(text);
    els.copyBtnText.textContent = "Đã sao chép!";
    showToast("Đã sao chép văn bản vào Clipboard.");
    setTimeout(() => {
      els.copyBtnText.textContent = "Sao chép";
    }, 1800);
  } catch {
    els.outputTextarea.select();
    document.execCommand("copy");
    showToast("Đã sao chép văn bản.");
  }
}

function buildClipboardHtmlFromRichEditor(container) {
  const clone = container.cloneNode(true);
  clone.querySelectorAll("strong").forEach((el) => {
    el.removeAttribute("class");
  });
  clone.querySelectorAll("div, p").forEach((el) => {
    el.removeAttribute("class");
  });
  return `<div style="font-family: Arial, 'Be Vietnam Pro', sans-serif; font-size: 11pt; line-height: 1.5;">${clone.innerHTML}</div>`;
}

function copyRichSelectionFallback(element) {
  const selection = window.getSelection();
  if (!selection) return false;
  const range = document.createRange();
  range.selectNodeContents(element);
  selection.removeAllRanges();
  selection.addRange(range);
  const ok = document.execCommand("copy");
  selection.removeAllRanges();
  return ok;
}

// Image Processing & Optimization (keeps sharp OCR resolution up to 2400px while preventing 20MB payload overflow)
async function addFiles(fileList) {
  const files = Array.from(fileList).filter((f) => f.type.startsWith("image/"));
  if (!files.length) {
    showAlert("Vui lòng chọn định dạng tệp hình ảnh (JPG, PNG, WEBP...).", "warning");
    return;
  }
  showAlert("");

  for (const file of files) {
    try {
      const processed = await prepareImageForOcr(file);
      state.images.push(processed);
    } catch (err) {
      console.error("Không đọc được ảnh:", file.name, err);
    }
  }
  renderGallery();
}

function prepareImageForOcr(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("FileReader error"));
    reader.onload = () => {
      const dataUrl = reader.result;
      const img = new Image();
      img.onerror = () => reject(new Error("Image decode error"));
      img.onload = () => {
        const MAX_DIM = 2400;
        let { width, height } = img;
        let finalDataUrl = dataUrl;
        let mimeType = file.type || "image/jpeg";

        if (width > MAX_DIM || height > MAX_DIM || file.size > 3.5 * 1024 * 1024) {
          const scale = Math.min(1, MAX_DIM / Math.max(width, height));
          width = Math.round(width * scale);
          height = Math.round(height * scale);
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          mimeType = "image/jpeg";
          finalDataUrl = canvas.toDataURL("image/jpeg", 0.92);
        }

        const base64 = finalDataUrl.split(",")[1];
        resolve({
          id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
          name: file.name || `anh-${state.images.length + 1}.jpg`,
          dataUrl: finalDataUrl,
          base64,
          mimeType,
          width,
          height
        });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

function renderGallery() {
  const count = state.images.length;
  els.galleryContainer.hidden = count === 0;
  els.clearImagesBtn.hidden = count === 0;
  els.extractBtn.disabled = count === 0 || state.isExtracting;
  els.imageCountLabel.textContent = `${count} ảnh đã chọn`;

  els.imageGrid.innerHTML = "";
  state.images.forEach((imgObj, idx) => {
    const item = document.createElement("div");
    item.className = "image-item";
    item.title = `${imgObj.name} (${imgObj.width}×${imgObj.height}) — Nhấn để phóng to`;

    const thumb = document.createElement("img");
    thumb.src = imgObj.dataUrl;
    thumb.alt = imgObj.name;

    const badge = document.createElement("span");
    badge.className = "image-index";
    badge.textContent = `#${idx + 1}`;

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "image-remove-btn";
    removeBtn.innerHTML = "&times;";
    removeBtn.title = "Xoá ảnh này";
    removeBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      state.images.splice(idx, 1);
      renderGallery();
    });

    const caption = document.createElement("div");
    caption.className = "image-caption";
    caption.textContent = imgObj.name;

    item.addEventListener("click", () => openLightbox(idx));

    item.append(thumb, badge, removeBtn, caption);
    els.imageGrid.appendChild(item);
  });
}

function openLightbox(index) {
  if (!state.images.length) return;
  state.lightboxIndex = index;
  updateLightboxView();
  els.lightboxModal.hidden = false;
}

function closeLightbox() {
  els.lightboxModal.hidden = true;
}

function navigateLightbox(delta) {
  const len = state.images.length;
  if (!len) return;
  state.lightboxIndex = (state.lightboxIndex + delta + len) % len;
  updateLightboxView();
}

function updateLightboxView() {
  const imgObj = state.images[state.lightboxIndex];
  if (!imgObj) return;
  els.lightboxTitle.textContent = `Ảnh ${state.lightboxIndex + 1}/${state.images.length}: ${imgObj.name}`;
  els.lightboxImg.src = imgObj.dataUrl;
  els.prevImgBtn.disabled = state.images.length <= 1;
  els.nextImgBtn.disabled = state.images.length <= 1;
}

// Call Serverless Backend (/api/extract) on Public Web, or Direct Gemini API when running locally via file://
async function runExtraction() {
  const customApiKey = els.apiKeyInput.value.trim();

  if (!state.serverKeyConfigured && !customApiKey) {
    els.settingsPanel.hidden = false;
    els.apiKeyInput.focus();
    const msg = state.serverProxyAvailable
      ? "Quản trị viên chưa thêm biến môi trường GEMINI_API_KEY trên Cloudflare (Settings -> Variables and Secrets), hoặc bạn có thể nhập tạm API Key ở khung phía trên."
      : "Vui lòng nhập Gemini API Key ở mục Cấu hình phía trên trước khi trích xuất.";
    showAlert(msg, "warning");
    return;
  }

  if (!state.images.length) {
    showAlert("Vui lòng tải lên ít nhất 1 hình ảnh.", "warning");
    return;
  }

  showAlert("");
  setExtractingState(true);
  const startTime = performance.now();

  try {
    const model = els.modelSelect.value || "gemini-3.5-flash-lite";
    const inputParts = [
      {
        type: "text",
        text: `Hãy đọc kỹ toàn bộ ${state.images.length} hình ảnh cận lâm sàng đính kèm và trích xuất chính xác các chỉ số, đánh dấu bất thường (bat_thuong), đơn vị gốc trên ảnh theo schema JSON.`
      },
      ...state.images.map((img) => ({
        type: "image",
        data: img.base64,
        mime_type: img.mimeType,
        resolution: "high"
      }))
    ];

    const payload = {
      model,
      system_instruction: SYSTEM_INSTRUCTION,
      input: inputParts,
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: CLINICAL_EXTRACTION_SCHEMA
      }
    };

    let response;
    let usedModel = model;
    if (state.serverProxyAvailable) {
      const headers = { "Content-Type": "application/json" };
      if (customApiKey) {
        headers["x-custom-api-key"] = customApiKey;
      }
      response = await fetch("/api/extract", {
        method: "POST",
        headers,
        body: JSON.stringify(payload)
      });
      usedModel = response.headers.get("X-Used-Model") || model;
    } else {
      const directResult = await fetchDirectGeminiWithFallback(payload, customApiKey);
      response = directResult.response;
      usedModel = directResult.usedModel;
    }

    const resultJson = await response.json();
    if (!response.ok) {
      const rawMsg = resultJson?.error?.message || `Lỗi HTTP ${response.status}`;
      if (response.status === 503 || response.status === 429 || /high demand/i.test(rawMsg)) {
        throw new Error(`Máy chủ AI đang quá tải tạm thời (${rawMsg}). Vui lòng bấm trích xuất lại sau 5–10 giây.`);
      }
      throw new Error(rawMsg);
    }

    const outputText = extractOutputTextFromInteraction(resultJson);
    if (!outputText) {
      throw new Error("Không nhận được dữ liệu phản hồi từ mô hình AI.");
    }

    const parsedData = JSON.parse(outputText);
    state.lastExtractedJson = parsedData;

    const elapsedSec = ((performance.now() - startTime) / 1000).toFixed(1);
    const totalTokens = resultJson?.usage?.total_tokens;

    const formatted = applyFormattedOutput();

    els.statsBar.hidden = false;
    els.statDetected.textContent = `Phát hiện ${formatted.fieldCount} thông số / ${formatted.sectionCount} mục`;
    els.statAbnormal.hidden = formatted.abnormalCount === 0;
    els.statAbnormal.textContent = `${formatted.abnormalCount} chỉ số bất thường (tô đậm)`;
    els.statTime.textContent = `Thời gian: ${elapsedSec}s (${state.images.length} ảnh)`;
    els.statTokens.textContent = totalTokens
      ? `Tokens: ${totalTokens.toLocaleString("vi-VN")} (${usedModel})`
      : `Model: ${usedModel}`;

    if (formatted.sectionCount === 0) {
      showAlert("Không tìm thấy chỉ số xét nghiệm hoặc chẩn đoán hình ảnh nào thuộc danh mục yêu cầu trong các ảnh đã tải lên.", "warning");
    } else {
      showToast("Trích xuất hoàn tất!");
    }
  } catch (err) {
    console.error("Extraction error:", err);
    showAlert(`Lỗi trích xuất: ${err.message}`, "error");
  } finally {
    setExtractingState(false);
  }
}

async function fetchDirectGeminiWithFallback(basePayload, apiKey) {
  const retryChain = [
    { model: basePayload.model || "gemini-3.5-flash-lite", delayMs: 0 },
    { model: basePayload.model || "gemini-3.5-flash-lite", delayMs: 900 },
    { model: "gemini-4-hydrogen", delayMs: 300 },
    { model: "gemini-3.1-flash-lite", delayMs: 300 }
  ];

  let lastResponse = null;
  let lastModel = basePayload.model || "gemini-3.5-flash-lite";

  for (let i = 0; i < retryChain.length; i++) {
    const step = retryChain[i];
    if (i > 0 && step.model === retryChain[0].model && i >= 2) continue;
    if (step.delayMs > 0) {
      await new Promise((r) => setTimeout(r, step.delayMs));
    }

    const bodyStr = JSON.stringify({ ...basePayload, model: step.model });
    let resp = await fetch("https://generativelanguage.googleapis.com/v1/interactions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey
      },
      body: bodyStr
    });

    if (resp.status === 404) {
      resp = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: bodyStr
      });
    }

    lastResponse = resp;
    lastModel = step.model;

    if (resp.ok || ![429, 500, 502, 503, 504].includes(resp.status)) {
      return { response: resp, usedModel: step.model };
    }
  }

  return { response: lastResponse, usedModel: lastModel };
}

function setExtractingState(loading) {
  state.isExtracting = loading;
  els.extractBtn.disabled = loading || state.images.length === 0;
  els.extractIcon.hidden = loading;
  els.extractSpinner.hidden = !loading;
  els.extractBtnText.textContent = loading
    ? `Đang phân tích ${state.images.length} hình ảnh...`
    : "Trích xuất dữ liệu cận lâm sàng";
}

function extractOutputTextFromInteraction(interaction) {
  if (typeof interaction?.output_text === "string" && interaction.output_text.trim()) {
    return interaction.output_text;
  }
  const steps = Array.isArray(interaction?.steps) ? interaction.steps : [];
  const textChunks = [];
  for (let i = steps.length - 1; i >= 0; i--) {
    const step = steps[i];
    if (step.type === "model_output" && Array.isArray(step.content)) {
      const parts = step.content
        .filter((c) => c.type === "text" && typeof c.text === "string")
        .map((c) => c.text);
      textChunks.unshift(...parts);
    } else if (textChunks.length > 0) {
      break;
    }
  }
  return textChunks.join("").trim();
}

// ==================== DETERMINISTIC CLINICAL FORMATTER ====================

function cleanVal(val, labelToStrip = "") {
  if (val === null || val === undefined) return null;
  let s = String(val).trim();
  if (!s) return null;
  const lower = s.toLowerCase();
  if (["null", "n/a", "na", "none", "không có", "không rõ", "chưa có", "-"].includes(lower)) {
    return null;
  }
  if (labelToStrip) {
    const escaped = labelToStrip.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    s = s.replace(new RegExp(`^${escaped}\\s*:\\s*`, "i"), "").trim();
  }
  return s || null;
}

function unpackLabField(raw, labelToStrip = "") {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "object" && !Array.isArray(raw)) {
    const text = cleanVal(raw.gia_tri ?? raw.value, labelToStrip);
    if (!text) return null;
    return { text, aiAbnormal: Boolean(raw.bat_thuong) };
  }
  const text = cleanVal(raw, labelToStrip);
  if (!text) return null;
  return { text, aiAbnormal: false };
}

function parseLeadingNumber(str) {
  if (!str) return null;
  const m = String(str).trim().replace(",", ".").match(/^([+-]?\d+(?:\.\d+)?)/);
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isFinite(n) ? n : null;
}

function isPositiveMicrobiologyText(text) {
  const lower = text.toLowerCase();
  if (/(âm tính|am tinh|negative|non-reactive|không phát hiện|\(-\))/.test(lower)) {
    return false;
  }
  return /(dương tính|duong tinh|positive|reactive|phát hiện|\(\+\))/.test(lower);
}

function isAbnormalUrinalysisText(text) {
  const lower = text.toLowerCase();
  if (/(âm tính|am tinh|negative|norm|normal|bình thường|\(-\))/.test(lower)) {
    return false;
  }
  if (/(dương tính|duong tinh|positive|pos|trace|vết|\+{1,4}|\(\+\)|>=|>\s*\d)/.test(lower)) {
    return true;
  }
  const num = parseLeadingNumber(text);
  return num !== null && num > 0;
}

/**
 * Fallback kiểm tra bất thường lâm sàng nếu ảnh cắt mất cột khoảng tham chiếu.
 * Luôn ưu tiên cờ bat_thuong do AI đọc trực tiếp từ cột tham chiếu trên phiếu.
 */
function detectAbnormalByRule(key, text) {
  if (!text) return false;
  const lower = text.toLowerCase();

  if (["ns1", "igm_dengue", "igg_dengue", "influenza_a", "influenza_b"].includes(key)) {
    return isPositiveMicrobiologyText(text);
  }

  if (key.startsWith("tptnt_")) {
    return isAbnormalUrinalysisText(text);
  }

  const num = parseLeadingNumber(text);
  if (num === null) return false;

  switch (key) {
    case "wbc":
      if (/(g\/l|10\^9|k\/ul|10\^3)/.test(lower)) return num < 4.0 || num > 10.0;
      return false;
    case "neu_abs":
      if (/(g\/l|10\^9|k\/ul|10\^3)/.test(lower)) return num < 1.8 || num > 7.5;
      return false;
    case "neu_pct":
      return num < 40 || num > 75;
    case "lym_abs":
      if (/(g\/l|10\^9|k\/ul|10\^3)/.test(lower)) return num < 1.0 || num > 4.0;
      return false;
    case "lym_pct":
      return num < 20 || num > 45;
    case "hb":
      if (/g\/dl/.test(lower)) return num < 12.0 || num > 17.5;
      if (/g\/l/.test(lower)) return num < 120 || num > 175;
      return false;
    case "hct":
      if (/l\/l/.test(lower)) return num < 0.36 || num > 0.50;
      if (/%/.test(lower)) return num < 36 || num > 50;
      return false;
    case "plt":
      if (/(g\/l|10\^9|k\/ul|10\^3)/.test(lower)) return num < 150 || num > 450;
      return false;
    case "tq":
      if (/%/.test(lower)) return num < 70;
      if (/(s|giây|sec)/.test(lower)) return num > 14.5;
      return false;
    case "tck":
      if (/(s|giây|sec)/.test(lower)) return num < 25 || num > 38;
      return false;
    case "inr":
      return num > 1.25;
    case "fibrinogen":
      if (/g\/l/.test(lower)) return num < 2.0 || num > 4.0;
      return false;
    case "ast":
    case "alt":
      if (/u\/l/.test(lower)) return num > 40;
      return false;
    case "bilirubin_tp":
      if (/mg\/dl/.test(lower)) return num > 1.2;
      if (/mol\/l/.test(lower)) return num > 21;
      return false;
    case "bilirubin_tt":
      if (/mg\/dl/.test(lower)) return num > 0.3;
      if (/mol\/l/.test(lower)) return num > 5.1;
      return false;
    case "albumin":
      if (/g\/dl/.test(lower)) return num < 3.5 || num > 5.2;
      if (/g\/l/.test(lower)) return num < 35 || num > 52;
      return false;
    case "protein":
      if (/g\/dl/.test(lower)) return num < 6.0 || num > 8.3;
      if (/g\/l/.test(lower)) return num < 60 || num > 83;
      return false;
    case "nh3":
      if (/mol\/l/.test(lower)) return num > 55;
      return false;
    case "ure":
      if (/mg\/dl/.test(lower)) return num > 45;
      if (/mmol\/l/.test(lower)) return num < 2.5 || num > 7.5;
      return false;
    case "creatinin":
      if (/mg\/dl/.test(lower)) return num > 1.3;
      if (/mol\/l/.test(lower)) return num > 115;
      return false;
    case "glucose":
      if (/mg\/dl/.test(lower)) return num < 70 || num > 115;
      if (/mmol\/l/.test(lower)) return num < 3.9 || num > 6.4;
      return false;
    case "na":
      if (/(mmol\/l|meq\/l)/.test(lower)) return num < 135 || num > 145;
      return false;
    case "k":
    case "km_kali":
      return num < 3.5 || num > 5.0;
    case "cl":
      if (/(mmol\/l|meq\/l)/.test(lower)) return num < 98 || num > 107;
      return false;
    case "ca":
      // Tránh báo nhầm Ca2+ ion hoá (1.12-1.32) nếu chỉ dựa fallback không rõ loại Ca
      if (/mmol\/l/.test(lower)) return num < 1.05 || num > 2.6;
      return false;
    case "troponin_t":
      if (/(ng\/l|pg\/ml)/.test(lower)) return num > 14;
      return false;
    case "ckmb":
      if (/ng\/ml/.test(lower)) return num > 5;
      if (/u\/l/.test(lower)) return num > 25;
      return false;
    case "ck":
      if (/u\/l/.test(lower)) return num > 200;
      return false;
    case "probnp":
      if (/pg\/ml/.test(lower)) return num > 125;
      return false;
    case "crp":
      if (/mg\/dl/.test(lower)) return num > 0.5;
      if (/mg\/l/.test(lower)) return num > 5.0;
      return false;
    case "pct":
      if (/ng\/ml/.test(lower)) return num > 0.05;
      return false;
    case "lactate":
      if (/mmol\/l/.test(lower)) return num > 2.2;
      return false;
    case "km_ph":
      return num < 7.35 || num > 7.45;
    case "km_paco2":
      return num < 35 || num > 45;
    case "km_pao2":
      return num < 80;
    case "km_hco3":
      return num < 22 || num > 26;
    case "km_be":
      return num < -2 || num > 2;
    default:
      return false;
  }
}

function resolveLabItem(raw, key, labelToStrip = "") {
  const unpacked = unpackLabField(raw, labelToStrip);
  if (!unpacked) return null;
  const abnormal = unpacked.aiAbnormal || detectAbnormalByRule(key, unpacked.text);
  return {
    text: unpacked.text,
    abnormal
  };
}

function segPlain(text) {
  return { text, kind: "plain" };
}

function segAbnormal(text, isAbnormal) {
  return { text, kind: isAbnormal ? "abnormal" : "plain" };
}

/**
 * Chỉ in đậm màu đen TÊN XÉT NGHIỆM (prefix) + phần SỐ (kể cả số thập phân, dấu +/-, thang cộng 1+/2+ hoặc Dương tính),
 * KHÔNG in đậm phần đơn vị đi kèm phía sau (G/L, mmol/L, U/L, %, giây...).
 */
function makeAbnormalValueSegments(text, isAbnormal, prefix = "") {
  if (!text) return [];
  if (!isAbnormal) return [segPlain(`${prefix}${text}`)];
  const trimmed = String(text).trim();
  if (/^[+-]?\d+\+$/.test(trimmed)) {
    return [segAbnormal(`${prefix}${trimmed}`, true)];
  }
  const match = trimmed.match(/^([+-]?\d+(?:[.,]\d+)?)(.*)$/);
  if (match) {
    const out = [segAbnormal(`${prefix}${match[1]}`, true)];
    if (match[2]) out.push(segPlain(match[2]));
    return out;
  }
  return [segAbnormal(`${prefix}${trimmed}`, true)];
}

function recordAbnormalValue(stats, text, key = "") {
  if (!stats || !text) return;
  const cleaned = String(text).trim();
  if (!cleaned) return;
  // Chỉ lưu vào abnormalValues nếu có đơn vị / ký tự chữ đi kèm (tránh số trần như "96" khớp nhầm với xét nghiệm khác)
  if (!/^[+-]?\d+(?:[.,]\d+)?$/.test(cleaned)) {
    stats.abnormalValues.add(cleaned);
  }
  const numMatch = cleaned.match(/^([+-]?\d+(?:[.,]\d+)?)/);
  if (numMatch) {
    stats.abnormalNumbers.add(numMatch[1]);
  }
  if (key) {
    if (!stats.abnormalByKey[key]) {
      stats.abnormalByKey[key] = new Set();
    }
    stats.abnormalByKey[key].add(cleaned);
    if (numMatch) {
      stats.abnormalByKey[key].add(numMatch[1]);
    }
  }
}

function segHeading(text) {
  return { text, kind: "heading" };
}

function segImagingLabel(text) {
  return { text, kind: "imagingLabel" };
}

function joinSegmentGroups(groups, separator = " - ") {
  const out = [];
  groups.forEach((segs, idx) => {
    if (idx > 0) out.push(segPlain(separator));
    out.push(...segs);
  });
  return out;
}

function normalizePercent(val) {
  const cleaned = cleanVal(val);
  if (!cleaned) return null;
  return cleaned.endsWith("%") ? cleaned : `${cleaned}%`;
}

function stripUnitFromNumber(val) {
  const cleaned = cleanVal(val);
  if (!cleaned) return null;
  const match = cleaned.match(/^([+-]?\d+(?:[.,]\d+)?)/);
  return match ? match[1] : cleaned;
}

function buildLabeledLineSegments(entries, stats) {
  const groups = [];
  for (const [key, label, rawVal] of entries) {
    const item = resolveLabItem(rawVal, key, label);
    if (item) {
      stats.fieldCount++;
      if (item.abnormal) {
        stats.abnormalCount++;
        recordAbnormalValue(stats, item.text, key);
      }
      groups.push(makeAbnormalValueSegments(item.text, item.abnormal, `${label}: `));
    }
  }
  return groups.length > 0 ? joinSegmentGroups(groups) : null;
}

function buildBloodGasLineSegments(km, stats) {
  if (!km || typeof km !== "object") return null;
  const ph = stripUnitFromNumber(km.ph);
  const paco2 = stripUnitFromNumber(km.paco2);
  const pao2 = stripUnitFromNumber(km.pao2);
  const hco3 = stripUnitFromNumber(km.hco3);
  const be = stripUnitFromNumber(km.be);
  const kali = stripUnitFromNumber(km.kali);

  if (!ph && !paco2 && !pao2 && !hco3) return null;
  stats.fieldCount++;

  const abcdItems = [
    ["km_ph", ph || "-"],
    ["km_paco2", paco2 || "-"],
    ["km_pao2", pao2 || "-"],
    ["km_hco3", hco3 || "-"]
  ].map(([key, val]) => {
    const ab = val !== "-" && detectAbnormalByRule(key, val);
    if (ab) {
      stats.abnormalCount++;
      recordAbnormalValue(stats, val, key);
    }
    return { val, ab };
  });

  const anyPrimaryAbnormal = abcdItems.some((item) => item.ab);
  const segments = [anyPrimaryAbnormal ? segAbnormal("Khí máu: ", true) : segPlain("Khí máu: ")];

  abcdItems.forEach(({ val, ab }, idx) => {
    if (idx > 0) segments.push(segPlain(" / "));
    segments.push(...makeAbnormalValueSegments(val, ab));
  });

  if (be || kali) {
    segments.push(segPlain(" ("));
    if (be) {
      const beAb = detectAbnormalByRule("km_be", be);
      if (beAb) {
        stats.abnormalCount++;
        recordAbnormalValue(stats, be, "km_be");
      }
      segments.push(...makeAbnormalValueSegments(be, beAb, "BE: "));
    }
    if (be && kali) segments.push(segPlain(" "));
    if (kali) {
      const kaliAb = detectAbnormalByRule("km_kali", kali);
      if (kaliAb) {
        stats.abnormalCount++;
        recordAbnormalValue(stats, kali, "km_kali");
      }
      segments.push(...makeAbnormalValueSegments(kali, kaliAb, "Kali: "));
    }
    segments.push(segPlain(")"));
  }

  return segments;
}

function normalizeImagingTitle(rawTitle) {
  let title = cleanVal(rawTitle);
  if (!title) return "CT/MRI";
  title = title.replace(/:\s*$/, "").trim();
  title = title.replace(/^x[\s-]*quang\b/i, "Xquang");
  return title;
}

function classifyImagingCategory(label) {
  const lower = label.toLowerCase();
  if (lower.startsWith("xquang")) return 1;
  if (lower.startsWith("ct")) return 5;
  if (lower.startsWith("mri")) return 6;
  return 7;
}

function formatClinicalData(data, { headingStyle = "clean", bulletPrefix = "- " } = {}) {
  const hh = data?.huyet_hoc || {};
  const sh = data?.sinh_hoa || {};
  const cdha = data?.chan_doan_hinh_anh || {};
  const vs = data?.vi_sinh || {};
  const nt = data?.tptnt || {};

  const stats = {
    fieldCount: 0,
    abnormalCount: 0,
    abnormalValues: new Set(),
    abnormalNumbers: new Set(),
    abnormalByKey: {}
  };
  const sections = [];

  // ================= MỤC 1: HUYẾT HỌC =================
  const hhBulletLines = [];

  // Dòng 1: WBC - NEU (%Neu) - Lympho (%Lym)
  const hhLine1Groups = [];
  const wbc = resolveLabItem(hh.wbc, "wbc", "WBC");
  if (wbc) {
    stats.fieldCount++;
    if (wbc.abnormal) {
      stats.abnormalCount++;
      recordAbnormalValue(stats, wbc.text, "wbc");
    }
    hhLine1Groups.push(makeAbnormalValueSegments(wbc.text, wbc.abnormal, "WBC: "));
  }

  const neuAbs = resolveLabItem(hh.neu_abs, "neu_abs", "NEU");
  const neuPctRaw = resolveLabItem(hh.neu_pct, "neu_pct", "%Neu");
  const neuPctText = neuPctRaw ? normalizePercent(neuPctRaw.text) : null;
  if (neuAbs && neuPctRaw && neuPctText) {
    stats.fieldCount++;
    if (neuAbs.abnormal || neuPctRaw.abnormal) stats.abnormalCount++;
    if (neuAbs.abnormal) recordAbnormalValue(stats, neuAbs.text, "neu_abs");
    if (neuPctRaw.abnormal) recordAbnormalValue(stats, neuPctText, "neu_pct");
    if (neuAbs.text.includes("(")) {
      hhLine1Groups.push(makeAbnormalValueSegments(neuAbs.text, neuAbs.abnormal || neuPctRaw.abnormal, "NEU: "));
    } else if (neuAbs.abnormal) {
      hhLine1Groups.push([
        ...makeAbnormalValueSegments(neuAbs.text, true, "NEU: "),
        segPlain(" ("),
        ...makeAbnormalValueSegments(neuPctText, neuPctRaw.abnormal),
        segPlain(")")
      ]);
    } else if (neuPctRaw.abnormal) {
      hhLine1Groups.push([
        segAbnormal("NEU: ", true),
        segPlain(`${neuAbs.text} (`),
        ...makeAbnormalValueSegments(neuPctText, true),
        segPlain(")")
      ]);
    } else {
      hhLine1Groups.push([segPlain(`NEU: ${neuAbs.text} (${neuPctText})`)]);
    }
  } else if (neuAbs) {
    stats.fieldCount++;
    if (neuAbs.abnormal) {
      stats.abnormalCount++;
      recordAbnormalValue(stats, neuAbs.text, "neu_abs");
    }
    hhLine1Groups.push(makeAbnormalValueSegments(neuAbs.text, neuAbs.abnormal, "NEU: "));
  } else if (neuPctRaw && neuPctText) {
    stats.fieldCount++;
    if (neuPctRaw.abnormal) {
      stats.abnormalCount++;
      recordAbnormalValue(stats, neuPctText, "neu_pct");
    }
    hhLine1Groups.push(makeAbnormalValueSegments(neuPctText, neuPctRaw.abnormal, "NEU: "));
  }

  const lymAbs = resolveLabItem(hh.lym_abs, "lym_abs", "Lympho");
  const lymPctRaw = resolveLabItem(hh.lym_pct, "lym_pct", "%Lym");
  const lymPctText = lymPctRaw ? normalizePercent(lymPctRaw.text) : null;
  if (lymAbs && lymPctRaw && lymPctText) {
    stats.fieldCount++;
    if (lymAbs.abnormal || lymPctRaw.abnormal) stats.abnormalCount++;
    if (lymAbs.abnormal) recordAbnormalValue(stats, lymAbs.text, "lym_abs");
    if (lymPctRaw.abnormal) recordAbnormalValue(stats, lymPctText, "lym_pct");
    if (lymAbs.text.includes("(")) {
      hhLine1Groups.push(makeAbnormalValueSegments(lymAbs.text, lymAbs.abnormal || lymPctRaw.abnormal, "Lympho: "));
    } else if (lymAbs.abnormal) {
      hhLine1Groups.push([
        ...makeAbnormalValueSegments(lymAbs.text, true, "Lympho: "),
        segPlain(" ("),
        ...makeAbnormalValueSegments(lymPctText, lymPctRaw.abnormal),
        segPlain(")")
      ]);
    } else if (lymPctRaw.abnormal) {
      hhLine1Groups.push([
        segAbnormal("Lympho: ", true),
        segPlain(`${lymAbs.text} (`),
        ...makeAbnormalValueSegments(lymPctText, true),
        segPlain(")")
      ]);
    } else {
      hhLine1Groups.push([segPlain(`Lympho: ${lymAbs.text} (${lymPctText})`)]);
    }
  } else if (lymAbs) {
    stats.fieldCount++;
    if (lymAbs.abnormal) {
      stats.abnormalCount++;
      recordAbnormalValue(stats, lymAbs.text, "lym_abs");
    }
    hhLine1Groups.push(makeAbnormalValueSegments(lymAbs.text, lymAbs.abnormal, "Lympho: "));
  } else if (lymPctRaw && lymPctText) {
    stats.fieldCount++;
    if (lymPctRaw.abnormal) {
      stats.abnormalCount++;
      recordAbnormalValue(stats, lymPctText, "lym_pct");
    }
    hhLine1Groups.push(makeAbnormalValueSegments(lymPctText, lymPctRaw.abnormal, "Lympho: "));
  }

  if (hhLine1Groups.length > 0) hhBulletLines.push(joinSegmentGroups(hhLine1Groups));

  // Dòng 2: Hb - Hct
  const hhLine2 = buildLabeledLineSegments(
    [
      ["hb", "Hb", hh.hb],
      ["hct", "Hct", hh.hct]
    ],
    stats
  );
  if (hhLine2) hhBulletLines.push(hhLine2);

  // Dòng 3: PLT - TQ - TCK - INR - Fibrinogen
  const hhLine3 = buildLabeledLineSegments(
    [
      ["plt", "PLT", hh.plt],
      ["tq", "TQ", hh.tq],
      ["tck", "TCK", hh.tck],
      ["inr", "INR", hh.inr],
      ["fibrinogen", "Fibrinogen", hh.fibrinogen]
    ],
    stats
  );
  if (hhLine3) hhBulletLines.push(hhLine3);

  if (hhBulletLines.length > 0) {
    sections.push({
      fixedIndex: 1,
      title: "Huyết học",
      bullets: hhBulletLines
    });
  }

  // ================= MỤC 2: SINH HOÁ =================
  const shBulletLines = [];

  // Dòng 1: AST - ALT - Bilirubin TP - Bilirubin TT - Albumin - Protein - NH3
  const shLine1 = buildLabeledLineSegments(
    [
      ["ast", "AST", sh.ast],
      ["alt", "ALT", sh.alt],
      ["bilirubin_tp", "Bilirubin TP", sh.bilirubin_tp],
      ["bilirubin_tt", "Bilirubin TT", sh.bilirubin_tt],
      ["albumin", "Albumin", sh.albumin],
      ["protein", "Protein", sh.protein],
      ["nh3", "NH3", sh.nh3]
    ],
    stats
  );
  if (shLine1) shBulletLines.push(shLine1);

  // Dòng 2: Ure - Creatinin
  const shLine2 = buildLabeledLineSegments(
    [
      ["ure", "Ure", sh.ure],
      ["creatinin", "Creatinin", sh.creatinin]
    ],
    stats
  );
  if (shLine2) shBulletLines.push(shLine2);

  // Dòng 3: Glucose - Na - K - Cl - Ca
  const shLineElectrolytes = buildLabeledLineSegments(
    [
      ["glucose", "Glucose", sh.glucose],
      ["na", "Na", sh.na],
      ["k", "K", sh.k],
      ["cl", "Cl", sh.cl],
      ["ca", "Ca", sh.ca]
    ],
    stats
  );
  if (shLineElectrolytes) shBulletLines.push(shLineElectrolytes);

  // Dòng 4: troponin T - CKMB - CK - proBNP
  const shLine3 = buildLabeledLineSegments(
    [
      ["troponin_t", "troponin T", sh.troponin_t],
      ["ckmb", "CKMB", sh.ckmb],
      ["ck", "CK", sh.ck],
      ["probnp", "proBNP", sh.probnp]
    ],
    stats
  );
  if (shLine3) shBulletLines.push(shLine3);

  // Dòng 5: CRP - PCT - Lactate
  const shLine4 = buildLabeledLineSegments(
    [
      ["crp", "CRP", sh.crp],
      ["pct", "PCT", sh.pct],
      ["lactate", "Lactate", sh.lactate]
    ],
    stats
  );
  if (shLine4) shBulletLines.push(shLine4);

  // Dòng 6: Khí máu
  const khiMauLine = buildBloodGasLineSegments(sh.khi_mau, stats);
  if (khiMauLine) shBulletLines.push(khiMauLine);

  if (shBulletLines.length > 0) {
    sections.push({
      fixedIndex: 2,
      title: "Sinh hoá",
      bullets: shBulletLines
    });
  }

  // ================= MỤC 3: CHẨN ĐOÁN HÌNH ẢNH =================
  // Tách mỗi cái 1 dòng và tô đậm mỗi đề mục: Xquang -> Siêu âm bụng -> Siêu âm tim -> Siêu âm khác -> CT -> MRI
  const cdhaItems = [];
  const imagingList = Array.isArray(cdha.xquang_ct_mri) ? cdha.xquang_ct_mri : [];

  for (const item of imagingList) {
    if (!item || typeof item !== "object") continue;
    const label = normalizeImagingTitle(item.loai_va_vung);
    const val = cleanVal(item.ket_qua, label);
    if (val) {
      stats.fieldCount++;
      cdhaItems.push({
        order: classifyImagingCategory(label),
        segments: [segImagingLabel(`${label}:`), segPlain(` ${val}`)]
      });
    }
  }

  const ultrasoundEntries = [
    [2, "Siêu âm bụng", cdha.sieu_am_bung],
    [3, "Siêu âm tim", cdha.sieu_am_tim],
    [4, "Siêu âm khác", cdha.sieu_am_khac]
  ];
  for (const [order, label, rawVal] of ultrasoundEntries) {
    const val = cleanVal(rawVal, label);
    if (val) {
      stats.fieldCount++;
      cdhaItems.push({
        order,
        segments: [segImagingLabel(`${label}:`), segPlain(` ${val}`)]
      });
    }
  }

  cdhaItems.sort((a, b) => a.order - b.order);

  if (cdhaItems.length > 0) {
    sections.push({
      fixedIndex: 3,
      title: "Chẩn đoán hình ảnh",
      bullets: cdhaItems.map((i) => i.segments)
    });
  }

  // ================= MỤC 4: VI SINH (TÁCH MỖI PHẦN MỖI DÒNG) =================
  const vsBulletLines = [];

  const ns1 = resolveLabItem(vs.ns1, "ns1", "NS1");
  if (ns1) {
    stats.fieldCount++;
    if (ns1.abnormal) {
      stats.abnormalCount++;
      recordAbnormalValue(stats, ns1.text, "ns1");
    }
    vsBulletLines.push(makeAbnormalValueSegments(ns1.text, ns1.abnormal, "NS1: "));
  }

  const igm = resolveLabItem(vs.igm_dengue, "igm_dengue", "IgM");
  const igg = resolveLabItem(vs.igg_dengue, "igg_dengue", "IgG");
  if (igm && igg) {
    stats.fieldCount++;
    if (igm.abnormal || igg.abnormal) stats.abnormalCount++;
    if (igm.abnormal) recordAbnormalValue(stats, igm.text, "igm_dengue");
    if (igg.abnormal) recordAbnormalValue(stats, igg.text, "igg_dengue");
    if (!igm.abnormal && !igg.abnormal && igm.text.toLowerCase() === igg.text.toLowerCase()) {
      vsBulletLines.push([segPlain(`IgM/IgG Dengue: ${igm.text}`)]);
    } else if (igm.abnormal && igg.abnormal) {
      vsBulletLines.push([segAbnormal(`IgM/IgG Dengue: IgM ${igm.text} / IgG ${igg.text}`, true)]);
    } else {
      vsBulletLines.push([
        segPlain("IgM/IgG Dengue: "),
        ...makeAbnormalValueSegments(igm.text, igm.abnormal, "IgM "),
        segPlain(" / "),
        ...makeAbnormalValueSegments(igg.text, igg.abnormal, "IgG ")
      ]);
    }
  } else if (igm) {
    stats.fieldCount++;
    if (igm.abnormal) {
      stats.abnormalCount++;
      recordAbnormalValue(stats, igm.text, "igm_dengue");
    }
    vsBulletLines.push(makeAbnormalValueSegments(igm.text, igm.abnormal, "IgM Dengue: "));
  } else if (igg) {
    stats.fieldCount++;
    if (igg.abnormal) {
      stats.abnormalCount++;
      recordAbnormalValue(stats, igg.text, "igg_dengue");
    }
    vsBulletLines.push(makeAbnormalValueSegments(igg.text, igg.abnormal, "IgG Dengue: "));
  }

  const fluA = resolveLabItem(vs.influenza_a, "influenza_a", "Influenza A");
  const fluB = resolveLabItem(vs.influenza_b, "influenza_b", "Influenza B");
  if (fluA && fluB) {
    stats.fieldCount++;
    if (fluA.abnormal || fluB.abnormal) stats.abnormalCount++;
    if (fluA.abnormal) recordAbnormalValue(stats, fluA.text, "influenza_a");
    if (fluB.abnormal) recordAbnormalValue(stats, fluB.text, "influenza_b");
    if (!fluA.abnormal && !fluB.abnormal && fluA.text.toLowerCase() === fluB.text.toLowerCase()) {
      vsBulletLines.push([segPlain(`Influenza A/B: ${fluA.text}`)]);
    } else if (fluA.abnormal && fluB.abnormal) {
      vsBulletLines.push([segAbnormal(`Influenza A/B: A ${fluA.text} / B ${fluB.text}`, true)]);
    } else {
      vsBulletLines.push([
        segPlain("Influenza A/B: "),
        ...makeAbnormalValueSegments(fluA.text, fluA.abnormal, "A "),
        segPlain(" / "),
        ...makeAbnormalValueSegments(fluB.text, fluB.abnormal, "B ")
      ]);
    }
  } else if (fluA) {
    stats.fieldCount++;
    if (fluA.abnormal) {
      stats.abnormalCount++;
      recordAbnormalValue(stats, fluA.text, "influenza_a");
    }
    vsBulletLines.push(makeAbnormalValueSegments(fluA.text, fluA.abnormal, "Influenza A: "));
  } else if (fluB) {
    stats.fieldCount++;
    if (fluB.abnormal) {
      stats.abnormalCount++;
      recordAbnormalValue(stats, fluB.text, "influenza_b");
    }
    vsBulletLines.push(makeAbnormalValueSegments(fluB.text, fluB.abnormal, "Influenza B: "));
  }

  if (vsBulletLines.length > 0) {
    sections.push({
      fixedIndex: 4,
      title: "Vi sinh",
      bullets: vsBulletLines
    });
  }

  // ================= MỤC 5: TỔNG PHÂN TÍCH NƯỚC TIỂU (TPTNT) =================
  const tptntLine = buildLabeledLineSegments(
    [
      ["tptnt_glucose", "Glucose", nt.glucose],
      ["tptnt_ceton", "Ceton", nt.ceton],
      ["tptnt_bach_cau", "Bạch cầu", nt.bach_cau],
      ["tptnt_nitrit", "Nitrit", nt.nitrit],
      ["tptnt_hong_cau", "Hồng cầu", nt.hong_cau],
      ["tptnt_protein", "Protein", nt.protein]
    ],
    stats
  );
  if (tptntLine) {
    sections.push({
      fixedIndex: 5,
      title: "TPTNT",
      bullets: [tptntLine]
    });
  }

  // ================= RENDER OUTPUTS (RICH HTML / MARKDOWN / PLAIN) =================
  const plainBlocks = [];
  const markdownBlocks = [];
  const richHtmlBlocks = [];

  sections.forEach((sec, idx) => {
    let headingText = `${sec.title}:`;
    if (headingStyle === "muc") {
      headingText = `Mục ${sec.fixedIndex}: ${sec.title}:`;
    } else if (headingStyle === "numbered") {
      headingText = `${idx + 1}. ${sec.title}:`;
    }

    sec.displayHeading = headingText;

    const plainLines = sec.bullets.map((segs) => `${bulletPrefix}${segmentsToPlain(segs)}`);
    const mdLines = sec.bullets.map((segs) => `${bulletPrefix}${segmentsToMarkdown(segs)}`);
    const htmlLines = sec.bullets.map(
      (segs) => `<div>${escapeHtml(bulletPrefix)}${segmentsToHtml(segs)}</div>`
    );

    plainBlocks.push([headingText, ...plainLines].join("\n"));
    markdownBlocks.push([`**${headingText}**`, ...mdLines].join("\n"));
    richHtmlBlocks.push(
      `<div>${segmentsToHtml([segHeading(headingText)])}</div>${htmlLines.join("")}`
    );
  });

  return {
    plainText: plainBlocks.join("\n\n"),
    markdownText: markdownBlocks.join("\n\n"),
    richHtml: richHtmlBlocks.join("<div><br></div>"),
    sections,
    fieldCount: stats.fieldCount,
    abnormalCount: stats.abnormalCount,
    sectionCount: sections.length,
    abnormalContext: {
      values: Array.from(stats.abnormalValues),
      numbers: stats.abnormalNumbers,
      byKey: stats.abnormalByKey
    }
  };
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function segmentsToPlain(segs) {
  return segs.map((s) => s.text).join("");
}

function segmentsToMarkdown(segs) {
  const merged = [];
  for (const s of segs) {
    if (!s.text) continue;
    const isBold = s.kind !== "plain";
    const prev = merged[merged.length - 1];
    if (prev && prev.isBold === isBold) {
      prev.text += s.text;
    } else {
      merged.push({ isBold, text: s.text });
    }
  }
  return merged
    .map((m) => {
      if (!m.isBold) return m.text;
      const lead = m.text.match(/^\s*/)[0];
      const trail = m.text.match(/\s*$/)[0];
      const core = m.text.trim();
      return core ? `${lead}**${core}**${trail}` : m.text;
    })
    .join("");
}

function segmentsToHtml(segs) {
  return segs
    .map((s) => {
      const safe = escapeHtml(s.text);
      if (s.kind === "heading") return `<strong class="emr-section-heading">${safe}</strong>`;
      if (s.kind === "imagingLabel") return `<strong class="emr-imaging-label">${safe}</strong>`;
      if (s.kind === "abnormal") return `<strong class="emr-abnormal">${safe}</strong>`;
      return safe;
    })
    .join("");
}

function applyFormattedOutput() {
  if (!state.lastExtractedJson) {
    return {
      plainText: "",
      markdownText: "",
      richHtml: "",
      sections: [],
      fieldCount: 0,
      abnormalCount: 0,
      sectionCount: 0
    };
  }

  const formatted = formatClinicalData(state.lastExtractedJson, {
    headingStyle: els.headingStyleSelect.value,
    bulletPrefix: els.bulletStyleSelect.value
  });
  state.lastFormatted = formatted;

  const mode = els.outputModeSelect.value;
  els.outputRichEditor.innerHTML = formatted.richHtml || "";
  els.outputTextarea.value = mode === "markdown" ? formatted.markdownText : formatted.plainText;

  updateActionButtonsEnabled();
  renderClinicalAnalysis(state.lastExtractedJson?.phan_tich, formatted.abnormalContext);
  return formatted;
}

const ANALYSIS_SINGLE_GROUPS = [
  ["nhiem_trung", "Nhiễm trùng"],
  ["thieu_mau", "Thiếu máu"],
  ["roi_loan_dong_mau", "Rối loạn đông máu"]
];

const ANALYSIS_ORGAN_FIELDS = [
  ["ton_thuong_gan", "Tổn thương gan"],
  ["ton_thuong_than", "Tổn thương thận"],
  ["ton_thuong_tim", "Tổn thương tim"],
  ["ton_thuong_ho_hap", "Tổn thương hô hấp"]
];

function escapeRegExp(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function mapPrefixToLabKeys(prefix) {
  const p = String(prefix || "").toLowerCase().replace(/[:=\s]+/g, " ").trim();
  if (p === "wbc") return ["wbc"];
  if (p === "neu") return ["neu_abs", "neu_pct"];
  if (p === "lympho") return ["lym_abs", "lym_pct"];
  if (p === "hb") return ["hb"];
  if (p === "hct") return ["hct"];
  if (p === "plt") return ["plt"];
  if (p === "tq") return ["tq"];
  if (p === "tck") return ["tck"];
  if (p === "inr") return ["inr"];
  if (p === "fibrinogen") return ["fibrinogen"];
  if (p === "ast") return ["ast"];
  if (p === "alt") return ["alt"];
  if (p === "bilirubin tp" || p === "bilirubin") return ["bilirubin_tp"];
  if (p === "bilirubin tt") return ["bilirubin_tt"];
  if (p === "albumin") return ["albumin"];
  if (p === "protein") return ["protein", "tptnt_protein"];
  if (p === "nh3") return ["nh3"];
  if (p === "ure") return ["ure"];
  if (p === "creatinin") return ["creatinin"];
  if (p === "glucose") return ["glucose", "tptnt_glucose"];
  if (p === "natri" || p === "na") return ["na"];
  if (p === "kali" || p === "k") return ["k", "km_kali"];
  if (p === "cl") return ["cl"];
  if (p === "ca") return ["ca"];
  if (p === "troponin t") return ["troponin_t"];
  if (p === "ckmb") return ["ckmb"];
  if (p === "ck") return ["ck"];
  if (p === "probnp") return ["probnp"];
  if (p === "crp") return ["crp"];
  if (p === "pct") return ["pct"];
  if (p === "lactate") return ["lactate"];
  if (p === "ph") return ["km_ph"];
  if (p === "paco2") return ["km_paco2"];
  if (p === "pao2") return ["km_pao2"];
  if (p === "hco3" || p === "hco3-") return ["km_hco3"];
  if (p === "be") return ["km_be"];
  if (p.startsWith("bạch cầu")) return ["tptnt_bach_cau"];
  if (p.startsWith("hồng cầu")) return ["tptnt_hong_cau"];
  if (p === "ceton") return ["tptnt_ceton"];
  if (p === "ns1") return ["ns1"];
  if (p === "igm") return ["igm_dengue"];
  if (p === "igg") return ["igg_dengue"];
  if (p === "influenza a") return ["influenza_a"];
  if (p === "influenza b") return ["influenza_b"];
  return [];
}

/**
 * Tô đậm màu đen TÊN XÉT NGHIỆM + phần SỐ bất thường (không tô đậm đơn vị) bên trong chuỗi nhận định Phân tích kết quả.
 */
function buildAnalysisTextSegments(rawText, abnormalContext = null, forceElectrolyteBold = false) {
  const cleanedText = String(rawText || "").replace(/\*\*/g, "");
  if (!cleanedText) return [];

  const values = Array.isArray(abnormalContext?.values)
    ? [...abnormalContext.values].filter(Boolean).sort((a, b) => b.length - a.length)
    : [];
  const byKey = abnormalContext?.byKey || null;
  const numbersSet = abnormalContext?.numbers instanceof Set
    ? abnormalContext.numbers
    : new Set(Array.isArray(abnormalContext?.numbers) ? abnormalContext.numbers : []);

  const patterns = [];
  // Ưu tiên khớp cặp "Tên chỉ số + số bất thường" để in đậm cả tên xét nghiệm lẫn số (không in đậm đơn vị)
  const labNamesPattern =
    "(?:WBC|NEU|Lympho|Hb|Hct|PLT|TQ|TCK|INR|Fibrinogen|AST|ALT|Bilirubin\\s*(?:TP|TT)?|Albumin|Protein|NH3|Ure|Creatinin|Glucose|Natri|Na|Kali|K|Cl|Ca|troponin\\s*T|CKMB|CK|proBNP|CRP|PCT|Lactate|P\\/F|pH|PaCO2|PaO2|HCO3-?|BE|Bạch cầu(?:\\s*niệu)?|Hồng cầu(?:\\s*niệu)?|Ceton|NS1|IgM|IgG|Influenza\\s*(?:A|B)?)";
  patterns.push(`\\b${labNamesPattern}\\s*[:=]?\\s*(?:([+-]?\\d+(?:[.,]\\d+)?)|(Dương tính|Positive|Reactive|\\(\\+\\)))`);

  if (values.length > 0) {
    patterns.push(`(?:${values.map(escapeRegExp).join("|")})`);
  }

  if (forceElectrolyteBold) {
    patterns.push(`\\b([+-]?\\d+(?:[.,]\\d+)?)\\b`);
  }

  const combinedRegex = new RegExp(patterns.join("|"), "gi");
  const segments = [];
  let lastIndex = 0;

  let m;
  while ((m = combinedRegex.exec(cleanedText)) !== null) {
    const matchStr = m[0];
    const start = m.index;
    if (start > lastIndex) {
      segments.push(segPlain(cleanedText.slice(lastIndex, start)));
    }

    if (m[1]) {
      // Khớp "TênChỉSố <số>" -> đối chiếu theo đúng key của tên xét nghiệm để không tô đậm nhầm chỉ số trùng số
      const numToken = m[1];
      const numStartInMatch = matchStr.lastIndexOf(numToken);
      const prefix = matchStr.slice(0, numStartInMatch);
      const numericVal = parseLeadingNumber(numToken);
      const isAbnormalPF = /^p\/f\b/i.test(prefix) && numericVal !== null && numericVal <= 300;
      const mappedKeys = mapPrefixToLabKeys(prefix);
      let isKeyAbnormal = false;
      if (byKey && mappedKeys.length > 0) {
        isKeyAbnormal = mappedKeys.some((k) => byKey[k] && byKey[k].has(numToken));
      } else if (!byKey) {
        isKeyAbnormal = numbersSet.has(numToken);
      }
      const isAbnormalNum = forceElectrolyteBold || isAbnormalPF || isKeyAbnormal;
      segments.push(...makeAbnormalValueSegments(numToken, isAbnormalNum, prefix));
    } else if (m[2]) {
      // Khớp "NS1 Dương tính" / "IgM Dương tính"
      segments.push(segAbnormal(matchStr, true));
    } else if (m[3]) {
      // Khớp số bất thường trong dòng rối loạn điện giải
      segments.push(...makeAbnormalValueSegments(m[3], true));
    } else {
      // Khớp chính xác một giá trị bất thường đầy đủ trong values
      segments.push(...makeAbnormalValueSegments(matchStr, true));
    }

    lastIndex = start + matchStr.length;
  }

  if (lastIndex < cleanedText.length) {
    segments.push(segPlain(cleanedText.slice(lastIndex)));
  }

  return segments.length > 0 ? segments : [segPlain(cleanedText)];
}

function buildSubLabeledBullets(phanTich, fieldDefs, abnormalContext) {
  const bullets = [];
  for (const [key, subLabel] of fieldDefs) {
    const rawVal = cleanVal(phanTich[key], subLabel);
    if (rawVal) {
      const cleanedBody = rawVal.replace(new RegExp(`^${escapeRegExp(subLabel)}\\s*[:—-]?\\s*`, "i"), "").trim();
      const bodyText = cleanedBody || rawVal;
      bullets.push({
        labelPrefix: `${subLabel}: `,
        text: `${subLabel}: ${bodyText}`,
        segments: [
          { text: `${subLabel}: `, kind: "subLabel" },
          ...buildAnalysisTextSegments(bodyText, abnormalContext, false)
        ]
      });
    }
  }
  return bullets;
}

/**
 * Gom nhóm Phân tích kết quả theo đúng 5 mục:
 * 1. Nhiễm trùng (WBC ..., Neu ..., CRP ..., PCT ...)
 * 2. Thiếu máu (Hb ..., Hct ...)
 * 3. Rối loạn đông máu (PLT ..., TQ ..., TCK ..., INR ..., Fibrinogen ...) => kiểu rối loạn đông máu
 * 4. Tổn thương cơ quan: gan, thận, tim, hô hấp (P/F => mức độ thiếu oxy)
 * 5. Rối loạn điện giải: Hạ/Tăng Natri, Hạ/Tăng Kali ... mức độ nhẹ/trung bình/nặng
 */
function formatClinicalAnalysis(phanTich, abnormalContext = null) {
  if (!phanTich || typeof phanTich !== "object") return [];
  const groups = [];

  // 1. Nhiễm trùng, Thiếu máu, Rối loạn đông máu (hỗ trợ cả key cũ nhiem_trung_chung / dong_mau)
  for (const [key, title] of ANALYSIS_SINGLE_GROUPS) {
    let val = cleanVal(phanTich[key], title);
    if (!val && key === "nhiem_trung") {
      val = cleanVal(phanTich.nhiem_trung_chung, "Tình trạng nhiễm trùng");
    }
    if (!val && key === "roi_loan_dong_mau") {
      val = cleanVal(phanTich.dong_mau, "Đông máu");
    }
    if (val) {
      groups.push({
        key,
        title,
        bullets: [
          {
            labelPrefix: "",
            text: val,
            segments: buildAnalysisTextSegments(val, abnormalContext, false)
          }
        ]
      });
    }
  }

  // 2. Gom nhóm Tổn thương cơ quan thành 1 mục (gan, thận, tim, hô hấp)
  const organBullets = buildSubLabeledBullets(phanTich, ANALYSIS_ORGAN_FIELDS, abnormalContext);
  if (organBullets.length === 0) {
    const legacyOrgan = cleanVal(phanTich.ton_thuong_co_quan, "Tổn thương cơ quan");
    if (legacyOrgan) {
      organBullets.push({
        labelPrefix: "",
        text: legacyOrgan,
        segments: buildAnalysisTextSegments(legacyOrgan, abnormalContext, false)
      });
    }
  }
  if (organBullets.length > 0) {
    groups.push({
      key: "ton_thuong_co_quan",
      title: "Tổn thương cơ quan",
      bullets: organBullets
    });
  }

  // Gom nhóm Rối loạn điện giải thành 1 mục
  const elecBullets = [];
  const elecList = Array.isArray(phanTich.roi_loan_dien_giai) ? phanTich.roi_loan_dien_giai : [];
  if (elecList.length > 0) {
    elecList.forEach((rawLine) => {
      const val = cleanVal(rawLine, "Rối loạn điện giải");
      if (!val) return;
      const isNormal = /bình thường/i.test(val);
      elecBullets.push({
        labelPrefix: "",
        text: val,
        segments: buildAnalysisTextSegments(val, abnormalContext, !isNormal)
      });
    });
  } else {
    const legacyElec = cleanVal(phanTich.dien_giai, "Điện giải");
    if (legacyElec) {
      const isNormal = /bình thường/i.test(legacyElec);
      elecBullets.push({
        labelPrefix: "",
        text: legacyElec,
        segments: buildAnalysisTextSegments(legacyElec, abnormalContext, !isNormal)
      });
    }
  }

  if (elecBullets.length > 0) {
    const allNormal = elecBullets.every((b) => /bình thường/i.test(b.text));
    groups.push({
      key: "roi_loan_dien_giai",
      title: allNormal ? "Điện giải" : "Rối loạn điện giải",
      bullets: elecBullets
    });
  }

  return groups;
}

function segmentsToHtmlWithSubLabel(segs) {
  return segs
    .map((s) => {
      const safe = escapeHtml(s.text);
      if (s.kind === "heading") return `<strong class="emr-section-heading">${safe}</strong>`;
      if (s.kind === "imagingLabel") return `<strong class="emr-imaging-label">${safe}</strong>`;
      if (s.kind === "abnormal") return `<strong class="emr-abnormal">${safe}</strong>`;
      if (s.kind === "subLabel") return `<strong class="analysis-sub-label">${safe}</strong>`;
      return safe;
    })
    .join("");
}

function renderClinicalAnalysis(phanTich, abnormalContext = null) {
  const groups = formatClinicalAnalysis(phanTich, abnormalContext);
  if (!groups.length) {
    els.analysisContainer.hidden = true;
    els.analysisContent.innerHTML = "";
    return;
  }

  els.analysisContent.innerHTML = "";
  groups.forEach((group) => {
    const groupEl = document.createElement("div");
    groupEl.className = "analysis-group";

    const titleEl = document.createElement("div");
    titleEl.className = "analysis-group-title";
    titleEl.textContent = `${group.title}:`;

    const list = document.createElement("ul");
    list.className = "analysis-list";

    group.bullets.forEach((b) => {
      const row = document.createElement("li");
      row.className = "analysis-item";
      row.innerHTML = segmentsToHtmlWithSubLabel(b.segments);
      list.appendChild(row);
    });

    groupEl.append(titleEl, list);
    els.analysisContent.appendChild(groupEl);
  });

  els.analysisContainer.hidden = false;
}

async function copyAnalysisOutput() {
  const abnormalContext = state.lastFormatted?.abnormalContext || null;
  const groups = formatClinicalAnalysis(state.lastExtractedJson?.phan_tich, abnormalContext);
  if (!groups.length) return;

  const plain = groups
    .map((g) => [`${g.title}:`, ...g.bullets.map((b) => `- ${b.text}`)].join("\n"))
    .join("\n\n");

  const html = `<div style="font-family: Arial, 'Be Vietnam Pro', sans-serif; font-size: 11pt; line-height: 1.5;">${groups
    .map((g) => {
      const bulletHtml = g.bullets
        .map((b) => `<div>- ${segmentsToHtmlWithSubLabel(b.segments).replace(/ class="[^"]*"/g, "")}</div>`)
        .join("");
      return `<div><strong>${escapeHtml(g.title)}:</strong></div>${bulletHtml}`;
    })
    .join("<div><br></div>")}</div>`;

  try {
    if (navigator.clipboard && typeof ClipboardItem !== "undefined") {
      await navigator.clipboard.write([
        new ClipboardItem({
          "text/html": new Blob([html], { type: "text/html" }),
          "text/plain": new Blob([plain], { type: "text/plain" })
        })
      ]);
    } else {
      await navigator.clipboard.writeText(plain);
    }
    els.copyAnalysisBtnText.textContent = "Đã sao chép!";
    showToast("Đã sao chép phần Phân tích kết quả.");
    setTimeout(() => {
      els.copyAnalysisBtnText.textContent = "Sao chép phân tích";
    }, 1800);
  } catch {
    showToast("Không thể sao chép tự động, vui lòng bôi đen để sao chép.");
  }
}

// Generate 2 realistic synthetic medical lab & ultrasound images on HTML5 Canvas for easy testing
async function generateSampleMedicalImages() {
  const sheet1 = createCanvasSheet("PHIẾU KẾT QUẢ XÉT NGHIỆM HUYẾT HỌC & ĐÔNG MÁU", [
    ["Tên xét nghiệm", "Kết quả", "Đơn vị", "Khoảng tham chiếu"],
    ["WBC (Bạch cầu)", "14.2 (H)", "G/L", "4.0 - 10.0"],
    ["NEU#", "11.1 (H)", "G/L", "2.0 - 6.9"],
    ["NEU%", "78.2", "%", "37 - 80"],
    ["LYM#", "1.9", "G/L", "0.6 - 3.4"],
    ["LYM%", "13.4", "%", "10 - 50"],
    ["HGB (Hb)", "128", "g/L", "120 - 160"],
    ["HCT (Hct)", "38.5", "%", "36 - 48"],
    ["PLT (Tiểu cầu)", "95 (L)", "G/L", "150 - 450"],
    ["PT (TQ)", "13.1", "giây", "11.0 - 14.5"],
    ["INR", "1.08", "", "0.85 - 1.20"],
    ["aPTT (TCK)", "32.0", "giây", "26.0 - 38.0"],
    ["Fibrinogen", "3.8", "g/L", "2.0 - 4.0"]
  ]);

  const sheet2 = createCanvasSheet("PHIẾU SINH HOÁ, KHÍ MÁU, VI SINH & CĐHA", [
    ["Hạng mục", "Kết quả", "Đơn vị", "Tham chiếu"],
    ["AST (GOT)", "84 (H)", "U/L", "< 37"],
    ["ALT (GPT)", "92 (H)", "U/L", "< 40"],
    ["Glucose", "11.6 (H)", "mmol/L", "3.9 - 6.4"],
    ["Na+ / K+ / Cl- / Ca", "131 / 3.8 / 96 / 2.21", "mmol/L", "135-145 / 3.5-5.0"],
    ["Ure / Creatinin", "7.4 / 104", "mmol/L | µmol/L", "2.5-7.5 | 62-115"],
    ["CRP", "48.0 (H)", "mg/L", "< 5.0"],
    ["Khí máu: pH / PaCO2 / PaO2", "7.31 / 28 / 92", "mmHg", "7.35 - 7.45"],
    ["Khí máu: HCO3- / BE / K+", "14.2 / -10.8 / 3.8", "mmol/L", "22 - 26"],
    ["Dengue NS1 Ag", "Dương tính", "", "Âm tính"],
    ["IgM / IgG Dengue", "IgM Dương tính / IgG Âm tính", "", "Âm tính"],
    ["Influenza A / B", "Âm tính", "", "Âm tính"]
  ], "X-QUANG NGỰC THẲNG: Mờ không đồng nhất đáy phổi phải.\nSIÊU ÂM TIM: EF 60%, PAPs 27 mmHg.\nCT SỌ NÃO: Chưa ghi nhận xuất huyết hay nhồi máu nhu mô não.");

  const file1 = dataUrlToFile(sheet1, "phieu-huyet-hoc-mau.jpg");
  const file2 = dataUrlToFile(sheet2, "phieu-sinh-hoa-vi-sinh-cdha-mau.jpg");
  await addFiles([file1, file2]);
  showToast("Đã thêm 2 ảnh phiếu xét nghiệm mẫu để thử nghiệm.");
}

function createCanvasSheet(title, rows, footerNote = "") {
  const canvas = document.createElement("canvas");
  canvas.width = 940;
  canvas.height = footerNote ? 780 : 660;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 2;
  ctx.strokeRect(16, 16, canvas.width - 32, canvas.height - 32);

  ctx.fillStyle = "#0f172a";
  ctx.font = "bold 22px sans-serif";
  ctx.fillText("BỆNH VIỆN ĐA KHOA — KHOA XÉT NGHIỆM, VI SINH & CĐHA", 40, 58);

  ctx.fillStyle = "#0d9488";
  ctx.font = "bold 19px sans-serif";
  ctx.fillText(title, 40, 92);

  const colX = [40, 320, 530, 690];
  let y = 136;

  rows.forEach((row, idx) => {
    if (idx === 0) {
      ctx.fillStyle = "#f1f5f9";
      ctx.fillRect(34, y - 24, canvas.width - 68, 34);
      ctx.fillStyle = "#0f172a";
      ctx.font = "bold 15px sans-serif";
    } else {
      ctx.fillStyle = "#1e293b";
      ctx.font = "15px sans-serif";
    }
    row.forEach((cell, cIdx) => {
      if (idx > 0 && cIdx === 1) {
        ctx.font = "bold 15px sans-serif";
      } else if (idx > 0) {
        ctx.font = "15px sans-serif";
      }
      ctx.fillText(cell, colX[cIdx], y);
    });
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(34, y + 10);
    ctx.lineTo(canvas.width - 34, y + 10);
    ctx.stroke();
    y += 36;
  });

  if (footerNote) {
    y += 14;
    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 15px sans-serif";
    const lines = footerNote.split("\n");
    lines.forEach((line) => {
      ctx.fillText(line, 40, y);
      y += 28;
    });
  }

  return canvas.toDataURL("image/jpeg", 0.94);
}

function dataUrlToFile(dataUrl, filename) {
  const [header, base64] = dataUrl.split(",");
  const mimeMatch = header.match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : "image/jpeg";
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new File([bytes], filename, { type: mime });
}

// Expose pure formatting helpers for automated QA tests when needed
window.__AI_EMR_API__ = {
  formatClinicalData,
  formatClinicalAnalysis,
  makeAbnormalValueSegments,
  detectAbnormalByRule,
  CLINICAL_EXTRACTION_SCHEMA
};

document.addEventListener("DOMContentLoaded", init);
