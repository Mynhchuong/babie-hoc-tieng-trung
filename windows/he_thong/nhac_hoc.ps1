# Nhac trong ngay: chao sang/trua/chieu (im lang) + nhac hoc tieng Trung toi. Task Scheduler goi theo nhac_gio.json, hien thong bao roi thoat ngay.
# KHONG con "nhac lai sau 10 phut": moi moc chi hien 1 lan.   -Thu <id>: hien thu 1 muc bat ke gio.
param([switch]$Bang, [string]$Thu)

$appId   = 'OnTiengTrung.NhacHoc'
$root    = Split-Path -Parent $PSScriptRoot
$html    = Join-Path $root 'On_Tieng_Trung.html'
$icon    = Join-Path $PSScriptRoot 'icon.png'
$cfg     = Join-Path $PSScriptRoot 'che_do.txt'
. (Join-Path $PSScriptRoot 'nhac_chung.ps1')

$items = @(Read-NhacGio $PSScriptRoot)
if ($Thu) { $sel = $items | Where-Object { $_.id -eq $Thu } | Select-Object -First 1 }
else { $sel = Select-NhacHienTai $items (Get-Date) }
if (-not $sel) { exit 0 }
$tieuDe = [string]$sel.title
$phu    = [string]$sel.msg

function Register-App {
  # Dang ky ten + icon hien tren thong bao Windows
  $k = "HKCU:\Software\Classes\AppUserModelId\$appId"
  if (-not (Test-Path $k)) { New-Item -Path $k -Force | Out-Null }
  Set-ItemProperty -Path $k -Name 'DisplayName' -Value 'Halken nhắc Babie học tiếng Trung ♥'
  if (Test-Path $icon) { Set-ItemProperty -Path $k -Name 'IconUri' -Value $icon }
  Set-ItemProperty -Path $k -Name 'IconBackgroundColor' -Value 'FFE0218A'
}

