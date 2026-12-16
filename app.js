/**
 * AI in EMR — Trích Xuất Cận Lâm Sàng Từ Nhiều Hình Ảnh
 * Sử dụng Gemini Interactions API (v1/interactions) với Structured JSON Schema
 * và bộ định dạng tất định (deterministic formatter) chuẩn bệnh án Việt Nam.
 */

const STORAGE_KEY_API = "ai_emr_gemini_api_key";
const STORAGE_KEY_MODEL = "ai_emr_gemini_model";

// JSON Schema bắt buộc Gemini trả về đúng các trường cận lâm sàng hoặc null
const CLINICAL_EXTRACTION_SCHEMA = {
  type: "object",
  properties: {
    huyet_hoc: {
      type: "object",
      description: "Các chỉ số xét nghiệm Huyết học & Đông máu kèm đơn vị gốc trong ảnh.",
      properties: {
        wbc: { type: ["string", "null"], description: "Bạch cầu (WBC) kèm đơn vị, ví dụ: '12.4 G/L' hoặc '12.4 10^9/L'" },
        neu_abs: { type: ["string", "null"], description: "Số lượng tuyệt đối bạch cầu đa nhân trung tính (NEU# / Neutrophil#) kèm đơn vị, ví dụ: '9.2 G/L'" },
        neu_pct: { type: ["string", "null"], description: "Tỷ lệ phần trăm bạch cầu đa nhân trung tính (%NEU / NEU%), ví dụ: '74.2%'" },
        lym_abs: { type: ["string", "null"], description: "Số lượng tuyệt đối bạch cầu Lympho (LYM# / Lymphocyte#) kèm đơn vị, ví dụ: '1.8 G/L'" },
        lym_pct: { type: ["string", "null"], description: "Tỷ lệ phần trăm bạch cầu Lympho (%LYM / LYM%), ví dụ: '14.5%'" },
        hb: { type: ["string", "null"], description: "Hemoglobin (Hb / HGB) kèm đơn vị, ví dụ: '132 g/L' hoặc '13.2 g/dL'" },
        hct: { type: ["string", "null"], description: "Hematocrit (Hct / HCT) kèm đơn vị, ví dụ: '39.5%' hoặc '0.395 L/L'" },
        plt: { type: ["string", "null"], description: "Tiểu cầu (PLT) kèm đơn vị, ví dụ: '245 G/L'" },
        tq: { type: ["string", "null"], description: "Thời gian Prothrombin (TQ / PT giây hoặc PT%) kèm đơn vị, ví dụ: '12.8 giây' hoặc '12.8 s'" },
        tck: { type: ["string", "null"], description: "Thời gian thromboplastin từng phần hoạt hoá (TCK / aPTT / APTT) kèm đơn vị, ví dụ: '31.5 giây'" },
        inr: { type: ["string", "null"], description: "Chỉ số INR kèm đơn vị nếu có, ví dụ: '1.06'" },
        fibrinogen: { type: ["string", "null"], description: "Fibrinogen kèm đơn vị, ví dụ: '3.4 g/L'" }
      },
      required: [
        "wbc", "neu_abs", "neu_pct", "lym_abs", "lym_pct",
        "hb", "hct", "plt", "tq", "tck", "inr", "fibrinogen"
      ]
    },
    sinh_hoa: {
      type: "object",
      description: "Các chỉ số xét nghiệm Sinh hoá máu & Khí máu kèm đơn vị gốc trong ảnh.",
      properties: {
        ast: { type: ["string", "null"], description: "AST (GOT / SGOT) kèm đơn vị, ví dụ: '42 U/L'" },
        alt: { type: ["string", "null"], description: "ALT (GPT / SGPT) kèm đơn vị, ví dụ: '55 U/L'" },
        bilirubin_tp: { type: ["string", "null"], description: "Bilirubin toàn phần (Bilirubin TP / Total Bilirubin / T-Bil) kèm đơn vị" },
        bilirubin_tt: { type: ["string", "null"], description: "Bilirubin trực tiếp (Bilirubin TT / Direct Bilirubin / D-Bil) kèm đơn vị" },
        albumin: { type: ["string", "null"], description: "Albumin máu kèm đơn vị" },
        protein: { type: ["string", "null"], description: "Protein toàn phần (Protein / Total Protein) kèm đơn vị" },
        nh3: { type: ["string", "null"], description: "NH3 (Ammonia / Amoniac máu) kèm đơn vị" },
        ure: { type: ["string", "null"], description: "Ure máu (Urea / BUN) kèm đơn vị" },
        creatinin: { type: ["string", "null"], description: "Creatinin máu (Creatinine) kèm đơn vị" },
        troponin_t: { type: ["string", "null"], description: "Troponin T / hs-Troponin T kèm đơn vị" },
        ckmb: { type: ["string", "null"], description: "CK-MB (CKMB) kèm đơn vị" },
        ck: { type: ["string", "null"], description: "CK toàn phần (CPK / Creatine Kinase) kèm đơn vị" },
        probnp: { type: ["string", "null"], description: "NT-proBNP / proBNP kèm đơn vị" },
        crp: { type: ["string", "null"], description: "CRP / hs-CRP kèm đơn vị" },
        pct: { type: ["string", "null"], description: "Procalcitonin (PCT) kèm đơn vị" },
        lactate: { type: ["string", "null"], description: "Lactate máu (Acid Lactic) kèm đơn vị" },
        khi_mau: {
          type: ["object", "null"],
          description: "Thông số Khí máu (trả về null nếu không có phiếu khí máu trong ảnh). TẤT CẢ con số trong khí máu KHÔNG ghi đơn vị.",
          properties: {
            ph: { type: ["string", "null"], description: "Giá trị số pH (không đơn vị), ví dụ: '7.32'" },
            paco2: { type: ["string", "null"], description: "Giá trị số PaCO2 / pCO2 (không đơn vị), ví dụ: '28'" },
            pao2: { type: ["string", "null"], description: "Giá trị số PaO2 / pO2 (không đơn vị), ví dụ: '92'" },
            hco3: { type: ["string", "null"], description: "Giá trị số HCO3- / cHCO3- (không đơn vị), ví dụ: '14.2'" },
            be: { type: ["string", "null"], description: "Giá trị số BE / Base Excess giữ dấu +/- (không đơn vị), ví dụ: '-10.5' hoặc '+1.8'" },
            kali: { type: ["string", "null"], description: "Giá trị số Kali / K+ trên phiếu khí máu nếu có (không đơn vị), ví dụ: '3.8'" },
            ket_luan: {
              type: ["string", "null"],
              description: "Phân tích chuyên môn và kết luận khí máu ngắn gọn (toan/kiềm hô hấp hay chuyển hoá, mức độ bù trừ/rối loạn phối hợp, oxy máu, Kali nếu bất thường)"
            }
          },
          required: ["ph", "paco2", "pao2", "hco3", "be", "kali", "ket_luan"]
        }
      },
      required: [
        "ast", "alt", "bilirubin_tp", "bilirubin_tt", "albumin", "protein", "nh3",
        "ure", "creatinin", "troponin_t", "ckmb", "ck", "probnp",
        "crp", "pct", "lactate", "khi_mau"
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
          description: "Danh sách kết quả Xquang, CT, MRI có trong ảnh (trả về mảng rỗng [] nếu không có). Ghi rõ loại kỹ thuật và vùng chụp.",
          items: {
            type: "object",
            properties: {
              loai_va_vung: {
                type: "string",
                description: "Ghi rõ kỹ thuật + vùng chụp theo chuẩn: 'Xquang ngực', 'Xquang bụng', 'CT sọ', 'CT ngực', 'CT bụng', 'MRI sọ', 'MRI ngực', 'MRI lưng'..."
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
    }
  },
  required: ["huyet_hoc", "sinh_hoa", "chan_doan_hinh_anh"]
};

const SYSTEM_INSTRUCTION = `Bạn là chuyên gia trích xuất dữ liệu cận lâm sàng y khoa Việt Nam từ hình ảnh phiếu xét nghiệm và phiếu chẩn đoán hình ảnh để đưa vào Bệnh án điện tử (EMR).

QUY TẮC BẮT BUỘC:
1. Tổng hợp dữ liệu từ TẤT CẢ các hình ảnh người dùng cung cấp.
2. CHỈ trích xuất kết quả thực tế của bệnh nhân. TUYỆT ĐỐI KHÔNG lấy cột "Khoảng tham chiếu / Trị số bình thường / Reference range".
3. LUÔN LUÔN giữ nguyên ĐƠN VỊ gốc hiển thị trên hình ảnh đi kèm ngay sau con số cho tất cả xét nghiệm huyết học, sinh hoá thường quy (ví dụ: "12.5 G/L", "135 g/L", "39.8%", "12.4 giây", "92 µmol/L", "45 U/L", "420 pg/mL"). Không tự ý quy đổi đơn vị.
   NGOẠI LỆ DUY NHẤT — PHẦN KHÍ MÁU (khi_mau):
   - KHÔNG trích đơn vị cho các thông số khí máu (ph, paco2, pao2, hco3, be, kali chỉ ghi con số thuần tuý, ví dụ ph: "7.31", paco2: "28", pao2: "92", hco3: "14.2", be: "-10.8", kali: "3.8").
   - Hãy phân tích chuyên sâu kết quả khí máu và ghi vào trường ket_luan thật ngắn gọn, chuẩn lâm sàng: đánh giá toan/kiềm máu (pH < 7.35 hay > 7.45), rối loạn nguyên phát (hô hấp hay chuyển hoá), mức độ bù trừ (như công thức Winter trong toan chuyển hoá để xem có rối loạn hô hấp phối hợp không, cấp hay mạn), tình trạng oxy hoá máu (PaO2, hoặc P/F nếu có FiO2) và rối loạn Kali đi kèm nếu có.
4. KHÔNG lặp lại tên chỉ số bên trong giá trị (ví dụ trường wbc chỉ trả về "12.5 G/L", không trả về "WBC: 12.5 G/L").
5. Đối chiếu đúng tên viết tắt tương đương trên phiếu xét nghiệm Việt Nam:
   - WBC = Tổng số bạch cầu; NEU# = neu_abs; NEU% / %NEU = neu_pct; LYM# = lym_abs; LYM% / %LYM = lym_pct.
   - Hb = HGB / Huyết sắc tố; Hct = HCT / Hematocrit; PLT = Tiểu cầu.
   - TQ = PT (giây, s); TCK = aPTT / APTT; INR = INR; Fibrinogen = Fib.
   - AST = GOT / SGOT; ALT = GPT / SGPT; Bilirubin TP = Bilirubin toàn phần / T-Bil; Bilirubin TT = Bilirubin trực tiếp / D-Bil; Protein = Protein toàn phần / TP; NH3 = Ammonia.
   - Ure = Urea; Creatinin = Creatinine; troponin T = Troponin T / hs-Troponin T; CKMB = CK-MB; CK = CPK / Creatine Kinase; proBNP = NT-proBNP / proBNP.
   - CRP = CRP / hs-CRP; PCT = Procalcitonin; Lactate = Lactat / Acid lactic (nếu Lactate nằm trên phiếu khí máu, vẫn điền vào trường lactate kèm đơn vị).
6. Chẩn đoán hình ảnh:
   - Siêu âm bụng, Siêu âm tim, Siêu âm khác: trích phần KẾT LUẬN ngắn gọn kèm các số đo quan trọng + đơn vị (như EF 62%, PAPs 28 mmHg...).
   - Xquang / CT / MRI (trường xquang_ct_mri): tách từng phiếu chụp thành phần tử riêng và ghi rõ loại kỹ thuật + vùng chụp ngắn gọn ở loai_va_vung theo đúng mẫu:
     + Nếu là X-quang (X-quang tim phổi, XQ ngực thẳng...): ghi "Xquang ngực", "Xquang bụng", "Xquang cột sống..." (luôn dùng chữ "Xquang").
     + Nếu là CT-Scanner / Cắt lớp vi tính (CLVT): ghi "CT sọ" (cho CT sọ não), "CT ngực" (cho CT lồng ngực), "CT bụng" (cho CT ổ bụng), hoặc vùng tương ứng.
     + Nếu là MRI / Cộng hưởng từ (CHT): ghi "MRI sọ" (cho MRI sọ não), "MRI ngực", "MRI lưng" (cho MRI cột sống lưng / thắt lưng), hoặc vùng tương ứng.
7. Nếu bất kỳ chỉ số hoặc mục nào KHÔNG xuất hiện trong các hình ảnh, BẮT BUỘC trả về null (hoặc [] cho xquang_ct_mri). Tuyệt đối không bịa số liệu, không trả về "Không có" hay "N/A".`;

// State
const state = {
  images: [], // { id, name, dataUrl, base64, mimeType, width, height }
  lastExtractedJson: null,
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

  headingStyleSelect: document.getElementById("headingStyleSelect"),
  bulletStyleSelect: document.getElementById("bulletStyleSelect"),
  previewDemoOutputBtn: document.getElementById("previewDemoOutputBtn"),
  copyBtn: document.getElementById("copyBtn"),
  copyBtnText: document.getElementById("copyBtnText"),
  downloadTxtBtn: document.getElementById("downloadTxtBtn"),

  alertBox: document.getElementById("alertBox"),
  statsBar: document.getElementById("statsBar"),
  statDetected: document.getElementById("statDetected"),
  statTime: document.getElementById("statTime"),
  statTokens: document.getElementById("statTokens"),

  outputTextarea: document.getElementById("outputTextarea"),
  visualPreviewContainer: document.getElementById("visualPreviewContainer"),
  visualPreviewContent: document.getElementById("visualPreviewContent"),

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
  const savedModel = localStorage.getItem(STORAGE_KEY_MODEL) || "gemini-4-hydrogen";

  els.apiKeyInput.value = savedKey;
  if ([...els.modelSelect.options].some((o) => o.value === savedModel)) {
    els.modelSelect.value = savedModel;
  }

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
    // Bản Public đã gắn GEMINI_API_KEY trên Cloudflare: người dùng không cần nhập gì cả!
    els.settingsPanel.hidden = true;
    els.settingsBtnLabel.textContent = "Tuỳ chọn AI (Sẵn sàng)";
    els.apiKeyLabelText.textContent = "API Key cá nhân (Không bắt buộc — Đã có sẵn AI hệ thống)";
    els.apiKeyInput.placeholder = "Để trống để dùng AI tích hợp sẵn của trang web...";
    els.apiKeyHintText.textContent = "Hệ thống đã tích hợp sẵn API Key bảo mật trên máy chủ. Bạn có thể sử dụng ngay.";
  } else if (state.serverProxyAvailable && !savedKey) {
    // Đã đưa lên Cloudflare nhưng admin chưa thêm biến GEMINI_API_KEY
    els.settingsPanel.hidden = false;
    els.settingsBtnLabel.textContent = "Cấu hình AI";
    els.apiKeyLabelText.textContent = "Gemini API Key (Hoặc cài GEMINI_API_KEY trên Cloudflare)";
    els.apiKeyInput.placeholder = "Nhập tạm API Key hoặc cấu hình biến GEMINI_API_KEY trên Cloudflare...";
    els.apiKeyHintText.textContent = "Mẹo cho Admin: Thêm biến môi trường GEMINI_API_KEY trong Cloudflare -> Settings -> Variables and Secrets để mọi người dùng không cần nhập key.";
  } else if (!savedKey) {
    // Chạy offline trực tiếp từ file:// trên máy tính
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
    if (e.target === els.apiKeyInput || e.target === els.outputTextarea) return;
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

  // Clear images
  els.clearImagesBtn.addEventListener("click", () => {
    state.images = [];
    renderGallery();
  });

  // Sample Demo Images
  els.loadSampleBtn.addEventListener("click", async () => {
    await generateSampleMedicalImages();
  });

  // Preview Demo Output Format
  els.previewDemoOutputBtn.addEventListener("click", () => {
    const sampleData = {
      huyet_hoc: {
        wbc: "13.6 G/L",
        neu_abs: "10.7 G/L",
        neu_pct: "78.7%",
        lym_abs: "1.8 G/L",
        lym_pct: "13.2%",
        hb: "134 g/L",
        hct: "40.2%",
        plt: "248 G/L",
        tq: "12.6 giây",
        tck: "31.4 giây",
        inr: "1.04",
        fibrinogen: "3.6 g/L"
      },
      sinh_hoa: {
        ast: "48 U/L",
        alt: "56 U/L",
        bilirubin_tp: "17.4 µmol/L",
        bilirubin_tt: "5.1 µmol/L",
        albumin: "37.5 g/L",
        protein: "69 g/L",
        nh3: null,
        ure: "6.9 mmol/L",
        creatinin: "96 µmol/L",
        troponin_t: "16 ng/L",
        ckmb: null,
        ck: null,
        probnp: "420 pg/mL",
        crp: "42.5 mg/L",
        pct: "0.68 ng/mL",
        lactate: "2.2 mmol/L",
        khi_mau: {
          ph: "7.31",
          paco2: "28",
          pao2: "92",
          hco3: "14.2",
          be: "-10.8",
          kali: "3.8",
          ket_luan: "Toan chuyển hoá có bù trừ hô hấp phù hợp, không giảm oxy máu"
        }
      },
      chan_doan_hinh_anh: {
        sieu_am_bung: "Gan nhiễm mỡ độ I, túi mật thành không dày, không có dịch ổ bụng.",
        sieu_am_tim: "Chức năng tâm thu thất trái bảo tồn, EF 61%, PAPs 26 mmHg.",
        sieu_am_khac: null,
        xquang_ct_mri: [
          {
            loai_va_vung: "Xquang ngực",
            ket_qua: "Bóng tim không to, mờ không đồng nhất đáy phổi phải."
          },
          {
            loai_va_vung: "CT sọ",
            ket_qua: "Chưa ghi nhận tổn thương xuất huyết hay nhồi máu nhu mô não."
          }
        ]
      }
    };

    state.lastExtractedJson = sampleData;
    applyFormattedOutput();
    els.statsBar.hidden = false;
    els.statDetected.textContent = "Chế độ xem mẫu định dạng (ẩn tự động các chỉ số không có như NH3, CKMB, CK, Siêu âm khác, CT/MRI)";
    els.statTime.textContent = "0.0s";
    els.statTokens.textContent = "Mẫu minh hoạ";
    showToast("Đã hiển thị định dạng đầu ra mẫu.");
  });

  // Format style toggles re-render immediately
  els.headingStyleSelect.addEventListener("change", () => {
    if (state.lastExtractedJson) applyFormattedOutput();
  });

  els.bulletStyleSelect.addEventListener("change", () => {
    if (state.lastExtractedJson) applyFormattedOutput();
  });

  els.outputTextarea.addEventListener("input", () => {
    const hasText = els.outputTextarea.value.trim().length > 0;
    els.copyBtn.disabled = !hasText;
    els.downloadTxtBtn.disabled = !hasText;
  });

  // Extract
  els.extractBtn.addEventListener("click", runExtraction);

  // Copy & Download
  els.copyBtn.addEventListener("click", async () => {
    const text = els.outputTextarea.value;
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      els.copyBtnText.textContent = "Đã sao chép!";
      showToast("Đã sao chép văn bản vào Clipboard.");
      setTimeout(() => {
        els.copyBtnText.textContent = "Sao chép Text";
      }, 1800);
    } catch {
      els.outputTextarea.select();
      document.execCommand("copy");
      showToast("Đã sao chép văn bản.");
    }
  });

  els.downloadTxtBtn.addEventListener("click", () => {
    const text = els.outputTextarea.value;
    if (!text) return;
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
    const model = els.modelSelect.value || "gemini-4-hydrogen";
    const inputParts = [
      {
        type: "text",
        text: `Hãy đọc kỹ toàn bộ ${state.images.length} hình ảnh cận lâm sàng đính kèm và trích xuất chính xác các chỉ số kèm đơn vị gốc trên ảnh theo schema JSON.`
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
    if (state.serverProxyAvailable) {
      // Gọi qua Cloudflare Backend (_worker.js) để dùng GEMINI_API_KEY giấu kín trên Server
      const headers = { "Content-Type": "application/json" };
      if (customApiKey) {
        headers["x-custom-api-key"] = customApiKey;
      }
      response = await fetch("/api/extract", {
        method: "POST",
        headers,
        body: JSON.stringify(payload)
      });
    } else {
      // Chế độ chạy file offline trên máy tính cá nhân
      response = await fetch("https://generativelanguage.googleapis.com/v1/interactions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": customApiKey
        },
        body: JSON.stringify(payload)
      });

      if (response.status === 404) {
        response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": customApiKey
          },
          body: JSON.stringify(payload)
        });
      }
    }

    const resultJson = await response.json();
    if (!response.ok) {
      const apiMsg = resultJson?.error?.message || `Lỗi HTTP ${response.status}`;
      throw new Error(apiMsg);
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
    els.statDetected.textContent = `Phát hiện ${formatted.fieldCount} thông số / ${formatted.sectionCount} đề mục`;
    els.statTime.textContent = `Thời gian: ${elapsedSec}s (${state.images.length} ảnh)`;
    els.statTokens.textContent = totalTokens ? `Tokens: ${totalTokens.toLocaleString("vi-VN")}` : `Model: ${model}`;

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

function setExtractingState(loading) {
  state.isExtracting = loading;
  els.extractBtn.disabled = loading || state.images.length === 0;
  els.extractIcon.hidden = loading;
  els.extractSpinner.hidden = !loading;
  els.extractBtnText.textContent = loading
    ? `Đang phân tích ${state.images.length} hình ảnh...`
    : "Trích xuất dữ liệu cận lâm sàng";
}

/**
 * Trích xuất output_text từ đối tượng Interaction theo chuẩn Gemini Interactions API (steps -> model_output)
 */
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

// Deterministic Clinical Formatter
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

function formatBloodGasLine(km) {
  if (!km || typeof km !== "object") return null;
  const ph = stripUnitFromNumber(km.ph);
  const paco2 = stripUnitFromNumber(km.paco2);
  const pao2 = stripUnitFromNumber(km.pao2);
  const hco3 = stripUnitFromNumber(km.hco3);
  const be = stripUnitFromNumber(km.be);
  const kali = stripUnitFromNumber(km.kali);
  const ketLuan = cleanVal(km.ket_luan, "Kết luận");

  if (!ph && !paco2 && !pao2 && !hco3) return null;

  const abcd = [ph || "-", paco2 || "-", pao2 || "-", hco3 || "-"].join(" / ");
  const extras = [];
  if (be) extras.push(`BE: ${be}`);
  if (kali) extras.push(`Kali: ${kali}`);
  const parenPart = extras.length > 0 ? ` (${extras.join(" ")})` : "";
  const conclusionPart = ketLuan ? ` => Kết luận: ${ketLuan}` : "";

  return `Khí máu: ${abcd}${parenPart}${conclusionPart}`;
}

function normalizeImagingTitle(rawTitle) {
  let title = cleanVal(rawTitle);
  if (!title) return "CT/MRI";
  title = title.replace(/:\s*$/, "").trim();
  title = title.replace(/^x[\s-]*quang\b/i, "Xquang");
  return title;
}

function buildLabeledLine(pairs) {
  const parts = [];
  for (const [label, rawVal] of pairs) {
    const v = cleanVal(rawVal, label);
    if (v) {
      parts.push(`${label}: ${v}`);
    }
  }
  return parts;
}

function formatClinicalData(data, { headingStyle = "clean", bulletPrefix = "- " } = {}) {
  const hh = data?.huyet_hoc || {};
  const sh = data?.sinh_hoa || {};
  const cdha = data?.chan_doan_hinh_anh || {};

  let fieldCount = 0;
  const sections = [];

  // ================= MỤC 1: HUYẾT HỌC =================
  const hhBullets = [];

  // Gạch đầu dòng 1: WBC - NEU (%Neu) - Lympho (%Lym)
  const hhLine1 = [];
  const wbc = cleanVal(hh.wbc, "WBC");
  if (wbc) {
    hhLine1.push(`WBC: ${wbc}`);
    fieldCount++;
  }

  const neuAbs = cleanVal(hh.neu_abs, "NEU");
  const neuPct = normalizePercent(hh.neu_pct);
  if (neuAbs && neuPct) {
    hhLine1.push(neuAbs.includes("(") ? `NEU: ${neuAbs}` : `NEU: ${neuAbs} (${neuPct})`);
    fieldCount++;
  } else if (neuAbs) {
    hhLine1.push(`NEU: ${neuAbs}`);
    fieldCount++;
  } else if (neuPct) {
    hhLine1.push(`NEU: ${neuPct}`);
    fieldCount++;
  }

  const lymAbs = cleanVal(hh.lym_abs, "Lympho");
  const lymPct = normalizePercent(hh.lym_pct);
  if (lymAbs && lymPct) {
    hhLine1.push(lymAbs.includes("(") ? `Lympho: ${lymAbs}` : `Lympho: ${lymAbs} (${lymPct})`);
    fieldCount++;
  } else if (lymAbs) {
    hhLine1.push(`Lympho: ${lymAbs}`);
    fieldCount++;
  } else if (lymPct) {
    hhLine1.push(`Lympho: ${lymPct}`);
    fieldCount++;
  }

  if (hhLine1.length > 0) hhBullets.push(hhLine1.join(" - "));

  // Gạch đầu dòng 2: Hb - Hct
  const hhLine2 = buildLabeledLine([
    ["Hb", hh.hb],
    ["Hct", hh.hct]
  ]);
  fieldCount += hhLine2.length;
  if (hhLine2.length > 0) hhBullets.push(hhLine2.join(" - "));

  // Gạch đầu dòng 3: PLT - TQ - TCK - INR - Fibrinogen
  const hhLine3 = buildLabeledLine([
    ["PLT", hh.plt],
    ["TQ", hh.tq],
    ["TCK", hh.tck],
    ["INR", hh.inr],
    ["Fibrinogen", hh.fibrinogen]
  ]);
  fieldCount += hhLine3.length;
  if (hhLine3.length > 0) hhBullets.push(hhLine3.join(" - "));

  if (hhBullets.length > 0) {
    sections.push({
      fixedIndex: 1,
      title: "Huyết học",
      bullets: hhBullets
    });
  }

  // ================= MỤC 2: SINH HOÁ =================
  const shBullets = [];

  // Gạch đầu dòng 1: AST - ALT - Bilirubin TP - Bilirubin TT - Albumin - Protein - NH3
  const shLine1 = buildLabeledLine([
    ["AST", sh.ast],
    ["ALT", sh.alt],
    ["Bilirubin TP", sh.bilirubin_tp],
    ["Bilirubin TT", sh.bilirubin_tt],
    ["Albumin", sh.albumin],
    ["Protein", sh.protein],
    ["NH3", sh.nh3]
  ]);
  fieldCount += shLine1.length;
  if (shLine1.length > 0) shBullets.push(shLine1.join(" - "));

  // Gạch đầu dòng 2: Ure - Creatinin
  const shLine2 = buildLabeledLine([
    ["Ure", sh.ure],
    ["Creatinin", sh.creatinin]
  ]);
  fieldCount += shLine2.length;
  if (shLine2.length > 0) shBullets.push(shLine2.join(" - "));

  // Gạch đầu dòng 3: troponin T - CKMB - CK - proBNP
  const shLine3 = buildLabeledLine([
    ["troponin T", sh.troponin_t],
    ["CKMB", sh.ckmb],
    ["CK", sh.ck],
    ["proBNP", sh.probnp]
  ]);
  fieldCount += shLine3.length;
  if (shLine3.length > 0) shBullets.push(shLine3.join(" - "));

  // Gạch đầu dòng 4: CRP - PCT - Lactate
  const shLine4 = buildLabeledLine([
    ["CRP", sh.crp],
    ["PCT", sh.pct],
    ["Lactate", sh.lactate]
  ]);
  fieldCount += shLine4.length;
  if (shLine4.length > 0) shBullets.push(shLine4.join(" - "));

  // Gạch đầu dòng 5: Khí máu: a / b / c / d (BE: ... Kali: ...) => Kết luận: ...
  const khiMauLine = formatBloodGasLine(sh.khi_mau);
  if (khiMauLine) {
    shBullets.push(khiMauLine);
    fieldCount++;
  }

  if (shBullets.length > 0) {
    sections.push({
      fixedIndex: 2,
      title: "Sinh hoá",
      bullets: shBullets
    });
  }

  // ================= MỤC 3: CHẨN ĐOÁN HÌNH ẢNH =================
  const cdhaBullets = [];
  const ultrasoundPairs = [
    ["Siêu âm bụng", cdha.sieu_am_bung],
    ["Siêu âm tim", cdha.sieu_am_tim],
    ["Siêu âm khác", cdha.sieu_am_khac]
  ];

  for (const [label, rawVal] of ultrasoundPairs) {
    const v = cleanVal(rawVal, label);
    if (v) {
      cdhaBullets.push(`${label}: ${v}`);
      fieldCount++;
    }
  }

  const imagingList = Array.isArray(cdha.xquang_ct_mri) ? cdha.xquang_ct_mri : [];
  for (const item of imagingList) {
    if (!item || typeof item !== "object") continue;
    const label = normalizeImagingTitle(item.loai_va_vung);
    const v = cleanVal(item.ket_qua, label);
    if (v) {
      cdhaBullets.push(`${label}: ${v}`);
      fieldCount++;
    }
  }

  if (cdhaBullets.length > 0) {
    sections.push({
      fixedIndex: 3,
      title: "Chẩn đoán hình ảnh",
      bullets: cdhaBullets
    });
  }

  // Build plain text
  const textBlocks = sections.map((sec, idx) => {
    let heading = `${sec.title}:`;
    if (headingStyle === "muc") {
      heading = `Mục ${sec.fixedIndex}: ${sec.title}:`;
    } else if (headingStyle === "numbered") {
      heading = `${idx + 1}. ${sec.title}:`;
    }
    const lines = sec.bullets.map((b) => `${bulletPrefix}${b}`);
    return [heading, ...lines].join("\n");
  });

  return {
    text: textBlocks.join("\n\n"),
    sections,
    fieldCount,
    sectionCount: sections.length
  };
}

function applyFormattedOutput() {
  if (!state.lastExtractedJson) return { text: "", sections: [], fieldCount: 0, sectionCount: 0 };

  const formatted = formatClinicalData(state.lastExtractedJson, {
    headingStyle: els.headingStyleSelect.value,
    bulletPrefix: els.bulletStyleSelect.value
  });

  els.outputTextarea.value = formatted.text;
  const hasText = formatted.text.trim().length > 0;
  els.copyBtn.disabled = !hasText;
  els.downloadTxtBtn.disabled = !hasText;

  renderVisualPreview(formatted.sections);
  return formatted;
}

function renderVisualPreview(sections) {
  if (!sections.length) {
    els.visualPreviewContainer.hidden = true;
    els.visualPreviewContent.innerHTML = "";
    return;
  }

  els.visualPreviewContent.innerHTML = "";
  sections.forEach((sec) => {
    const card = document.createElement("div");
    card.className = "preview-section-card";

    const title = document.createElement("div");
    title.className = "preview-section-title";
    title.textContent = `${sec.title}:`;

    const ul = document.createElement("ul");
    ul.className = "preview-bullet-list";
    sec.bullets.forEach((b) => {
      const li = document.createElement("li");
      li.textContent = b;
      ul.appendChild(li);
    });

    card.append(title, ul);
    els.visualPreviewContent.appendChild(card);
  });

  els.visualPreviewContainer.hidden = false;
}

// Generate 2 realistic synthetic medical lab & ultrasound images on HTML5 Canvas for easy testing
async function generateSampleMedicalImages() {
  const sheet1 = createCanvasSheet("PHIẾU KẾT QUẢ XÉT NGHIỆM HUYẾT HỌC & ĐÔNG MÁU", [
    ["Tên xét nghiệm", "Kết quả", "Đơn vị", "Khoảng tham chiếu"],
    ["WBC (Bạch cầu)", "14.2", "G/L", "4.0 - 10.0"],
    ["NEU#", "11.1", "G/L", "2.0 - 6.9"],
    ["NEU%", "78.2", "%", "37 - 80"],
    ["LYM#", "1.9", "G/L", "0.6 - 3.4"],
    ["LYM%", "13.4", "%", "10 - 50"],
    ["HGB (Hb)", "128", "g/L", "120 - 160"],
    ["HCT (Hct)", "38.5", "%", "36 - 48"],
    ["PLT (Tiểu cầu)", "235", "G/L", "150 - 450"],
    ["PT (TQ)", "13.1", "giây", "11.0 - 14.5"],
    ["INR", "1.08", "", "0.85 - 1.20"],
    ["aPTT (TCK)", "32.0", "giây", "26.0 - 38.0"],
    ["Fibrinogen", "3.8", "g/L", "2.0 - 4.0"]
  ]);

  const sheet2 = createCanvasSheet("PHIẾU SINH HOÁ, KHÍ MÁU & CHẨN ĐOÁN HÌNH ẢNH", [
    ["Hạng mục", "Kết quả", "Đơn vị", "Tham chiếu"],
    ["AST (GOT)", "54", "U/L", "< 37"],
    ["ALT (GPT)", "62", "U/L", "< 40"],
    ["Bilirubin toàn phần", "19.5", "µmol/L", "< 21.0"],
    ["Albumin", "36.8", "g/L", "35 - 50"],
    ["Ure", "7.4", "mmol/L", "2.5 - 7.5"],
    ["Creatinin", "104", "µmol/L", "62 - 115"],
    ["CRP", "48.0", "mg/L", "< 5.0"],
    ["Lactate", "2.4", "mmol/L", "0.5 - 2.2"],
    ["Khí máu: pH / PaCO2 / PaO2", "7.31 / 28 / 92", "mmHg", "7.35 - 7.45"],
    ["Khí máu: HCO3- / BE / K+", "14.2 / -10.8 / 3.8", "mmol/L", "22 - 26"]
  ], "SIÊU ÂM TIM: Chức năng tâm thu thất trái bảo tồn, EF 60%, PAPs 27 mmHg.\nX-QUANG NGỰC THẲNG: Bóng tim không to, mờ đáy phổi phải.\nCT SỌ NÃO: Chưa ghi nhận xuất huyết hay nhồi máu nhu mô não.");

  const file1 = await dataUrlToFile(sheet1, "phieu-huyet-hoc-mau.jpg");
  const file2 = await dataUrlToFile(sheet2, "phieu-sinh-hoa-sieu-am-mau.jpg");
  await addFiles([file1, file2]);
  showToast("Đã thêm 2 ảnh phiếu xét nghiệm mẫu để thử nghiệm.");
}

function createCanvasSheet(title, rows, footerNote = "") {
  const canvas = document.createElement("canvas");
  canvas.width = 920;
  canvas.height = footerNote ? 740 : 640;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 2;
  ctx.strokeRect(16, 16, canvas.width - 32, canvas.height - 32);

  ctx.fillStyle = "#0f172a";
  ctx.font = "bold 22px sans-serif";
  ctx.fillText("BỆNH VIỆN ĐA KHOA — KHOA XÉT NGHIỆM & CĐHA", 40, 58);

  ctx.fillStyle = "#0d9488";
  ctx.font = "bold 19px sans-serif";
  ctx.fillText(title, 40, 92);

  const colX = [40, 340, 500, 660];
  let y = 136;

  rows.forEach((row, idx) => {
    if (idx === 0) {
      ctx.fillStyle = "#f1f5f9";
      ctx.fillRect(34, y - 24, canvas.width - 68, 34);
      ctx.fillStyle = "#0f172a";
      ctx.font = "bold 16px sans-serif";
    } else {
      ctx.fillStyle = "#1e293b";
      ctx.font = "16px sans-serif";
    }
    row.forEach((cell, cIdx) => {
      if (idx > 0 && cIdx === 1) {
        ctx.font = "bold 16px sans-serif";
      } else if (idx > 0) {
        ctx.font = "16px sans-serif";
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
    ctx.font = "bold 16px sans-serif";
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

document.addEventListener("DOMContentLoaded", init);
