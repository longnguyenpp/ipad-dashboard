' Starts the dashboard server without a console window, then opens it on this PC.
' If a server is already running, the new one exits and only the page opens.
' Pass /quiet to skip opening the page.
Set shell = CreateObject("WScript.Shell")
folder = CreateObject("Scripting.FileSystemObject").GetParentFolderName(WScript.ScriptFullName)
shell.CurrentDirectory = folder
shell.Run "node.exe """ & folder & "\server.js""", 0, False
If Not WScript.Arguments.Named.Exists("quiet") Then
  WScript.Sleep 1200
  shell.Run "http://localhost:8790/", 1, False
End If
