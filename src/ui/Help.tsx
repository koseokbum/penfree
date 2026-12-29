import { useRef } from "react";
import { downloadText } from "../download.ts";
import { isDesktop, isMac } from "./desktop.ts";
import { toMarkdown } from "./markdown.ts";

/** 사용법. 처음 쓰는 의사가 위에서부터 읽으면 바로 쓸 수 있게, 진료 흐름 순서로 쉬운 말로 적는다(자세한 것은 README). */
export function Help() {
  const guide = useRef<HTMLDivElement>(null);
  const download = () => {
    if (guide.current) downloadText("EasyTypewriterForVincent-사용법.md", toMarkdown(guide.current), "text/markdown;charset=utf-8");
  };
  return (
    <div className="guide" ref={guide}>
      <button type="button" className="guide-dl" data-md="skip" title="이 사용법을 Markdown(.md) 파일로 내려받는다." onClick={download}>
        Markdown으로 내려받기
      </button>
      <h1>사용법</h1>
      <p className="preface">
        쓰는 행위는 의료인의 숙명인 것 같습니다. 이 간단한 앱은 빈센트 의료인들의 기록 작업에 도움을 주고자 만들었습니다. 쓰기가 편해지면 시간도 줄고 스트레스도 줄일 수
        있어, 결국에는 환자들께 더 많은 에너지를 쏟을 수 있을 것이라 믿습니다.
      </p>
      <p className="lead">
        진료 기록을 큰 글씨의 메모장에 편하게 쓰고, 다 쓴 글을 복사해서 EMR에 붙여 넣는 도구입니다. 날짜, 약어, 자주 쓰는 문장은 몇 글자만 쳐도
        자동으로 완성됩니다. 이 설명은 <b>Chrome</b>이나 <b>Firefox</b> 브라우저에서 쓰는 것을 전제로 합니다.
      </p>

      <section className="intro">
        <h2>이런 불편을 줄이려고 만들었습니다</h2>
        <ul>
          <li>EMR의 글씨가 작아서 잘 보이지 않는다. → 글씨를 원하는 만큼 키워서 씁니다.</li>
          <li>날짜와 시각을 일일이 치기 번거롭다. → <code>t</code> 한 글자가 오늘 날짜가 됩니다.</li>
          <li>약어로 빨리 쓰고 싶지만 기록에는 정식 용어를 남기고 싶다. → 약어를 치면 정식 용어로 바뀝니다.</li>
          <li>신경학적 검사처럼 매번 같은 틀을 다시 쓴다. → 틀을 등록해 두고 한 번에 불러옵니다.</li>
          <li>검사 결과를 옮겨 적기 번거롭다. → 결과지를 붙여 넣으면 한 줄로 정리됩니다.</li>
        </ul>
      </section>

      <section>
        <h2>1. 기본 순서: 쓰고 → 복사하고 → EMR에 붙여 넣기</h2>
        <ul>
          <li>
            <b>노트패드</b> 화면에는 글 쓰는 칸이 <b>세 개</b> 있고, 그 아래에 미리 정한 내용이 들어 있는 <b>항상 보임</b> 칸이 왼쪽과 오른쪽에 있습니다. 칸마다 탭이 두 개입니다(8번). 위 세 칸은 EMR 경과기록의 세 칸에 하나씩 맞춰 쓰면 됩니다. 필요 없는 칸은 오른쪽 위의 <b>×</b>로 닫아
            한두 칸만 쓸 수 있습니다(9번).
          </li>
          <li>다 썼으면 칸 오른쪽 위의 <b>복사</b>를 누르고, EMR의 해당 칸에서 <kbd>Ctrl</kbd>+<kbd>V</kbd>로 붙여 넣습니다.</li>
          <li>다음 환자로 넘어갈 때는 <b>새로 쓰기</b>를 눌러 모든 칸을 한꺼번에 비웁니다. "항상 보임" 칸은 처음 내용으로 돌아갑니다.</li>
        </ul>
        <p className="note-line">
          <b>쓴 글은 어디에도 저장되지 않습니다.</b> 창을 닫거나 새로고침하면 사라지므로, 다 쓰면 바로 EMR에 붙여 넣으세요.
        </p>
      </section>

      <section>
        <h2>2. 날짜와 기간을 빨리 넣기</h2>
        <p>
          아래 글자를 치고 <kbd>스페이스</kbd>나 <kbd>Enter</kbd>를 누르면 바뀝니다. <b>한/영을 바꿀 필요가 없습니다.</b> 한글 상태에서 같은 자리의
          글쇠(예: <code>t</code> 자리의 <code>ㅅ</code>)를 쳐도 똑같이 바뀝니다.
        </p>
        <table>
          <thead>
            <tr>
              <th>치는 글자</th>
              <th>한글 상태에서는</th>
              <th>바뀌는 내용</th>
            </tr>
          </thead>
          <tbody>
            <tr><td><code>t</code></td><td><code>ㅅ</code></td><td>오늘 날짜 (예: 2026-12-21)</td></tr>
            <tr><td><code>d</code> · <code>dd</code> · <code>ddd</code></td><td><code>ㅇ</code> · <code>ㅇㅇ</code> · <code>ㅇㅇㅇ</code></td><td>어제 · 그제 · 3일 전 날짜</td></tr>
            <tr><td><code>d5</code> · <code>w3</code> · <code>m6</code> · <code>y2</code></td><td><code>ㅇ5</code> · <code>ㅈ3</code> · <code>ㅡ6</code> · <code>ㅛ2</code></td><td>5일 · 3주 · 6개월 · 2년</td></tr>
            <tr><td><code>1205</code> · <code>261205</code></td><td></td><td>올해 12월 5일 · 2026-12-05</td></tr>
            <tr><td><code>13:40</code></td><td></td><td>13시 40분</td></tr>
          </tbody>
        </table>
        <p className="note-line">
          <code>3 mm</code>, <code>2 w</code>처럼 숫자 뒤에 쓴 글자는 단위로 보고 바꾸지 않습니다.
        </p>
        <h3>날짜 계산</h3>
        <p>맨 위 메뉴 가운데의 세 칸으로 다음 외래 날짜나 남은 날수를 계산합니다. 첫 칸은 기준 날짜이고, 처음에는 오늘입니다.</p>
        <ul>
          <li><b>며칠 후의 날짜:</b> 가운데 칸에 날수를 치면 오른쪽 날짜가 계산됩니다. 예: <code>42</code>를 치면 6주 뒤. 지난 날짜는 <code>-7</code>처럼 칩니다.</li>
          <li><b>그 날짜까지 며칠:</b> 오른쪽 칸에 날짜를 넣으면 가운데 날수가 계산됩니다.</li>
          <li><b>기준 날짜 바꾸기:</b> 첫 칸을 고치면 날수는 그대로 두고 오른쪽 날짜를 다시 계산합니다. <b>오늘로</b>를 누르면 오늘로 돌아갑니다.</li>
        </ul>
        <h3>간단한 계산기</h3>
        <p>날짜 계산 옆 칸에 식을 치면 바로 아래에 답이 뜹니다. 예: <code>70/1.75^2</code> → 22.857143</p>
        <ul>
          <li><b>쓰는 기호:</b> <code>+</code> <code>-</code> <code>*</code> <code>/</code> <code>^</code>(거듭제곱) <code>(</code> <code>)</code>. 곱하기는 <code>x</code>로 쳐도 됩니다. <code>%</code>는 쓰지 않습니다.</li>
          <li><b>이어서 계산:</b> <kbd>Enter</kbd>를 누르면 식이 답으로 바뀝니다. <kbd>Esc</kbd>는 식을 지웁니다.</li>
          <li><b>복사:</b> 아래에 뜬 답을 누르면 복사됩니다.</li>
        </ul>
      </section>

      <section>
        <h2>3. 약어를 치면 정식 용어로</h2>
        <ul>
          <li>
            등록된 약어를 치고 <kbd>스페이스</kbd>·<kbd>Enter</kbd>나 쉼표·마침표를 치면 정식 용어로 바뀝니다. 예: <code>LEV</code> → <code>levetiracetam</code>,{" "}
            <code>HTN</code> → <code>hypertension</code>
          </li>
          <li>대문자·소문자는 가리지 않습니다(<code>lev</code>도 됩니다). 한글 상태로 쳐도 됩니다(<code>ㅣㄷㅍ</code>).</li>
          <li>
            <b>원하지 않게 바뀌었으면 바로 <kbd>Backspace</kbd></b>를 한 번 누르세요. 원래 친 글자로 돌아갑니다.
          </li>
          <li>약어 앞 두 글자를 치면 칸 오른쪽 위에 등록된 약어 <b>후보</b>가 떠서 보입니다. 마우스로 누르거나 <kbd>Alt</kbd>+<kbd>1</kbd>~<kbd>9</kbd>로 넣습니다.</li>
          <li>처음에 약 100개의 흔한 약어가 들어 있습니다. 자기 약어는 <b>예약어 등록</b>에서 더합니다(8번).</li>
        </ul>
      </section>

      <section>
        <h2>4. 자주 쓰는 글 틀(간단 템플릿) 불러오기</h2>
        <p>SOAP 틀이나 신경학적 검사 정상 소견처럼 매번 쓰는 글을 등록해 두고 한 번에 불러옵니다. 이것을 간단 템플릿이라고 부릅니다.</p>
        <ul>
          <li>
            <b>불러오기:</b> <code>;</code>와 이름을 치고 <kbd>Tab</kbd>을 누릅니다. 예: <code>;nex</code> <kbd>Tab</kbd> → 신경학적 검사 틀
          </li>
          <li>
            <b>단추로 불러오기:</b> 자주 쓰는 간단 템플릿 6개는 노트패드 위쪽의 단추에 올려 두고 마우스로 눌러 넣을 수 있습니다. 올리는 방법은 8번에 있습니다.
          </li>
        </ul>
        <p className="note-line">처음에는 <code>;soap</code>, <code>;hpi</code>(현병력), <code>;sz</code>(발작 양상), <code>;nex</code>(신경학적 검사), <code>;coma</code>(혼수 환자의 신경학적 검사), <code>;ha</code>(두통 문진), <code>;syncope</code>(실신 문진)가 들어 있습니다.</p>

        <h3>Tab 키로 빈칸을 차례로 채우기</h3>
        <p>
          템플릿에서 <code>«주 호소»</code>처럼 <code>«»</code>로 묶인 곳이 채울 빈칸입니다. <b>내용 쓰기 → <kbd>Tab</kbd> → 내용 쓰기 → <kbd>Tab</kbd></b>을 되풀이하면
          마우스 없이 끝까지 채울 수 있습니다.
        </p>
        <ul>
          <li><b>시작:</b> 템플릿을 불러오면 첫 번째 빈칸이 이미 선택되어 있습니다. "항상 보임" 칸처럼 선택된 빈칸이 없으면, 맨 앞을 누르고 <kbd>Tab</kbd>을 치면 첫 번째 빈칸으로 갑니다.</li>
          <li><b>쓰기:</b> 빈칸이 선택된 채 그대로 쓰면 <code>«»</code>와 안내 글이 지워지고 쓴 내용이 들어갑니다.</li>
          <li><b>다음 빈칸:</b> <kbd>Tab</kbd>을 칩니다. 커서 뒤에 있는 가장 가까운 빈칸으로 갑니다.</li>
          <li><b>이전 빈칸:</b> <kbd>Shift</kbd>+<kbd>Tab</kbd>을 칩니다. 이미 채운 곳은 빈칸이 아니므로 지나갑니다.</li>
          <li>
            <b>정상 소견이 미리 든 칸</b>(<code>«=intact»</code>): <kbd>Tab</kbd>만 치면 <code>intact</code>가 그대로 들어가고 다음 빈칸으로 갑니다. 이상 소견이 있는 칸만 고쳐 쓰면
            됩니다.
          </li>
          <li>
            <b>약어로 끝났을 때:</b> <code>LEV</code>를 쓰고 바로 <kbd>Tab</kbd>을 치면 먼저 <code>levetiracetam</code>으로 바뀝니다. <kbd>Tab</kbd>을 한 번 더 치면 다음 빈칸으로 갑니다.
          </li>
        </ul>
        <p className="note-line">
          건너뛴 빈칸은 <code>«»</code>가 글에 그대로 남습니다. EMR에 붙여 넣기 전에 남은 것이 없는지 확인하세요.
        </p>
      </section>

      <section>
        <h2>5. 검사 결과지와 소견서를 붙여 넣으면 짧게 정리</h2>
        <p>EMR의 검사 결과 화면에서 결과를 복사해 노트패드에 붙여 넣으면(<kbd>Ctrl</kbd>+<kbd>V</kbd>) 자동으로 한 줄 요약이 됩니다.</p>
        <table>
          <thead>
            <tr>
              <th>붙여 넣는 결과지</th>
              <th>정리된 모습</th>
            </tr>
          </thead>
          <tbody>
            <tr><td>CBC</td><td><code>CBC: WBC 14.86↑-Hb 10.9↓-PLT 167K (ANC 12.14)</code><br /><code>ESR 32↑</code> (ESR이 있으면 다음 줄에)</td></tr>
            <tr><td>BUN/Cr, 전해질</td><td><code>Electrolytes: BUN/Cr 15.2/0.38↓ (eGFR 99), Na/K 150.0/4.2</code></td></tr>
            <tr>
              <td>일반화학(간기능·전해질·지질 등)</td>
              <td>
                <code>LFT: TP/Alb 7.0/4.2, AST/ALT 22/9, …</code><br />
                <code>Electrolytes: BUN/Cr 9.2/0.71 (eGFR 81), Na/K/Cl 137.8/4.4/102.4, …</code><br />
                <code>Lipid profile: TC 180, HDL 50, LDL 110, TG 90</code><br />
                <code>Others: Glu 92, LDH 192, …</code>
              </td>
            </tr>
            <tr><td>동맥혈 가스(ABGA)</td><td><code>2026-01-02, 23:05 ABGA: pH 7.412, pCO2 38.0, pO2 120.5, …</code> (날짜와 시간은 결과지에 있을 때만)</td></tr>
            <tr>
              <td>CT·MRI 등의 소견서(<code>[검사일시:…]</code>가 있는 것)</td>
              <td>
                <code>2026-01-02 CT Abdomen (enhance)</code><br />
                <code>- Hepatic cyst in S6</code><br />
                <code>- Mild ascites</code>
              </td>
            </tr>
          </tbody>
        </table>
        <ul>
          <li>↑↓는 결과지의 ▲▼ 표시를 그대로 옮긴 것입니다. 앱이 정상 범위를 따로 판단하지 않습니다.</li>
          <li>원문 그대로 붙이고 싶으면 붙여 넣은 직후 <kbd>Backspace</kbd>를 누르세요.</li>
          <li>소견서는 소견 글을 고치지 않고 그대로 옮깁니다. 결론과 권고는 내용이 있을 때만 <code>Conclusion:</code>, <code>Recommendation:</code>을 붙여 적습니다. 장소와 이름은 뺍니다.</li>
          <li>정리된 숫자는 EMR에 옮기기 전에 원래 결과와 한 번 확인하세요.</li>
        </ul>
      </section>

      <section>
        <h2>6. 복사해서 EMR에 붙여 넣기</h2>
        <table>
          <thead>
            <tr>
              <th>하고 싶은 일</th>
              <th>방법</th>
            </tr>
          </thead>
          <tbody>
            <tr><td>1~5번 칸 복사(4·5번은 "항상 보임"의 지금 보이는 탭)</td><td>칸 오른쪽 위 <b>복사</b>, 또는 <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>1</kbd> ~ <kbd>5</kbd></td></tr>
            <tr><td>지금 쓰고 있는 칸 복사</td><td><b>지금 칸 복사</b>, 또는 <kbd>Ctrl</kbd>+<kbd>Enter</kbd></td></tr>
            <tr><td>EMR에 붙여 넣기</td><td>EMR의 해당 칸을 누르고 <kbd>Ctrl</kbd>+<kbd>V</kbd></td></tr>
            <tr><td>모든 칸 비우기</td><td><b>새로 쓰기</b>, 또는 <kbd>Alt</kbd>+<kbd>N</kbd></td></tr>
          </tbody>
        </table>
        <ul>
          <li>복사가 되면 위쪽에 <b>"2번 칸 12:44:08 복사됨"</b>처럼 초록색으로 표시됩니다. 어느 칸이 복사되었는지 여기서 확인합니다.</li>
          <li>
            <b>자동 복사</b>가 켜져 있으면 글을 쓰다 멈추고 1초 뒤 그 칸이 저절로 복사됩니다. 한 칸만 쓸 때는 복사 단추를 누를 필요 없이 바로 EMR에 붙여
            넣으면 됩니다.
          </li>
          <li>새로 쓰기는 묻지 않고 바로 지웁니다. 잘못 눌렀으면 그 칸에서 <kbd>Ctrl</kbd>+<kbd>Z</kbd>를 누르면 되살아납니다.</li>
        </ul>
      </section>

      <section>
        <h2>7. 알아 두면 편한 키</h2>
        <table>
          <thead>
            <tr>
              <th>키</th>
              <th>하는 일</th>
            </tr>
          </thead>
          <tbody>
            <tr><td><kbd>Alt</kbd>+<kbd>H</kbd></td><td>사용법이나 예약어 등록을 보다가 첫 화면(노트패드)으로 돌아옵니다. 왼쪽 위의 앱 이름을 눌러도 됩니다. 쓰던 글은 그대로 있습니다.</td></tr>
            <tr><td><kbd>Backspace</kbd> (바뀐 직후)</td><td>자동으로 바뀐 날짜·약어·검사 요약을 원래대로 되돌립니다.</td></tr>
            <tr><td><kbd>Ctrl</kbd>+<kbd>Z</kbd></td><td>방금 한 일을 취소합니다.</td></tr>
            <tr><td><kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>K</kbd></td><td>커서가 있는 줄을 통째로 지웁니다.</td></tr>
            <tr><td><kbd>Alt</kbd>+<kbd>↑</kbd> / <kbd>↓</kbd></td><td>커서가 있는 줄을 한 줄 위/아래로 옮깁니다.</td></tr>
            <tr><td><kbd>-</kbd> 다음 <kbd>&gt;</kbd></td><td>화살표 →가 됩니다.</td></tr>
          </tbody>
        </table>
        <h3>열(세로) 블록 잡기</h3>
        <p>여러 줄에서 같은 세로 자리만 네모나게 골라 복사하거나 지웁니다. 검사 수치만 골라내거나 줄 앞의 번호를 한꺼번에 지울 때 씁니다.</p>
        <ul>
          <li><b>마우스:</b> <kbd>Alt</kbd>를 누른 채 끕니다.</li>
          <li><b>자판:</b> <kbd>Alt</kbd>+<kbd>Shift</kbd>를 누른 채 방향키로 넓힙니다.</li>
          <li><b>복사·잘라내기·지우기:</b> <kbd>Ctrl</kbd>+<kbd>C</kbd>, <kbd>Ctrl</kbd>+<kbd>X</kbd>, <kbd>Delete</kbd>를 누릅니다.</li>
          <li>
            <b>붙여 넣기:</b> 한 줄짜리 글을 <kbd>Ctrl</kbd>+<kbd>V</kbd>로 붙이면 고른 모든 줄에 들어갑니다. 줄 수가 같은 글이면 한 줄씩 나누어 들어갑니다. 줄 수가 다르면
            블록이 풀리고 커서 자리에 그대로 붙습니다.
          </li>
          <li>글자를 바로 치면 블록이 풀리고 커서 자리에만 들어갑니다. <kbd>Esc</kbd>를 눌러도 풀립니다.</li>
        </ul>
        <p className="note-line">
          괄호 <kbd>(</kbd> <kbd>[</kbd> <kbd>{"{"}</kbd>나 따옴표 <kbd>'</kbd> <kbd>"</kbd>를 치면 닫는 짝이 함께 들어가고 커서는 그 사이에 놓입니다. 글을 선택한 채 치면 그 글을
          감쌉니다.
        </p>
      </section>

      <section>
        <h2>8. 내 약어와 간단 템플릿 등록하기 (예약어 등록)</h2>
        <ul>
          <li>
            <b>약어 추가:</b> 맨 위의 <b>+ 약어 추가</b>를 누르면 약어 목록 맨 위에 빈 줄이 생깁니다. 약어와 풀어 쓴 말을 적습니다. 예: <code>LEV</code> / <code>levetiracetam</code>
          </li>
          <li>
            <b>간단 템플릿 추가:</b> 맨 위의 <b>+ 간단 템플릿 추가</b>를 눌러, 이름과 본문을 적습니다. 이름을 <code>nex</code>로 지으면 노트패드에서{" "}
            <code>;nex</code> <kbd>Tab</kbd>으로 불러옵니다. 본문에는 아래 표시를 쓸 수 있습니다.
            <ul>
              <li><code>{"<<주 호소>>"}</code> 불러온 뒤 직접 채울 빈칸(안의 글은 무엇을 쓸지 알려 주는 안내입니다)</li>
              <li><code>{"<<=intact>>"}</code> 정상 소견이 미리 든 칸(<kbd>Tab</kbd>만 누르면 <code>intact</code>가 들어갑니다)</li>
              <li><code>{"{today}"}</code> 불러오는 날의 날짜</li>
            </ul>
          </li>
          <li>
            <b>간단 템플릿 단추에 올리기:</b> 간단 템플릿 줄에 있는 숫자 <b>1~6</b>를 누르면 노트패드 위쪽의 그 번호 단추에 올라갑니다. 한 번 더 누르면 내려갑니다.
          </li>
          <li>
            <b>항상 보임:</b> 간단 템플릿 줄의 <b>왼쪽1번</b> · <b>왼쪽2번</b> · <b>오른쪽1번</b> · <b>오른쪽2번</b>을 누르면 그 내용이 노트패드 아래 왼쪽(4번)·오른쪽(5번) 칸의 그 탭에 미리 들어 있습니다. 칸 위의 <b>1번</b> · <b>2번</b> 탭을 눌러 바꿔 보고, 한쪽 탭에 쓴 글은 다른 탭으로 옮겨도 남아 있습니다. 다른 칸처럼 고쳐 쓰고,
            붙여 넣고, 복사할 수 있습니다. 거기서 고친 글은 등록한 템플릿에 영향을 주지 않으며, <b>처음 내용으로</b>나 <b>새로 쓰기</b>를 누르면 원래 내용으로
            돌아갑니다. 같은 단추를 한 번 더 누르면 내려갑니다.
          </li>
          <li>고치면 바로 저장됩니다. 따로 저장 단추를 누를 필요가 없습니다.</li>
          <li>
            <b>다른 PC로 옮기거나 동료와 나누기:</b> <b>예약어 사전(JSON) 내보내기</b>로 파일을 받아, 다른 PC에서 <b>가져오기</b>로 엽니다. 백업용으로도 가끔
            내보내 두세요.
          </li>
          <li>
            <b>사전 폴더(데스크톱 앱):</b> 사전을 고치면 문서 폴더의 <code>EasyTypewriter\abbr-registry</code>에 <code>my-dict.json</code>으로도 저장됩니다. 그 안의{" "}
            <code>backups</code>에는 그날 처음 고치기 직전의 사전이 날짜별로 10개까지 남습니다. 되돌리려면 <b>사전 폴더 열기</b>로 위치를 확인하고, <b>가져오기</b>로 그 날짜의
            파일을 고릅니다. 브라우저에서 쓸 때는 이 기능이 없으니 내보내기로 백업하세요.
          </li>
          <li><b>가져오기</b>를 하면 지금 사전이 파일의 내용으로 바뀝니다. 앱의 기본 약어·간단 템플릿 중 파일에 없는 것은 저절로 더해지고, 파일에 있는 것은 그대로 둡니다.</li>
        </ul>
        <p className="note-line">
          <b>약어와 간단 템플릿에는 환자 이름·등록번호 같은 환자 정보를 넣지 마세요.</b> 이 내용은 PC에 계속 저장됩니다.
        </p>
      </section>

      <section>
        <h2>9. 화면 보기</h2>
        <ul>
          <li>
            <b>글씨 크기:</b>{" "}
            {isMac() ? (
              <>
                <kbd>Cmd</kbd>+<kbd>=</kbd> / <kbd>-</kbd>를 누릅니다.{isDesktop() && <> <kbd>Ctrl</kbd>을 누른 채 마우스 휠을 굴려도 됩니다.</>} <kbd>Cmd</kbd>+<kbd>0</kbd>은 원래 크기입니다.
              </>
            ) : (
              <>
                <kbd>Ctrl</kbd>을 누른 채 마우스 휠을 굴리거나 <kbd>Ctrl</kbd>+<kbd>+</kbd> / <kbd>-</kbd>를 누릅니다. <kbd>Ctrl</kbd>+<kbd>0</kbd>은 원래 크기입니다.
              </>
            )}
          </li>
          <li><b>밝기:</b> 오른쪽 위의 <b>다크 · 라이트</b>로 고릅니다. 처음에는 다크입니다.</li>
          <li>
            <b>한/영 표시:</b> 지금 쓰는 칸의 왼쪽 위에 <b>한</b>(한글) · <b>a</b>(영문) · <b>A</b>(영문, Caps Lock 켜짐)가 보입니다. <b>?</b>는 아직 모른다는 뜻이며 글자를 한 번
            치면 바뀝니다.
          </li>
          <li>
            <b>칸 닫기·열기:</b> 칸 오른쪽 위의 <b>×</b>를 누르면 그 칸이 닫히고 남은 칸이 넓어집니다. 위쪽의 <b>+ 2번 칸</b> 같은 단추를 누르면 다시 열립니다. 닫아도 쓴
            글은 남아 있고(단추에 "글 있음"으로 표시), <b>새로 쓰기</b>를 누르면 닫힌 칸의 글도 함께 지워집니다. 닫아 둔 칸은 다음에 열 때도 닫혀 있습니다.
          </li>
          <li>
            <b>칸 크기:</b> 칸과 칸 사이의 짧은 막대(손잡이)를 마우스로 위아래로 끌면 위 칸이 커지는 만큼 아래 칸이 줄어듭니다. 맨 아래 손잡이는 바로 위 칸만
            늘리거나 줄입니다. 손잡이를 두 번 누르면 처음 크기로 돌아갑니다.
          </li>
          <li><b>칸 번호:</b> 각 칸 왼쪽 위의 숫자가 칸 번호이고, 지금 쓰는 칸은 파란색으로 표시됩니다.</li>
        </ul>
      </section>

      <p className="credit">만든 사람: NR sbko</p>
    </div>
  );
}
