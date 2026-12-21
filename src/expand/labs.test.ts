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

// EMR에서 복사한 일반화학 결과지(숫자는 예시).
const BLOOD = `Total Protein                  7.0                     g/dl
 Albumin                        4.2                     g/dl
 Glucose                        92                      mg/dl
 Total Bilirubin                0.54                    mg/dl
 AST(GOT)                       22                      IU/L
 ALT(GPT)                       9                       IU/L
 LDH                            192                     U/L
 CPK                            62                      U/L
 Amylase                        95.0             ▲      U/L
 Urea Nitrogen                  9.2                     mg/dl
 Creatinine                     0.71                    mg/dl
  ‥IDMS-traceable MDRD-eGFR     79.2068
     ..IDMS-traceable MDRD-eGFR  79.2068                 ml/min/1.73㎡
  ‥eGFR(CKD-EPI)                80.6965
 Na                             137.8                   mEq/L
 K                              4.4                     mEq/L
 Cl                             102.4                   mEq/L`;

describe("일반화학 결과지 요약", () => {
  const LINE = "Blood chemistry: TP/Alb 7.0/4.2, Glu 92, T.bil 0.54, AST/ALT 22/9, LDH 192, CPK 62, Amylase 95.0↑, BUN/Cr 9.2/0.71 (eGFR 81), Na/K/Cl 137.8/4.4/102.4";
  it("일반화학 항목이 있으면 신기능·전해질까지 Blood chemistry 한 줄로 줄인다", () => {
    expect(summarizeLabs(BLOOD)).toBe(LINE);
  });
  it("칸이 탭으로 나뉘어도, Windows 줄바꿈이어도 읽는다", () => {
    const tabbed = BLOOD.split("\n").map((l) => l.trim().replace(/\s{2,}/g, "\t")).join("\r\n");
    expect(summarizeLabs(tabbed + "\r\n")).toBe(LINE + "\n");
  });
  it("있는 항목만 쓴다. 짝의 한쪽만 있어도 쓴다", () => {
    const some = BLOOD.split("\n").filter((l) => /AST|Albumin|Urea|^ K /.test(l)).join("\n");
    expect(summarizeLabs(some)).toBe("Blood chemistry: Alb 4.2, AST 22, BUN 9.2, K 4.4");
  });
  it("CBC와 함께 붙여 넣으면 두 줄", () => {
    expect(summarizeLabs(CBC + "\n" + BLOOD)).toBe("CBC: WBC 14.86↑-Hb 10.9↓-PLT 167K (ANC 12.14)\n" + LINE);
  });
  it("항목이 하나뿐이거나 결과지가 아니면 null", () => {
    expect(summarizeLabs(" Glucose                        92                      mg/dl")).toBeNull();
    expect(summarizeLabs("AST 22, ALT 9로 정상")).toBeNull();
    expect(summarizeLabs("CK-MB                          1.2                     ng/ml\n Glucose                        92                      mg/dl")).toBeNull();
  });
});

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
