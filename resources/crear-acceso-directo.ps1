# Crea el acceso directo "Creative Room" en el escritorio.
# Uso: clic derecho -> Ejecutar con PowerShell (o: powershell -ExecutionPolicy Bypass -File resources\crear-acceso-directo.ps1)
$proyecto = Split-Path -Parent $PSScriptRoot
$electron = Join-Path $proyecto 'node_modules\electron\dist\electron.exe'
$escritorio = [Environment]::GetFolderPath('Desktop')
$shell = New-Object -ComObject WScript.Shell
$acceso = $shell.CreateShortcut((Join-Path $escritorio 'Creative Room.lnk'))
$acceso.TargetPath = $electron
$acceso.Arguments = '.'
$acceso.WorkingDirectory = $proyecto
$acceso.IconLocation = (Join-Path $proyecto 'resources\icon.ico') + ',0'
$acceso.Description = 'Creative Room'
$acceso.Save()
Write-Output "Acceso directo creado en $escritorio"
