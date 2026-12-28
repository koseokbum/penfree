import { describe, expect, it } from "vitest";
import { summarizeLabs } from "./labs.ts";
import { summarizeReports } from "./reports.ts";

// 지어낸 소견서다.
const CT = `CT Abdomen (Liver)  (enhance)  [검사일시:2026-01-02 09:10] XX (홍길동)
[FINDING]
Hepatic cyst in S6, r/o Hemangioma
Mild ascites

[CONCLUSION]
-

[RECOMMENDATION]
-`;

describe("소견서 정리", () => {
  it("날짜와 검사명 아래에 소견을 적고, 빈 항목과 장소·이름은 뺀다", () => {
    expect(summarizeReports(CT)).toBe("2026-01-02 CT Abdomen (Liver) (enhance)\n- Hepatic cyst in S6, r/o Hemangioma\n- Mild ascites");
  });
  it("결론과 권고에 글이 있으면 제목을 붙여 옮긴다", () => {
    const t = CT.replace("[CONCLUSION]\n-", "[CONCLUSION]\n1. Cyst\n2. Ascites").replace("[RECOMMENDATION]\n-", "[RECOMMENDATION]\n- F/U US");
    expect(summarizeReports(t)!.split("\n").slice(3)).toEqual(["Conclusion:", "- 1. Cyst", "- 2. Ascites", "Recommendation: F/U US"]);
  });
  it("소견 없이 결론만 있어도 옮긴다", () => {
    expect(summarizeReports("MRI Brain [검사일시:2026-01-03 10:00]\n[FINDING]\n-\n[CONCLUSION]\nNo acute lesion")).toBe("2026-01-03 MRI Brain\nConclusion: No acute lesion");
  });
  it("여러 소견서는 빈 줄로 나누고, 끝의 줄바꿈을 지킨다", () => {
    expect(summarizeReports(`\n${CT}\n\nChest PA [검사일시:2026-01-04]\n[FINDINGS] No active lesion\n`)).toBe(
      "2026-01-02 CT Abdomen (Liver) (enhance)\n- Hepatic cyst in S6, r/o Hemangioma\n- Mild ascites\n\n2026-01-04 Chest PA\n- No active lesion\n",
    );
  });
  it("모르는 제목이나 제목 없는 줄도 빠뜨리지 않는다", () => {
    expect(summarizeReports("CT Neck [검사일시:2026-01-05 08:00]\nLimited study\n[COMPARISON]\n2025-12-01 CT")).toBe("2026-01-05 CT Neck\n- Limited study\nComparison: 2025-12-01 CT");
  });
  it("소견서가 아니거나, 앞에 다른 글이 있거나, 소견이 비었으면 null", () => {
    expect(summarizeReports("그냥 쓴 글\n[FINDING]\nabc")).toBeNull();
    expect(summarizeReports(`외부 기록\n${CT}`)).toBeNull();
    expect(summarizeReports("CT Neck [검사일시:2026-01-05 08:00]\n[FINDING]\n-\n[CONCLUSION]\n-")).toBeNull();
    expect(summarizeReports("")).toBeNull();
  });
  it("검사 수치 요약과 겹치지 않는다", () => {
    expect(summarizeLabs(CT)).toBeNull();
    expect(summarizeReports("  WBC Count   14.86  ▲  10^9/L\n  Hemoglobin  10.9  ▼  g/dL")).toBeNull();
  });
});
