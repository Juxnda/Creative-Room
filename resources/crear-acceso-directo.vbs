' Crea el acceso directo "Creative Room" en el escritorio (doble clic para ejecutarlo).
Set fso = CreateObject("Scripting.FileSystemObject")
Set sh = CreateObject("WScript.Shell")
proyecto = fso.GetParentFolderName(fso.GetParentFolderName(WScript.ScriptFullName))
escritorio = sh.SpecialFolders("Desktop")
Set acceso = sh.CreateShortcut(escritorio & "\Creative Room.lnk")
acceso.TargetPath = proyecto & "\node_modules\electron\dist\electron.exe"
acceso.Arguments = "."
acceso.WorkingDirectory = proyecto
acceso.IconLocation = proyecto & "\resources\icon.ico,0"
acceso.Description = "Creative Room"
acceso.Save
WScript.Echo "Acceso directo creado en " & escritorio
