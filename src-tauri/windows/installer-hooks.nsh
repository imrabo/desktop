!include "StrFunc.nsh"
!include "LogicLib.nsh"
${StrStr}
${StrRep}
${un.StrRep}

!macro NSIS_HOOK_POSTINSTALL
  FileOpen $0 "$INSTDIR\imrabo.cmd" w
  FileWrite $0 "@echo off$\r$\n"
  FileWrite $0 "if /i $\"%~1$\"==$\"--help$\" goto :help$\r$\n"
  FileWrite $0 "if /i $\"%~1$\"==$\"-h$\" goto :help$\r$\n"
  FileWrite $0 "if /i $\"%~1$\"==$\"--version$\" goto :version$\r$\n"
  FileWrite $0 "if /i $\"%~1$\"==$\"-v$\" goto :version$\r$\n"
  FileWrite $0 "start $\"$\" $\"%~dp0ImRabo.exe$\" %*$\r$\n"
  FileWrite $0 "exit /b 0$\r$\n"
  FileWrite $0 ":version$\r$\n"
  FileWrite $0 "powershell -NoProfile -Command $\"$$v=(Get-Item -LiteralPath '%~dp0ImRabo.exe').VersionInfo; if ($$v.ProductVersion) { $$v.ProductVersion } else { $$v.FileVersion }$\"$\r$\n"
  FileWrite $0 "exit /b %errorlevel%$\r$\n"
  FileWrite $0 ":help$\r$\n"
  FileWrite $0 "echo ImRabo Desktop command launcher$\r$\n"
  FileWrite $0 "echo Usage: imrabo [--help^|--version]$\r$\n"
  FileWrite $0 "echo   imrabo          Launch ImRabo Desktop$\r$\n"
  FileWrite $0 "echo   imrabo --help   Show this help$\r$\n"
  FileWrite $0 "echo   imrabo --version Show the installed version$\r$\n"
  FileWrite $0 "exit /b 0$\r$\n"
  FileClose $0

  ReadRegStr $0 HKCU "Environment" "Path"
  StrCpy $1 ";$0;"
  ${StrStr} $2 $1 ";$INSTDIR;"
  ${If} $2 == ""
    ${If} $0 == ""
      StrCpy $0 "$INSTDIR"
    ${Else}
      StrCpy $0 "$0;$INSTDIR"
    ${EndIf}
    WriteRegStr HKCU "Environment" "Path" "$0"
  ${EndIf}
  System::Call 'user32::SendMessageTimeoutW(p 0xffff, i 0x001A, p 0, w "Environment", i 2, i 5000, *p .r3)'
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  Delete "$INSTDIR\imrabo.cmd"
  ReadRegStr $0 HKCU "Environment" "Path"
  ${un.StrRep} $0 "$0" ";$INSTDIR;" ";"
  ${un.StrRep} $0 "$0" "$INSTDIR;" ""
  ${un.StrRep} $0 "$0" ";$INSTDIR" ""
  ${un.StrRep} $0 "$0" "$INSTDIR" ""
  WriteRegStr HKCU "Environment" "Path" "$0"
  System::Call 'user32::SendMessageTimeoutW(p 0xffff, i 0x001A, p 0, w "Environment", i 2, i 5000, *p .r3)'
!macroend
