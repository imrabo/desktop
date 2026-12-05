!include "StrFunc.nsh"
!include "LogicLib.nsh"
\${StrStr}
\${StrRep}

!macro NSIS_HOOK_POSTINSTALL
  ; Create a lightweight command launcher next to the desktop executable.
  FileOpen $0 "$INSTDIR\imrabo.cmd" w
  FileWrite $0 "@echo off$\r$\n"
  FileWrite $0 "start $\"$\" $\"%~dp0ImRabo.exe$\" %*$\r$\n"
  FileClose $0

  ; Add the install directory to the current user's PATH exactly once.
  ReadRegStr $0 HKCU "Environment" "Path"
  StrCpy $1 ";$0;"
  \${StrStr} $2 $1 ";$INSTDIR;"
  \${If} $2 == ""
    \${If} $0 == ""
      StrCpy $0 "$INSTDIR"
    \${Else}
      StrCpy $0 "$0;$INSTDIR"
    \${EndIf}
    WriteRegExpandStr HKCU "Environment" "Path" "$0"
  \${EndIf}
  System::Call 'user32::SendMessageTimeoutW(p 0xffff, i 0x001A, p 0, w "Environment", i 2, i 5000, *p .r3)'
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  ; Remove the launcher and only this install directory from PATH.
  Delete "$INSTDIR\imrabo.cmd"
  ReadRegStr $0 HKCU "Environment" "Path"
  \${StrRep} $0 "$0" ";$INSTDIR;" ";"
  \${StrRep} $0 "$0" "$INSTDIR;" ""
  \${StrRep} $0 "$0" ";$INSTDIR" ""
  \${StrRep} $0 "$0" "$INSTDIR" ""
  WriteRegExpandStr HKCU "Environment" "Path" "$0"
  System::Call 'user32::SendMessageTimeoutW(p 0xffff, i 0x001A, p 0, w "Environment", i 2, i 5000, *p .r3)'
!macroend
