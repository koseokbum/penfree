import { describe, expect, it } from "vitest";
import { parseLabLine, summarizeCbc, summarizeLabs } from "./labs.ts";

// EMR에서 복사한 CBC 결과지(숫자는 예시). 칸 사이 공백을 그대로 둔다.
const CBC = `CBC & Automated WBC Differential Count
   WBC Count                    14.86            ▲      10^9/L           4.0~10.0
   RBC Count                    3.75             ▼      10^12/L          4.0~5.0
   Hemoglobin                   10.9             ▼      g/㎗              12.0~16.0
   Hematocrit                   35.0                    %                34.0~49.0
   Platelet count               167                     10^9/L           150~450
   WBC Diff. Count
  ‥Seg.-neutrophils             81.7                    %                50~75
  ‥Lymphocytes                  12.7                    %                20~44
  ‥Monocytes                    4.5                     %                2~9
  ‥Eosinophils                  0.7                     %                0~5
  ‥Basophils                    0.4                     %                0~3
  ‥ANC 계산                       12.14                   10^9/L
   Mean Corp Index
  ‥MCV                          93.3                    fl               84.1~99.1
  ‥MCH                          29.1                    pg               27.6~32.9
  ‥MCHC                         31.1             ▼      %                31.8~34.7`;

describe("CBC 결과지 요약", () => {
  it("결과지를 한 줄로 줄이고, 결과지의 ▲▼를 ↑↓로 붙인다", () => {
    expect(summarizeCbc(CBC)).toBe("CBC: WBC 14.86↑-Hb 10.9↓-PLT 167K (ANC 12.14)");
  });
  it("칸이 탭으로 나뉘어도 읽는다", () => {
    const tabbed = CBC.split("\n").map((l) => l.trim().replace(/\s{2,}/g, "\t")).join("\n");
    expect(summarizeCbc(tabbed)).toBe("CBC: WBC 14.86↑-Hb 10.9↓-PLT 167K (ANC 12.14)");
  });
  it("Windows 줄바꿈(CRLF)과 끝의 줄바꿈", () => {
    expect(summarizeCbc(CBC.replace(/\n/g, "\r\n") + "\r\n")).toBe("CBC: WBC 14.86↑-Hb 10.9↓-PLT 167K (ANC 12.14)\n");
  });
  it("ANC 줄이 없으면 WBC × Seg%로 계산한다", () => {
    const noAnc = CBC.split("\n").filter((l) => !l.includes("ANC")).join("\n");
    expect(summarizeCbc(noAnc)).toBe("CBC: WBC 14.86↑-Hb 10.9↓-PLT 167K (ANC 12.14)");
  });
  it("ANC도 Seg도 없으면 괄호를 붙이지 않는다", () => {
    const bare = CBC.split("\n").filter((l) => !/ANC|Seg/.test(l)).join("\n");
    expect(summarizeCbc(bare)).toBe("CBC: WBC 14.86↑-Hb 10.9↓-PLT 167K");
  });
  it("범위 밖이어도 결과지에 표시가 없으면 화살표를 붙이지 않는다", () => {
    expect(parseLabLine("  ‥Seg.-neutrophils             81.7                    %                50~75")?.result.flag).toBe("");
  });
  it("결과지가 아니면 null", () => {
    expect(summarizeCbc("WBC 14.86으로 올랐다")).toBeNull();
    expect(summarizeCbc("LEV 500mg bid")).toBeNull();
    expect(summarizeCbc("")).toBeNull();
    // 세 항목 중 하나라도 없으면 결과지로 보지 않는다.
    expect(summarizeCbc(CBC.split("\n").filter((l) => !l.includes("Platelet")).join("\n"))).toBeNull();
  });
  it("제목 줄과 묶음 줄은 건너뛴다", () => {
    expect(parseLabLine("CBC & Automated WBC Differential Count")).toBeNull();
    expect(parseLabLine("   WBC Diff. Count")).toBeNull();
  });
});

// EMR에서 복사한 신기능·전해질 결과지(bun.txt, 숫자는 예시). Windows 줄바꿈(CRLF) 그대로.
const CHEM = [
  "Urea Nitrogen                  15.2                    mg/dl",
  " Creatinine                     0.38             ▼      mg/dl",
  "  ‥IDMS-traceable MDRD-eGFR     162.1315",
  "     ..IDMS-traceable MDRD-eGFR  162.1315                ml/min/1.73㎡",
  "  ‥eGFR(CKD-EPI)                98.9668",
  " Na                             150.0                   mEq/L",
  " K                              4.2                     mEq/L",
].join("\r\n");

describe("전해질·신기능 결과지 요약", () => {
  it("BUN/Cr과 CKD-EPI eGFR, Na/K를 한 줄로 줄인다", () => {
    expect(summarizeLabs(CHEM)).toBe("Electrolytes: BUN/Cr 15.2/0.38↓ (eGFR 99), Na/K 150.0/4.2");
  });
  it("Cl·tCO2가 있으면 Na/K 뒤에 붙인다", () => {
    const more = CHEM + "\r\n Cl                             101                     mEq/L\r\n tCO2                           18             ▼      mmol/L";
    expect(summarizeLabs(more)).toBe("Electrolytes: BUN/Cr 15.2/0.38↓ (eGFR 99), Na/K/Cl/tCO2 150.0/4.2/101/18↓");
  });
  it("전해질만 있으면 Na/K만", () => {
    const lytes = CHEM.split("\r\n").slice(5).join("\r\n");
    expect(summarizeLabs(lytes)).toBe("Electrolytes: Na/K 150.0/4.2");
  });
  it("신기능만 있으면 BUN/Cr만", () => {
    const renal = CHEM.split("\r\n").slice(0, 5).join("\r\n");
    expect(summarizeLabs(renal)).toBe("Electrolytes: BUN/Cr 15.2/0.38↓ (eGFR 99)");
  });
  it("CBC와 함께 붙여 넣으면 두 줄", () => {
    expect(summarizeLabs(CBC + "\n" + CHEM)).toBe("CBC: WBC 14.86↑-Hb 10.9↓-PLT 167K (ANC 12.14)\nElectrolytes: BUN/Cr 15.2/0.38↓ (eGFR 99), Na/K 150.0/4.2");
  });
  it("CBC만 붙여 넣으면 전처럼 CBC 한 줄", () => {
    expect(summarizeLabs(CBC)).toBe("CBC: WBC 14.86↑-Hb 10.9↓-PLT 167K (ANC 12.14)");
  });
  it("짝이 안 맞거나 결과지가 아니면 null", () => {
    expect(summarizeLabs(" Na                             150.0                   mEq/L")).toBeNull();
    expect(summarizeLabs("K 4.2로 교정됨")).toBeNull();
    expect(summarizeLabs("LEV 500mg bid")).toBeNull();
  });
});
