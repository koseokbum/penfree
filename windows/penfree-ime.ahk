; EasyTypewriter for Vincent 보조 스크립트 (Windows, AutoHotkey v2). 앱의 예전 이름은 penfree, EzWriting4Dr였다.
;
; EasyTypewriter for Vincent의 자유 기록에서 날짜·기간(t, d, d2, w, m3, y …)이 풀리면 자판을 한글 상태로 돌린다.
; 웹 페이지는 Windows의 한/영 상태를 바꿀 수 없다. 그래서 EasyTypewriter for Vincent은 풀 때마다 창 제목에
; 잠깐 "⟦ko:번호⟧"를 붙이고, 이 스크립트가 그 제목을 보고 지금 창의 입력기를 한글로 바꾼다.
;
; - Chrome·Edge의 EasyTypewriter for Vincent 창이나 데스크톱 앱(EasyTypewriterForVincent.exe)이 앞에 있을 때만 움직인다.
;   다른 프로그램은 건드리지 않는다.
; - 자판을 "한글로 맞춘다". 이미 한글이면 아무 일도 없다(한/영을 뒤집지 않는다).
; - 끄려면 작업 표시줄 알림 영역의 H 아이콘을 오른쪽 단추로 눌러 Exit.
;
; 실행: AutoHotkey v2를 설치하고 이 파일을 두 번 누른다.
; Windows를 켤 때마다 띄우려면 이 파일의 바로 가기를 shell:startup 폴더에 둔다.

#Requires AutoHotkey v2.0
#SingleInstance Force
Persistent

A_IconTip := "EasyTypewriter for Vincent: 날짜·기간을 풀면 자판을 한글로"

global lastSeq := ""
SetTimer(Watch, 40)

Watch() {
    global lastSeq
    try {
        if !(WinActive("ahk_exe chrome.exe") || WinActive("ahk_exe msedge.exe") || WinActive("ahk_exe EasyTypewriterForVincent.exe") || WinActive("ahk_exe EzWriting4Dr.exe") || WinActive("ahk_exe penfree.exe"))
            return
        title := WinGetTitle("A")
    } catch {
        return
    }
    if !RegExMatch(title, "^(?:EasyTypewriter for Vincent|EzWriting4Dr|penfree) ⟦ko:(\d+)⟧", &m)
        return
    if (m[1] = lastSeq)
        return
    lastSeq := m[1]
    SetHangul()
}

; 지금 키보드 초점이 있는 창의 입력기를 한글 상태로 맞춘다.
SetHangul() {
    hwnd := FocusedHwnd()
    if !hwnd
        return
    ime := DllCall("imm32\ImmGetDefaultIMEWnd", "Ptr", hwnd, "Ptr")
    if !ime
        return
    ; WM_IME_CONTROL(0x283): IMC_GETCONVERSIONMODE(0x1) / IMC_SETCONVERSIONMODE(0x2).
    ; 변환 모드의 1(IME_CMODE_NATIVE)이 한글이다.
    mode := DllCall("SendMessage", "Ptr", ime, "UInt", 0x283, "Ptr", 0x1, "Ptr", 0, "Ptr")
    if (mode & 1)
        return
    DllCall("SendMessage", "Ptr", ime, "UInt", 0x283, "Ptr", 0x2, "Ptr", mode | 1)
    ; 바뀌지 않았으면 한/영 키(VK_HANGUL, 0x15)를 한 번 보낸다.
    Sleep(20)
    mode := DllCall("SendMessage", "Ptr", ime, "UInt", 0x283, "Ptr", 0x1, "Ptr", 0, "Ptr")
    if !(mode & 1)
        Send("{vk15}")
}

; GetGUIThreadInfo로 앞 창에서 실제로 키보드 초점을 가진 창(hwndFocus)을 찾는다.
FocusedHwnd() {
    size := 4 + 4 + A_PtrSize * 6 + 16
    info := Buffer(size, 0)
    NumPut("UInt", size, info, 0)
    if !DllCall("GetGUIThreadInfo", "UInt", 0, "Ptr", info)
        return WinExist("A")
    focus := NumGet(info, 8 + A_PtrSize, "Ptr")
    return focus ? focus : WinExist("A")
}
