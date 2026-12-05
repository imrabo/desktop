!include "StrFunc.nsh"
!include "LogicLib.nsh"
${StrStr}
${StrRep}

!define IMRABO_COMMAND_DIR "$LOCALAPPDATA\ImRabo\bin"

!macro NSIS_HOOK_POSTINSTALL
  CreateDirectory "${IMRABO_COMMAND_DIR}"
  FileOpen $0 "${IMRABO_COMMAND_DIR}\imrabo.cmd" w
  FileWrite $0 "@echo off$\r$\n"
  FileWrite $0 "start $\"$\" $\"$INSTDIR\ImRabo.exe$\" %*$\r$\n"
  FileClose $0

  ReadRegStr $0 HKCU "Environment" "Path"
  StrCpy $1 ";$0;"
  ${StrStr} $2 $1 ";${IMRABO_COMMAND_DIR};"
  ${If} $2 == ""
    ${If} $0 == ""
      StrCpy $0 "${IMRABO_COMMAND_DIR}"
    ${Else}
      StrCpy $0 "$0;${IMRABO_COMMAND_DIR}"
    ${EndIf}
    WriteRegExpandStr HKCU "Environment" "Path" "$0"
  ${EndIf}
  System::Call 'user32::SendMessageTimeoutW(p 0xffff, i 0x001A, p 0, w "Environment", i 2, i 5000, *p .r3)'
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  Delete "${IMRABO_COMMAND_DIR}\imrabo.cmd"
  RMDir "${IMRABO_COMMAND_DIR}"
  RMDir "$LOCALAPPDATA\ImRabo"
  ReadRegStr $0 HKCU "Environment" "Path"
  ${StrRep} $0 "$0" ";${IMRABO_COMMAND_DIR};" ";"
  ${StrRep} $0 "$0" "${IMRABO_COMMAND_DIR};" ""
  ${StrRep} $0 "$0" ";${IMRABO_COMMAND_DIR}" ""
  ${StrRep} $0 "$0" "${IMRABO_COMMAND_DIR}" ""
  WriteRegExpandStr HKCU "Environment" "Path" "$0"
  System::Call 'user32::SendMessageTimeoutW(p 0xffff, i 0x001A, p 0, w "Environment", i 2, i 5000, *p .r3)'
!macroend