function Show-Toast {
  Register-App
  [void][Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime]
  [void][Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime]
  $esc  = { param($t) [System.Security.SecurityElement]::Escape($t) }
  $uri  = & $esc ([System.Uri]::new($html).AbsoluteUri)
  $img  = & $esc ([System.Uri]::new($icon).AbsoluteUri)
  if ($sel.study) {
    # Nhac hoc: nut "Hoc ngay" mo app; co tieng; hien lau hon (khong ghim lai, khong nhac lai)
    $head = "<toast duration=`"long`" activationType=`"protocol`" launch=`"$uri`">"
    $audio = '<audio src="ms-winsoundevent:Notification.Default"/>'
    $actions = "<actions><action activationType=`"protocol`" arguments=`"$uri`" content=`"Học ngay ♥`"/></actions>"
  } else {
    # Chao theo gio: chi la loi chao, im lang (dang o cong ty), khong co nut
    $head = '<toast>'
    $audio = '<audio silent="true"/>'
    $actions = ''
  }
  $xmlText = @"
$head
  <visual>
    <binding template="ToastGeneric">
      <text>$(& $esc $tieuDe)</text>
      <text>$(& $esc $phu)</text>
      <image placement="appLogoOverride" hint-crop="circle" src="$img"/>
    </binding>
  </visual>
  $audio
  $actions
</toast>
"@
  $xml = New-Object Windows.Data.Xml.Dom.XmlDocument
  $xml.LoadXml($xmlText)
  $toast = [Windows.UI.Notifications.ToastNotification]::new($xml)
  [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($appId).Show($toast)
}

# ---------- Bang nhac to (du phong cho muc "nhac hoc" neu may khong hien thong bao) ----------
function Show-Bang {
  Add-Type -AssemblyName System.Windows.Forms
  Add-Type -AssemblyName System.Drawing
  [System.Windows.Forms.Application]::EnableVisualStyles()
  $pink  = [System.Drawing.Color]::FromArgb(224, 33, 138)
  $white = [System.Drawing.Color]::White
  $f = New-Object System.Windows.Forms.Form
  $f.Text = 'Giờ học tiếng Trung ♥'
  $f.ClientSize = New-Object System.Drawing.Size(500, 220)
  $f.StartPosition = 'CenterScreen'; $f.TopMost = $true
  $f.FormBorderStyle = 'FixedDialog'; $f.MaximizeBox = $false; $f.MinimizeBox = $false
  $f.BackColor = [System.Drawing.Color]::FromArgb(255, 240, 247)
  $f.Tag = 'skip'
  if (Test-Path $icon) {
    $pic = New-Object System.Windows.Forms.PictureBox
    $pic.Image = [System.Drawing.Image]::FromFile($icon)
    $pic.SizeMode = 'Zoom'
    $pic.Location = New-Object System.Drawing.Point(20, 22)
    $pic.Size = New-Object System.Drawing.Size(90, 90)
    $f.Controls.Add($pic)
  }
  $t1 = New-Object System.Windows.Forms.Label
  $t1.Text = $tieuDe
  $t1.Font = New-Object System.Drawing.Font('Segoe UI', 13, [System.Drawing.FontStyle]::Bold)
  $t1.ForeColor = $pink
  $t1.Location = New-Object System.Drawing.Point(124, 26)
  $t1.Size = New-Object System.Drawing.Size(366, 60)
  $f.Controls.Add($t1)
  $t2 = New-Object System.Windows.Forms.Label
  $t2.Text = $phu
  $t2.Font = New-Object System.Drawing.Font('Segoe UI', 10.5)
  $t2.ForeColor = [System.Drawing.Color]::FromArgb(90, 19, 64)
  $t2.Location = New-Object System.Drawing.Point(126, 88)
  $t2.Size = New-Object System.Drawing.Size(360, 50)
  $f.Controls.Add($t2)
  $mk = {
    param($text, $x, $w, $primary)
    $b = New-Object System.Windows.Forms.Button
    $b.Text = $text
    $b.Location = New-Object System.Drawing.Point($x, 155)
    $b.Size = New-Object System.Drawing.Size($w, 42)
    $b.FlatStyle = 'Flat'
    $b.Font = New-Object System.Drawing.Font('Segoe UI', 10, [System.Drawing.FontStyle]::Bold)
    if ($primary) { $b.BackColor = $pink; $b.ForeColor = $white; $b.FlatAppearance.BorderSize = 0 }
    else { $b.BackColor = $white; $b.ForeColor = $pink; $b.FlatAppearance.BorderColor = [System.Drawing.Color]::FromArgb(247, 182, 214) }
    $b
  }
  $b1 = & $mk 'Học ngay ♥' 20 220 $true
  $b3 = & $mk 'Để sau' 260 220 $false
  $b1.Add_Click({ $f.Tag = 'hoc'; $f.Close() })
  $b3.Add_Click({ $f.Tag = 'skip'; $f.Close() })
  $f.Controls.AddRange(@($b1, $b3))
  $f.Add_Shown({ $f.Activate() })
  [System.Media.SystemSounds]::Asterisk.Play()
  [void]$f.ShowDialog()
  $r = $f.Tag; $f.Dispose(); return $r
}

$cheDo = 'toast'
if (Test-Path $cfg) { $cheDo = (Get-Content $cfg -Raw).Trim() }
if ($Bang) { $cheDo = 'bang' }

# Loi chao theo gio: chi thong bao (khong bao gio hien bang to giua man hinh khi dang lam viec)
if (-not $sel.study) { try { Show-Toast } catch {}; exit 0 }
if ($cheDo -ne 'bang') {
  try { Show-Toast; exit 0 } catch { $cheDo = 'bang' }
}
$r = Show-Bang
if ($r -eq 'hoc' -and (Test-Path $html)) { Start-Process -FilePath $html }
