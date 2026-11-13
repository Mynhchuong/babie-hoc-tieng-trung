# Tu dong cai: chep vao Documents\Hoc tieng Trung, tao bieu tuong Desktop, bat nhac hoc 18:00, mo trang hoc
param([string]$Src)
Add-Type -AssemblyName System.Windows.Forms
$ErrorActionPreference = 'Stop'
try {
  # Cai vao thu muc KHONG DAU de Windows khong bi loi ten (OneDrive / Tai lieu co dau)
  $isAscii = { param($p) -not ($p -match '[^\x20-\x7E]') }
  $base = $env:LOCALAPPDATA
  if (-not (& $isAscii $base)) { $base = $env:SystemDrive + '\' }
  $dest = Join-Path $base 'BabieHocTiengTrung'
  New-Item -ItemType Directory -Force -Path $dest | Out-Null
  Copy-Item -Path (Join-Path $Src '*') -Destination $dest -Recurse -Force
  Get-ChildItem -Path $dest -Recurse | Unblock-File -ErrorAction SilentlyContinue

  # Don ban cai loi lan truoc (neu co) trong Tai lieu
  $oldDir = Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'Hoc tieng Trung'
  if (Test-Path $oldDir) {
    foreach ($n in 'On_Tieng_Trung.html','Doi_gio_nhac_hoc.bat','he_thong','Quizlet_Sach1') {
      Remove-Item -LiteralPath (Join-Path $oldDir $n) -Recurse -Force -ErrorAction SilentlyContinue }
    if (-not (Get-ChildItem -LiteralPath $oldDir -Force)) { Remove-Item -LiteralPath $oldDir -Force -ErrorAction SilentlyContinue }
  }

  $html = Join-Path $dest 'On_Tieng_Trung.html'
  $ico  = Join-Path $dest 'he_thong\icon.ico'
  $png  = Join-Path $dest 'he_thong\icon.png'
  $vbs  = Join-Path $dest 'he_thong\nhac_hoc.vbs'
  $cfg  = Join-Path $dest 'he_thong\che_do.txt'

  # Tao shortcut voi ten tam khong dau trong thu muc cai, roi PowerShell doi ten co dau
  $ws = New-Object -ComObject WScript.Shell
  function New-Lnk($target, $args2, $name, $folder) {
    $tmp = Join-Path $dest ('tmp_' + [guid]::NewGuid().ToString('N') + '.lnk')
    $l = $ws.CreateShortcut($tmp)
    $l.TargetPath = $target
    if ($args2) { $l.Arguments = $args2 }
    $l.IconLocation = "$ico,0"
    $l.WorkingDirectory = $dest
    $l.Save()
    New-Item -ItemType Directory -Force -Path $folder | Out-Null
    $final = Join-Path $folder $name
    Move-Item -LiteralPath $tmp -Destination $final -Force
    if (-not (Test-Path -LiteralPath $final)) { throw "Không tạo được biểu tượng ở: $folder" }
    return $final
  }

  # 1. Bieu tuong ngoai man hinh + trong menu Start
  $desk = [Environment]::GetFolderPath('Desktop')
  $deskLnk = New-Lnk $html '' 'Babie học tiếng Trung.lnk' $desk
  # Neu may co 2 Desktop (OneDrive + may), tao o ca hai cho chac
  $desk2 = Join-Path $env:USERPROFILE 'Desktop'
  if ((Test-Path $desk2) -and ((Resolve-Path $desk2).Path -ne (Resolve-Path $desk).Path)) { [void](New-Lnk $html '' 'Babie học tiếng Trung.lnk' $desk2) }
  $start = Join-Path ([Environment]::GetFolderPath('Programs')) 'Babie học tiếng Trung'
  [void](New-Lnk $html '' 'Babie học tiếng Trung.lnk' $start)
  [void](New-Lnk 'wscript.exe' ('"' + (Join-Path $dest 'he_thong\mo_cai_dat.vbs') + '"') 'Đổi giờ nhắc học.lnk' $start)
  # Co dia chi cap nhat (cap_nhat.json) thi them nut "Cap nhat app ngay"
  $coCapNhat = $false
  try {
    $cu = Join-Path $dest 'he_thong\cap_nhat.json'
    if (Test-Path -LiteralPath $cu) { $coCapNhat = [bool](([string]((Get-Content -LiteralPath $cu -Raw | ConvertFrom-Json).url)).Trim()) }
  } catch {}
  if ($coCapNhat) { [void](New-Lnk 'wscript.exe' ('"' + (Join-Path $dest 'he_thong\mo_cap_nhat.vbs') + '"') 'Cập nhật app ngay.lnk' $start) }

  # Bao Windows lam moi man hinh + icon ngay
  try {
    Add-Type -Namespace BB -Name Shell -MemberDefinition '[DllImport("shell32.dll")] public static extern void SHChangeNotify(int e, int f, IntPtr a, IntPtr b);'
    [BB.Shell]::SHChangeNotify(0x08000000, 0, [IntPtr]::Zero, [IntPtr]::Zero)
  } catch {}
  try { Start-Process -FilePath 'ie4uinit.exe' -ArgumentList '-show' -WindowStyle Hidden } catch {}

  # 2. Ten + icon cho thong bao Windows
  $k = 'HKCU:\Software\Classes\AppUserModelId\OnTiengTrung.NhacHoc'
  if (-not (Test-Path $k)) { New-Item -Path $k -Force | Out-Null }
  Set-ItemProperty -Path $k -Name 'DisplayName' -Value 'Halken nhắc Babie học tiếng Trung ♥'
  Set-ItemProperty -Path $k -Name 'IconUri' -Value $png
  if (-not (Test-Path $cfg)) { Set-Content -Path $cfg -Value 'toast' -Encoding ASCII }

  # 3. Nhac trong ngay (chao sang/trua/chieu + nhac hoc toi) theo nhac_gio.json. Giu gio/loi nhan da chinh neu da co file.
  $times = ''; $nhacLoi = ''
  try {
    . (Join-Path $PSScriptRoot 'nhac_chung.ps1')
    $heThong = Join-Path $dest 'he_thong'
    $nhac = @(Read-NhacGio $heThong)
    if (-not (Test-Path -LiteralPath (Join-Path $heThong 'nhac_gio.json'))) { Save-NhacGio $heThong $nhac }
    [void](Register-NhacTask $heThong $nhac)
    $times = (@($nhac | Where-Object { $_.on } | ForEach-Object { $_.t }) -join ', ')
  } catch { $nhacLoi = $_.Exception.Message }

  # 4. Tu cap nhat app (chi khi co dia chi cap nhat): chay ngam moi 2 gio, bo lo thi chay bu khi bat may.
  #    Loi o buoc nay KHONG duoc lam hong ca bo cai.
  if ($coCapNhat) {
    try {
      $uvbs = Join-Path $dest 'he_thong\chay_cap_nhat.vbs'
      $ut = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(10) -RepetitionInterval (New-TimeSpan -Hours 2) -RepetitionDuration (New-TimeSpan -Days 3650)
      $ua = New-ScheduledTaskAction -Execute 'wscript.exe' -Argument ('"' + $uvbs + '"')
      $us = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 20)
      Register-ScheduledTask -TaskName 'OnTiengTrung_CapNhat' -Action $ua -Trigger $ut -Settings $us -Description 'Tu cap nhat app hoc tieng Trung' -Force | Out-Null
      Start-Process -FilePath 'wscript.exe' -ArgumentList ('"' + $uvbs + '"')
    } catch {}
  }

  $msg = "Cài xong rồi nè ♥`n`n" +
         "•  Biểu tượng nằm ở: $desk`n   (chưa thấy thì bấm chuột phải ngoài màn hình → Làm mới / Refresh)`n`n" +
         "•  Ngoài màn hình có biểu tượng hồng 'Babie học tiếng Trung' — bấm đúp vào là học.`n`n" +
         "•  Máy sẽ chào bé trong ngày (T2–T6: sáng, trưa, chiều, lúc về) và nhắc học tiếng Trung buổi tối. Các mốc: $times.`n   Đổi giờ/lời nhắn: bấm Start → gõ 'đổi giờ' → 'Đổi giờ nhắc học'.`n`n" +
         $(if ($nhacLoi) { "•  ⚠ Chưa bật được nhắc trong ngày ($nhacLoi). Bấm Start → 'Đổi giờ nhắc học' để bật lại.`n`n" } else { '' }) +
         $(if ($coCapNhat) { "•  App tự cập nhật khi có bản mới (cần có mạng), tiến độ học vẫn giữ nguyên.`n`n" } else { '' }) +
         "Bấm OK để mở luôn nha!"
  [void][System.Windows.Forms.MessageBox]::Show($msg, 'Halken nhắc Babie học tiếng Trung ♥', 'OK', 'Information')
  Start-Process -FilePath $html
} catch {
  [void][System.Windows.Forms.MessageBox]::Show("Có lỗi khi cài: $($_.Exception.Message)`n`nChụp màn hình này gửi anh Halken nha.", 'Lỗi cài đặt', 'OK', 'Error')
}
