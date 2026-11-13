# Cua so cai dat nhac trong ngay (chao sang/trua/chieu + nhac hoc toi)
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[System.Windows.Forms.Application]::EnableVisualStyles()
. (Join-Path $PSScriptRoot 'nhac_chung.ps1')

$appId = 'OnTiengTrung.NhacHoc'
$ps1   = Join-Path $PSScriptRoot 'nhac_hoc.ps1'
$icon  = Join-Path $PSScriptRoot 'icon.png'
$cfg   = Join-Path $PSScriptRoot 'che_do.txt'
$inv   = [Globalization.CultureInfo]::InvariantCulture

$pink  = [System.Drawing.Color]::FromArgb(224, 33, 138)
$soft  = [System.Drawing.Color]::FromArgb(255, 240, 247)
$plum  = [System.Drawing.Color]::FromArgb(90, 19, 64)
$white = [System.Drawing.Color]::White
function Pt($x, $y) { New-Object System.Drawing.Point($x, $y) }
function Sz($w, $h) { New-Object System.Drawing.Size($w, $h) }

$f = New-Object System.Windows.Forms.Form
$f.Text = 'Cài đặt nhắc trong ngày ♥'
$f.ClientSize = Sz 640 690
$f.StartPosition = 'CenterScreen'
$f.FormBorderStyle = 'FixedDialog'
$f.MaximizeBox = $false
$f.BackColor = $soft
$f.Font = New-Object System.Drawing.Font('Segoe UI', 10.5)
if (Test-Path $icon) { $f.Icon = [System.Drawing.Icon]::FromHandle(([System.Drawing.Bitmap]::FromFile($icon)).GetHicon()) }

function Lbl($text, $x, $y, $w, $h, $size, $bold, $color) {
  $l = New-Object System.Windows.Forms.Label
  $l.Text = $text; $l.Location = Pt $x $y; $l.Size = Sz $w $h; $l.ForeColor = $color
  $style = if ($bold) { [System.Drawing.FontStyle]::Bold } else { [System.Drawing.FontStyle]::Regular }
  $l.Font = New-Object System.Drawing.Font('Segoe UI', $size, $style)
  $f.Controls.Add($l); return $l
}
[void](Lbl 'Nhắc & chào bé trong ngày ♥' 20 14 600 32 15 $true $pink)
[void](Lbl 'Mỗi mốc chỉ hiện 1 lần (không nhắc đi nhắc lại). Tích để bật, chỉnh giờ và lời nhắn tùy ý.' 22 48 600 24 9.5 $false $plum)

$items = @(Read-NhacGio $PSScriptRoot)
$rows = @{}
$y = 84
foreach ($d in $items) {
  $cb = New-Object System.Windows.Forms.CheckBox
  $cb.Text = $d.label; $cb.ForeColor = $plum; $cb.Checked = [bool]$d.on
  $cb.Location = Pt 22 $y; $cb.Size = Sz 340 28
  $tp = New-Object System.Windows.Forms.DateTimePicker
  $tp.Format = 'Custom'; $tp.CustomFormat = 'HH:mm'; $tp.ShowUpDown = $true
  $tp.Font = New-Object System.Drawing.Font('Segoe UI', 12)
  $tp.Location = Pt 380 ($y - 2); $tp.Size = Sz 96 30
  $tp.Value = (Get-Date).Date + [datetime]::ParseExact([string]$d.t, 'H:mm', $inv).TimeOfDay
  $tx = New-Object System.Windows.Forms.TextBox
  $tx.Text = [string]$d.msg; $tx.Location = Pt 40 ($y + 30); $tx.Size = Sz 560 26
  $bt = New-Object System.Windows.Forms.Button
  $bt.Text = 'Thử'; $bt.Location = Pt 500 ($y - 3); $bt.Size = Sz 100 32
  $bt.FlatStyle = 'Flat'; $bt.BackColor = $white; $bt.ForeColor = $pink
  $bt.FlatAppearance.BorderColor = [System.Drawing.Color]::FromArgb(247, 182, 214)
  $f.Controls.AddRange(@($cb, $tp, $tx, $bt))
  $rows[$d.id] = @{ cb = $cb; tp = $tp; tx = $tx }
  $bt.Tag = $d.id
  $bt.Add_Click({ param($s, $e) Start-Thu $s.Tag })
  $y += 74
}

[void](Lbl 'Kiểu nhắc học buổi tối:' 22 ($y + 4) 250 26 10.5 $false $plum)
$r1 = New-Object System.Windows.Forms.RadioButton
$r1.Text = 'Thông báo Windows (góc màn hình)'; $r1.ForeColor = $plum
$r1.Location = Pt 40 ($y + 30); $r1.Size = Sz 400 26; $r1.Checked = $true
$r2 = New-Object System.Windows.Forms.RadioButton
$r2.Text = 'Bảng nhắc to giữa màn hình'; $r2.ForeColor = $plum
$r2.Location = Pt 40 ($y + 56); $r2.Size = Sz 400 26
$f.Controls.AddRange(@($r1, $r2))
if ((Test-Path $cfg) -and ((Get-Content $cfg -Raw).Trim() -eq 'bang')) { $r2.Checked = $true }

