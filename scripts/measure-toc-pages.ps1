# Measure TOC page numbers: open the generated .docx in the local Word,
# collect the page of every level-1 heading, print a JSON map.
# Usage: powershell -File scripts/measure-toc-pages.ps1 -Path docs/guide.docx
param(
    [Parameter(Mandatory = $true)]
    [string]$Path
)

$ErrorActionPreference = 'Stop'
$full = (Resolve-Path -LiteralPath $Path).Path

$word = New-Object -ComObject Word.Application
$word.Visible = $false
$word.DisplayAlerts = 0

try {
    $doc = $word.Documents.Open($full, [ref]$false, [ref]$true)
    $doc.Repaginate()

    $result = [ordered]@{}
    foreach ($p in $doc.Paragraphs) {
        $text = $p.Range.Text.Trim()
        # Level-1 headings start with a CJK numeral and use 16pt.
        if ($text -match '^\p{IsCJKUnifiedIdeographs}+、' -and [Math]::Round($p.Range.Font.Size, 0) -eq 16) {
            $result[$text] = $doc.Range($p.Range.Start, $p.Range.Start).Information(3)
        }
    }

    $total = $doc.ComputeStatistics(2)
    $doc.Close([ref]$false)
}
finally {
    $word.Quit()
    [void][Runtime.InteropServices.Marshal]::ReleaseComObject($word)
}

$result | ConvertTo-Json
Write-Output "TOTAL_PAGES=$total"
