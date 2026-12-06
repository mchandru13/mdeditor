; NSIS hooks for the Markdown Editor installer.
;
; Why this exists: Windows caches file-type icons by icon resource path and
; index. Both are stable across upgrades ("...\mdeditor.exe",0), so after
; installing a version with a new icon, Explorer keeps drawing the cached old
; bitmap until the shell is told the association changed. Without this hook the
; icon only updates when the cache happens to expire, which can be a long time.
;
; SHChangeNotify(SHCNE_ASSOCCHANGED, SHCNF_IDLIST | SHCNF_FLUSH, 0, 0) tells the
; shell to re-read association icons now.

; Rewrite an install directory that a previous run left under %TEMP%.
;
; tauri-bundler's installer.nsi sets the currentUser default
; ($LOCALAPPDATA\Markdown Editor) and then calls RestorePreviousInstallLocation,
; which overwrites $INSTDIR from the registry unless /D= was passed. So a path
; saved by an earlier install outranks the default forever: on 2026-12-06 a value
; of %LOCALAPPDATA%\Temp\nsis-extract\payload made a silent install put the app in
; %TEMP%, where Windows is free to delete it.
;
; PREINSTALL runs after `SetOutPath` but before the first `File`, before
; `WriteUninstaller`, and before the path is written back to the registry, so
; correcting $INSTDIR and re-issuing SetOutPath here fixes the copy target, the
; uninstaller and the saved value in one place.
;
; Only a temp path is overridden. An explicit /D= or an ordinary custom location
; is the user's choice and must survive untouched, which is why the correction
; sits behind the prefix test.
!macro NSIS_HOOK_PREINSTALL
  ; Prefix-compare $INSTDIR against $TEMP\ without StrFunc.nsh (which would need
  ; its own instantiation call): StrLen and StrCpy are core NSIS instructions.
  ; $R0-$R9 are the registers NSIS reserves for exactly this, so a hook cannot
  ; clobber state its caller was holding in the general-purpose ones.
  StrCpy $R0 "$TEMP\"
  StrLen $R1 $R0
  StrCpy $R2 $INSTDIR $R1
  ${If} $R2 == $R0
    DetailPrint "Correcting install directory left under %TEMP%: $INSTDIR"
    StrCpy $INSTDIR "$LOCALAPPDATA\${PRODUCTNAME}"
    SetOutPath $INSTDIR
  ${EndIf}
!macroend

!macro NSIS_HOOK_POSTINSTALL
  DetailPrint "Refreshing shell icons..."
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0x1000, i 0, i 0)'
!macroend

; The uninstaller removes the association, so the shell needs the same nudge
; afterwards or .md files keep the icon of an app that is no longer installed.
!macro NSIS_HOOK_POSTUNINSTALL
  DetailPrint "Refreshing shell icons..."
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0x1000, i 0, i 0)'
!macroend