$st = Lbl '' 22 ($y + 88) 600 26 10 $true $pink

function Get-Items {
  $out = @()
  foreach ($d in (Read-NhacGio $PSScriptRoot)) {
    $r = $rows[$d.id]
    $d.on = [bool]$r.cb.Checked
    $d.t = $r.tp.Value.ToString('HH:mm', $inv)
    $d.msg = $r.tx.Text
    $out += $d
  }
  return $out
}
function Update-Status {
  $old = Get-ScheduledTask -TaskName 'OnTiengTrung_NhacHoc' -ErrorAction SilentlyContinue
  if ($old) { $st.Text = 'Đang bật ' + @($old.Triggers).Count + ' mốc nhắc trong ngày.' } else { $st.Text = 'Chưa bật nhắc.' }
}
function Save-Mode {
  $m = if ($r2.Checked) { 'bang' } else { 'toast' }
  Set-Content -Path $cfg -Value $m -Encoding ASCII
  $k = "HKCU:\Software\Classes\AppUserModelId\$appId"
  if (-not (Test-Path $k)) { New-Item -Path $k -Force | Out-Null }
  Set-ItemProperty -Path $k -Name 'DisplayName' -Value 'Halken nhắc Babie học tiếng Trung ♥'
  if (Test-Path $icon) { Set-ItemProperty -Path $k -Name 'IconUri' -Value $icon }
}
# Thu 1 muc ngay (luu lai noi dung dang go truoc, roi goi nhac_hoc.ps1 -Thu <id>)
function Start-Thu($id) {
  try {
    Save-NhacGio $PSScriptRoot (Get-Items); Save-Mode
    Start-Process -FilePath 'powershell.exe' -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-STA', '-WindowStyle', 'Hidden', '-File', ('"' + $ps1 + '"'), '-Thu', $id)
  } catch { [void][System.Windows.Forms.MessageBox]::Show("Không thử được: $($_.Exception.Message)", 'Lỗi') }
}
Update-Status

function New-Btn($text, $x, $y, $w, $primary) {
  $b = New-Object System.Windows.Forms.Button
  $b.Text = $text; $b.Location = Pt $x $y; $b.Size = Sz $w 42
  $b.FlatStyle = 'Flat'
  $b.Font = New-Object System.Drawing.Font('Segoe UI', 10, [System.Drawing.FontStyle]::Bold)
  $b.Cursor = [System.Windows.Forms.Cursors]::Hand
  if ($primary) { $b.BackColor = $pink; $b.ForeColor = $white; $b.FlatAppearance.BorderSize = 0 }
  else { $b.BackColor = $white; $b.ForeColor = $pink; $b.FlatAppearance.BorderColor = [System.Drawing.Color]::FromArgb(247, 182, 214) }
  $f.Controls.Add($b); return $b
}
$by = $y + 122
$bSave = New-Btn 'Lưu && bật nhắc ♥' 20 $by 205 $true
$bNoti = New-Btn 'Mở cài đặt thông báo' 235 $by 205 $false
$bOff  = New-Btn 'Tắt hết nhắc' 450 $by 170 $false
$f.ClientSize = Sz 640 ($by + 62)

$bSave.Add_Click({
  try {
    Save-Mode
    $its = Get-Items
    Save-NhacGio $PSScriptRoot $its
    $n = Register-NhacTask $PSScriptRoot $its
    Update-Status
    $tm = (@($its | Where-Object { $_.on } | ForEach-Object { $_.t }) -join ', ')
    [void][System.Windows.Forms.MessageBox]::Show("Xong rồi! Máy sẽ chào/nhắc bé lúc: $tm ♥`n`nBấm nút 'Thử' bên cạnh từng mốc để xem thử nha.`n(Nếu lúc đó máy tắt, mở máy lên sẽ nhắc bù nếu chưa quá lâu.)", 'Nhắc trong ngày')
  } catch {
    [void][System.Windows.Forms.MessageBox]::Show("Không cài được: $($_.Exception.Message)", 'Lỗi')
  }
})
$bNoti.Add_Click({ Start-Process 'ms-settings:notifications' })
$bOff.Add_Click({
  Unregister-ScheduledTask -TaskName 'OnTiengTrung_NhacHoc' -Confirm:$false -ErrorAction SilentlyContinue
  Update-Status
  [void][System.Windows.Forms.MessageBox]::Show('Đã tắt hết nhắc.', 'Nhắc trong ngày')
})

[void]$f.ShowDialog()
