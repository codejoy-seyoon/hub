$ErrorActionPreference = 'Stop'
$taskName = 'BNI_Korea_Statistics_Forward'
if (Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue) {
    throw '전달 작업이 이미 있습니다. 기존 설정을 검토한 뒤 변경하세요.'
}
$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$runtime = Join-Path $PSScriptRoot 'runtime'
$before = @{}
foreach ($existing in @('BNI_Korea_DailyStats','BNI_Korea_DailyStats_CatchUp')) {
    $before[$existing] = Export-ScheduledTask -TaskName $existing
    [IO.File]::WriteAllText((Join-Path $runtime ($existing + '-before-forward.xml')),$before[$existing])
}
$python = 'C:\Python314\pythonw.exe'
if (-not (Test-Path -LiteralPath $python)) { throw '기존 Python 실행기를 찾지 못했습니다.' }
$script = Join-Path $PSScriptRoot 'forward_verified_result.py'
$user = [Security.Principal.WindowsIdentity]::GetCurrent().Name
$action = New-ScheduledTaskAction -Execute $python -Argument ('"' + $script + '"') -WorkingDirectory $projectRoot
$triggers = @(
    (New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes 5)),
    (New-ScheduledTaskTrigger -AtLogOn -User $user)
)
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 2) -MultipleInstances IgnoreNew -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)
$principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $triggers -Settings $settings -Principal $principal -Description '기존 CMS 집계 완료 결과만 Cloudflare에 추가 전달. 기존 집계·CMS·알림 수정 없음.' | Out-Null
foreach ($existing in $before.Keys) {
    if ((Export-ScheduledTask -TaskName $existing) -cne $before[$existing]) { throw "기존 예약 설정이 달라졌습니다: $existing" }
}
Write-Output '추가 전달 작업 등록 완료. 기존 예약작업 2개 XML 동일 확인.'
