# Dung chung cho nhac_hoc.ps1 / cai_dat.ps1 / cai_dat_tu_dong.ps1 (dot-source). Moi ham nhan thu muc he_thong ($dir) de khong phu thuoc noi chay.
# Lich nhac nam trong nhac_gio.json (cung thu muc); khong co / hong thi dung mac dinh ben duoi.

function Get-NhacMacDinh {
  @(
    [pscustomobject]@{ id = 'sang';  t = '10:30'; on = $true; days = 'work'; study = $false; silent = $true;  label = 'Sáng: tới công ty (T2–T6)';  title = 'Chào buổi sáng ♥';   msg = 'Tới công ty rồi hả bé? Hôm nay làm việc vui vẻ nha ♥' },
    [pscustomobject]@{ id = 'trua';  t = '12:00'; on = $true; days = 'work'; study = $false; silent = $true;  label = 'Trưa: ăn trưa (T2–T6)';       title = 'Trưa rồi nè ♥';       msg = 'Bé nhớ ăn trưa đầy đủ nha, nghỉ ngơi một chút ♥' },
    [pscustomobject]@{ id = 'chieu'; t = '13:40'; on = $true; days = 'work'; study = $false; silent = $true;  label = 'Chiều: vào làm lại (T2–T6)';   title = 'Chào buổi chiều ♥';   msg = 'Vào làm buổi chiều rồi, cố lên bé ♥ Nhớ uống nước nha!' },
    [pscustomobject]@{ id = 've';    t = '18:00'; on = $true; days = 'work'; study = $false; silent = $true;  label = 'Chiều tối: chuẩn bị về (T2–T6)'; title = 'Sắp tan làm rồi ♥'; msg = 'Chuẩn bị về thôi bé, đi đường cẩn thận nha ♥' },
    [pscustomobject]@{ id = 'toi';   t = '22:00'; on = $true; days = 'all';  study = $true;  silent = $false; label = 'Tối: học tiếng Trung (mỗi ngày)'; title = 'Anh người yêu nhắc em học tiếng Trung nè ♥'; msg = 'Tối rồi, học tiếng Trung một chút nha bé ♥ 15 phút thôi là giỏi lắm rồi!' }
  )
}

function Read-NhacGio($dir) {
  $mac = @(Get-NhacMacDinh)
  $p = Join-Path $dir 'nhac_gio.json'
  if (-not (Test-Path -LiteralPath $p)) { return $mac }
  try {
    $j = Get-Content -LiteralPath $p -Raw -Encoding UTF8 | ConvertFrom-Json
    $co = @($j.items)
    foreach ($d in $mac) {
      $u = $co | Where-Object { $_.id -eq $d.id } | Select-Object -First 1
      if ($u) {
        if ([string]$u.t -match '^\d{1,2}:\d{2}$') { $d.t = [string]$u.t }
        $d.on = [bool]$u.on
        if ($u.msg) { $d.msg = [string]$u.msg }
      }
    }
    return $mac
  } catch { return @(Get-NhacMacDinh) }
}

function Save-NhacGio($dir, $items) {
  $o = [pscustomobject]@{ v = 1; items = @(@($items) | ForEach-Object { [pscustomobject]@{ id = $_.id; t = $_.t; on = [bool]$_.on; msg = $_.msg } }) }
  Set-Content -LiteralPath (Join-Path $dir 'nhac_gio.json') -Value ($o | ConvertTo-Json -Depth 4) -Encoding UTF8
}

# Dang ky 1 tac vu Task Scheduler co nhieu moc (T2-T6 cho muc "work", moi ngay cho muc con lai). Tra ve so moc.
function Register-NhacTask($dir, $items) {
  $inv = [Globalization.CultureInfo]::InvariantCulture
  $vbs = Join-Path $dir 'nhac_hoc.vbs'
  $tr = @()
  foreach ($d in @($items)) {
    if (-not $d.on) { continue }
    $at = [datetime]::ParseExact([string]$d.t, 'H:mm', $inv)
    if ($d.days -eq 'work') { $tr += New-ScheduledTaskTrigger -Weekly -DaysOfWeek Monday,Tuesday,Wednesday,Thursday,Friday -At $at }
    else { $tr += New-ScheduledTaskTrigger -Daily -At $at }
  }
  if ($tr.Count -eq 0) {
    Unregister-ScheduledTask -TaskName 'OnTiengTrung_NhacHoc' -Confirm:$false -ErrorAction SilentlyContinue
    return 0
  }
  $a = New-ScheduledTaskAction -Execute 'wscript.exe' -Argument ('"' + $vbs + '"')
  $set = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Hours 1)
  Register-ScheduledTask -TaskName 'OnTiengTrung_NhacHoc' -Action $a -Trigger $tr -Settings $set -Description 'Nhac hoc tieng Trung + chao hoi trong ngay' -Force | Out-Null
  return $tr.Count
}

# Chon muc nhac dung voi luc nay: muc co gio <= bay gio, cach khong qua cua so (chao: 45 phut, nhac hoc: 120 phut), gan nhat.
# Co cua so de khi may bat tre (StartWhenAvailable) khong chao "buoi sang" luc chieu.
function Select-NhacHienTai($items, [datetime]$now) {
  $inv = [Globalization.CultureInfo]::InvariantCulture
  $best = $null; $bestAge = [double]::MaxValue
  foreach ($d in @($items)) {
    if (-not $d.on) { continue }
    if ($d.days -eq 'work' -and ($now.DayOfWeek -eq 'Saturday' -or $now.DayOfWeek -eq 'Sunday')) { continue }
    $at = $now.Date + [datetime]::ParseExact([string]$d.t, 'H:mm', $inv).TimeOfDay
    $age = ($now - $at).TotalMinutes
    $win = if ($d.study) { 120 } else { 45 }
    if ($age -ge -1 -and $age -le $win -and $age -lt $bestAge) { $best = $d; $bestAge = $age }
  }
  return $best
}
