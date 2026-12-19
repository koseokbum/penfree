/** 간단 사용법. 처음 쓰는 사람이 한 화면에서 훑어볼 수 있게 핵심만 둔다(자세한 것은 README). */
export function Help() {
  return (
    <div className="guide">
      <h1>간단 사용법</h1>
      <section className="intro">
        <p>
          이 앱은 의사들이 진료실에서 의무기록을 작성하는 보조 도구로 다음을 염두에 두고 만들었습니다. 사실은 코드용 텍스트 에디터의 기능을 많이
          빌려왔다.
        </p>
        <ul>
          <li>노안이 됨에 따라 EMR의 작은 글씨가 흐리고 잘 보이지 않는 것이 불편했다.</li>
          <li>날짜와 시각 정보를 입력하는 것이 까다로웠다.</li>
          <li>자기가 사용하는 약어를 등록하여 사용하고, 그 약어가 공식어로 풀린 다음 입력할 수 있게 했다.</li>
          <li>작은따옴표, 큰따옴표, 괄호 등은 자동 닫힘이 가능하게 했다.</li>
          <li>예약어와 스니펫을 파일(JSON 포맷)으로 공유할 수 있도록 했다.</li>
          <li>입력한 텍스트는 기본적으로 자동으로 클립보드에 저장되기 때문에 바로 EMR에 붙일 수 있습니다.</li>
        </ul>
      </section>
      <p className="lead">
        진료 기록을 메모장처럼 쓰면서 날짜·약어·스니펫을 바로 풀어 쓰는 도구입니다. 다 쓴 글은 복사해서 EMR에 붙여 넣습니다.
      </p>

      <section>
        <h2>1. 노트패드에서 쓰기</h2>
        <p>
          단어를 치고 <kbd>스페이스</kbd>·<kbd>Enter</kbd>나 구두점을 치면 그 단어가 풀립니다. <b>한/영을 바꾸지 않아도 됩니다.</b> 한글
          상태 그대로 쳐도 같은 자리의 영문으로 읽습니다.
        </p>
        <table>
          <thead>
            <tr>
              <th>치는 것</th>
              <th>한글 상태</th>
              <th>결과</th>
            </tr>
          </thead>
          <tbody>
            <tr><td><code>t</code></td><td><code>ㅅ</code></td><td>오늘 날짜</td></tr>
            <tr><td><code>d</code> · <code>dd</code> · <code>ddd</code></td><td><code>ㅇ</code> · <code>ㅇㅇ</code></td><td>1·2·3일 전 날짜</td></tr>
            <tr><td><code>w3</code> · <code>m6</code> · <code>y2</code></td><td><code>ㅈ3</code> · <code>ㅡ6</code> · <code>ㅛ2</code></td><td>3주 · 6개월 · 2년</td></tr>
            <tr><td><code>1205</code> · <code>261205</code></td><td></td><td>올해-12-05 · 2026-12-05</td></tr>
            <tr><td><code>13:40</code> · <code>09:05</code></td><td></td><td>13시 40분 · 9시 5분</td></tr>
            <tr><td><code>LEV</code> (약어)</td><td><code>ㅣㄷㅍ</code></td><td>levetiracetam</td></tr>
            <tr><td><code>;nex</code> 다음 <kbd>Tab</kbd></td><td><code>;ㅜㄷㅌ</code></td><td>스니펫(미리 등록한 글 틀)</td></tr>
          </tbody>
        </table>
        <p className="note-line">잘못 풀렸으면 바로 <kbd>Backspace</kbd>를 누르면 원래 친 글자로 돌아갑니다.</p>
        <p className="note-line"><kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>K</kbd>: 커서가 있는 줄을 통째로 지웁니다(여러 줄을 선택했으면 그 줄들 모두). <kbd>Ctrl</kbd>+<kbd>Z</kbd>로 되살립니다.</p>
        <p className="note-line"><kbd>Alt</kbd>+<kbd>↑</kbd> / <kbd>Alt</kbd>+<kbd>↓</kbd>: 커서가 있는 줄을 한 줄 위/아래로 옮깁니다(여러 줄을 선택했으면 그 줄들을 함께). 누를 때마다 한 줄씩 움직입니다.</p>
        <p className="note-line">
          괄호 <kbd>(</kbd> <kbd>[</kbd> <kbd>{"{"}</kbd>와 따옴표 <kbd>'</kbd> <kbd>"</kbd>를 치면 닫는 짝이 함께 들어가고 커서는 그 사이에 놓입니다. 닫는 괄호를 치면 이미 있는 것을 건너뛰고, 빈
          괄호·따옴표에서 <kbd>Backspace</kbd>를 누르면 둘 다 지워집니다. 글을 선택하고 치면 감쌉니다. 글자 바로 뒤의 작은따옴표(<code>patient's</code>, <code>don't</code>)는 하나만 들어갑니다.
        </p>
      </section>

      <section>
        <h2>2. 스니펫의 칸 채우기</h2>
        <ul>
          <li>스니펫을 넣으면 첫 칸이 선택됩니다. 그대로 치면 그 칸이 바뀝니다.</li>
          <li><kbd>Tab</kbd> 다음 칸 · <kbd>Shift</kbd>+<kbd>Tab</kbd> 이전 칸</li>
          <li>
            정상값이 든 칸(<code>«=intact»</code>)은 <kbd>Tab</kbd>만 누르면 그 값으로 확정되고 다음 칸으로 갑니다. 이상 소견만 덮어 쓰면 됩니다.
          </li>
          <li>빈 칸(<code>«주 호소»</code>)은 직접 채워야 합니다. 남아 있으면 복사할 때 개수를 알려 줍니다.</li>
        </ul>
      </section>

      <section>
        <h2>3. 복사해서 EMR에 붙여 넣기</h2>
        <ul>
          <li><kbd>Ctrl</kbd>+<kbd>Enter</kbd> 또는 "전체 복사" → EMR에서 <kbd>Ctrl</kbd>+<kbd>V</kbd></li>
          <li>"자동 복사"를 켜 두면 입력을 멈추고 1초 뒤 본문 전체가 클립보드에 들어갑니다.</li>
          <li>
            <b>쓴 글은 저장되지 않습니다.</b> 창을 닫거나 새로고침하면 사라지므로, 다 쓰면 바로 EMR에 붙여 넣으세요.
          </li>
        </ul>
      </section>

      <section>
        <h2>4. 예약어 등록 (약어·스니펫 만들기)</h2>
        <ul>
          <li><b>약어:</b> 약어와 풀어 쓴 말을 적습니다. 예: <code>LEV</code> → <code>levetiracetam</code></li>
          <li>
            <b>스니펫:</b> 이름과 본문을 적습니다. 이름이 <code>nex</code>면 <code>;nex</code> 다음 <kbd>Tab</kbd>으로 넣습니다. 본문에 쓸 수 있는 표시:
            <ul>
              <li><code>{"<<힌트>>"}</code> 직접 채울 칸</li>
              <li><code>{"<<=정상값>>"}</code> <kbd>Tab</kbd>으로 확정하는 기본값 칸 (<code>{"<<=>>"}</code>는 비워 두는 칸)</li>
              <li><code>{"{today}"}</code> 넣는 날의 날짜</li>
            </ul>
          </li>
          <li>처음에는 항발작약 약어(LEV, VPA, LTG 등)와 병원에서 흔한 약어(HTN, DM, s/p, f/u, FHx, N/V, SE, lnt 등)가 들어 있고, 스니펫은 ;soap, ;hpi, ;sz, ;nex가 있습니다. 예전부터 쓰던 사전에 이것을 더하려면 <b>기본 약어 합치기</b>를 누릅니다. 고친 것은 그대로 둡니다.</li>
          <li>고치는 즉시 저장됩니다. 다른 PC로 옮기거나 백업하려면 "예약어 사전(JSON) 내보내기 / 가져오기"를 씁니다.</li>
          <li>예약어에는 환자 정보를 넣지 마세요.</li>
        </ul>
      </section>

      <section>
        <h2>5. 화면</h2>
        <ul>
          <li>입력 칸 왼쪽 위 표시: <b>한</b> 한글 · <b>a</b> 영문 · <b>A</b> 영문 Caps Lock · <b>?</b> 아직 모름(글자를 한 번 치면 보입니다)</li>
          <li>오른쪽 위 <b>라이트 · 다크</b>로 화면 밝기를 고릅니다. 처음에는 Windows 밝기 설정을 따릅니다.</li>
          <li><kbd>Ctrl</kbd>+휠 또는 <kbd>Ctrl</kbd>+<kbd>+</kbd>/<kbd>-</kbd>로 글자 크기, <kbd>Ctrl</kbd>+<kbd>0</kbd>으로 원래 크기</li>
        </ul>
      </section>
    </div>
  );
}
