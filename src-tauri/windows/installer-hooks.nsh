!include "StrFunc.nsh"
\${StrStr}
\${StrRep}

!macro NSIS_HOOK_POSTINSTALL
  FileOpen $0 "$INSTDIR\imrabo.cmd" w
  FileWrite $0 "@echo off$\r$\n"
  FileWrite $0 "start """" ""%~dp0ImRabo.exe"" %*$\r$\n"
  FileClose $0

  ReadRegStr $0 HKCU "Environment" "Path"
  StrCpy $1 ";$0;"
  \${StrStr} $2 $1 ";$INSTDIR;"
  \${If} $2 == ""
    \${If} $0 == ""
      StrCpy $0 "$INSTDIR"
    \${Else}
      StrCpy $0 "$0;$INSTDIR"
    \${EndIf}
    WriteRegStr HKCU "Environment" "Path" "$0"
  \${EndIf}
  System::Call 'user32::SendMessageTimeoutW(p 0xffff, i 0x001A, p 0, w "Environment", i 2, i 5000, *p .r3)'
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  Delete "$INSTDIR\imrabo.cmd"
  ReadRegStr $0 HKCU "Environment" "Path"
  \${StrRep} $0 "$0" ";$INSTDIR;" ";"
  \${StrRep} $0 "$0" "$INSTDIR;" ""
  \${StrRep} $0 "$0" ";$INSTDIR" ""
  \${StrRep} $0 "$0" "$INSTDIR" ""
  WriteRegStr HKCU "Environment" "Path" "$0"
  System::Call 'user32::SendMessageTimeoutW(p 0xffff, i 0x001A, p 0, w "Environment", i 2, i 5000, *p .r3)'
!macroend
