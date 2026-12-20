; GhostBrain custom NSIS configuration.
; No trailing backslash ensures NSIS Browse auto-appends "\GhostBrain"
; when a user selects a bare drive root (e.g., D:\ -> D:\GhostBrain),
; keeping the Install button enabled.
InstallDir "$LOCALAPPDATA\Programs\GhostBrain"
