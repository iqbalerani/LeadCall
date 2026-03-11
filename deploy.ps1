param(
    [string]$ProjectId = "",
    [string]$Region = "",
    [string]$BackendService = "leadcall-backend",
    [string]$QueueName = "",
    [string]$SecretName = "gemini-api-key",
    [string]$BackendServiceAccountId = "leadcall-backend-sa",
    [string]$FirestoreDatabase = "",
    [switch]$SkipSmokeChecks
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

function Get-RequiredCommand {
    param([string]$Name)

    $command = Get-Command $Name -ErrorAction SilentlyContinue
    if (-not $command) {
        throw "Required command '$Name' is not installed or not on PATH."
    }
    return $command
}

function Invoke-Checked {
    param(
        [scriptblock]$Command,
        [string]$ErrorMessage
    )

    & $Command
    if ($LASTEXITCODE -ne 0) {
        throw $ErrorMessage
    }
}

function Invoke-Captured {
    param(
        [scriptblock]$Command,
        [string]$ErrorMessage
    )

    $output = & $Command
    if ($LASTEXITCODE -ne 0) {
        throw $ErrorMessage
    }
    return ($output | Out-String).Trim()
}

function Get-EnvValue {
    param(
        [string]$Path,
        [string]$Name
    )

    if (-not (Test-Path $Path)) {
        return ""
    }

    $pattern = "^\s*$([regex]::Escape($Name))=(.*)$"
    $match = Select-String -Path $Path -Pattern $pattern | Select-Object -First 1
    if (-not $match) {
        return ""
    }

    $value = $match.Matches[0].Groups[1].Value.Trim()
    return $value.Trim('"').Trim("'")
}

function Get-ConfigValue {
    param(
        [string]$Name,
        [string]$Default = ""
    )

    $paths = @(
        (Join-Path $PSScriptRoot "backend/.env"),
        (Join-Path $PSScriptRoot "backend/.env.example")
    )

    foreach ($path in $paths) {
        $value = Get-EnvValue -Path $path -Name $Name
        if ($value) {
            return $value
        }
    }

    return $Default
}

function Merge-CommaSeparatedValues {
    param([string[]]$Values)

    $merged = New-Object System.Collections.Generic.List[string]
    foreach ($value in $Values) {
        if (-not $value) {
            continue
        }
        foreach ($item in $value.Split(",")) {
            $trimmed = $item.Trim()
            if ($trimmed -and -not $merged.Contains($trimmed)) {
                [void]$merged.Add($trimmed)
            }
        }
    }
    return ($merged -join ",")
}

function Ensure-GcloudAuthentication {
    $activeAccount = Invoke-Captured -Command {
        gcloud auth list --filter=status:ACTIVE "--format=value(account)"
    } -ErrorMessage "Unable to query active gcloud auth."

    if (-not $activeAccount) {
        throw "No active gcloud account found. Run 'gcloud auth login' first."
    }

    try {
        $null = Invoke-Captured -Command {
            gcloud auth application-default print-access-token
        } -ErrorMessage "Application Default Credentials are not configured."
    }
    catch {
        throw "Application Default Credentials are not configured. Run 'gcloud auth application-default login' first."
    }
}

function Ensure-FirebaseAuthentication {
    $accounts = Invoke-Captured -Command {
        firebase login:list
    } -ErrorMessage "Unable to query Firebase authentication."

    if (-not $accounts -or $accounts -match "No authorized accounts") {
        throw "No active Firebase login found. Run 'firebase login' first."
    }
}

function Ensure-ProjectServices {
    param([string]$ProjectId)

    $services = @(
        "run.googleapis.com",
        "cloudbuild.googleapis.com",
        "firestore.googleapis.com",
        "cloudtasks.googleapis.com",
        "secretmanager.googleapis.com",
        "firebase.googleapis.com",
        "firebasehosting.googleapis.com",
        "serviceusage.googleapis.com",
        "iam.googleapis.com",
        "cloudresourcemanager.googleapis.com",
        "containerregistry.googleapis.com"
    )

    Invoke-Checked -Command {
        gcloud services enable @services --project $ProjectId
    } -ErrorMessage "Failed to enable required Google Cloud services."
}

function Ensure-FirestoreDatabase {
    param(
        [string]$ProjectId,
        [string]$Region,
        [string]$DatabaseName
    )

    & gcloud firestore databases describe --project $ProjectId --database $DatabaseName 2>$null | Out-Null
    if ($LASTEXITCODE -eq 0) {
        return
    }

    Invoke-Checked -Command {
        gcloud firestore databases create --project $ProjectId --database $DatabaseName --location $Region --type firestore-native
    } -ErrorMessage "Failed to create Firestore database '$DatabaseName'. Ensure billing is enabled on the project."
}

function Ensure-CloudTasksQueue {
    param(
        [string]$ProjectId,
        [string]$Region,
        [string]$QueueName
    )

    & gcloud tasks queues describe $QueueName --location $Region --project $ProjectId 2>$null | Out-Null
    if ($LASTEXITCODE -eq 0) {
        return
    }

    Invoke-Checked -Command {
        gcloud tasks queues create $QueueName --location $Region --project $ProjectId
    } -ErrorMessage "Failed to create Cloud Tasks queue '$QueueName'."
}

function Ensure-SecretVersion {
    param(
        [string]$ProjectId,
        [string]$SecretName,
        [string]$SecretValue
    )

    if (-not $SecretValue -or $SecretValue -in @("replace-me", "your-gemini-api-key")) {
        throw "GEMINI_API_KEY is missing from backend/.env. Add the real key before deploying."
    }

    & gcloud secrets describe $SecretName --project $ProjectId 2>$null | Out-Null
    if ($LASTEXITCODE -ne 0) {
        Invoke-Checked -Command {
            gcloud secrets create $SecretName --replication-policy automatic --project $ProjectId
        } -ErrorMessage "Failed to create Secret Manager secret '$SecretName'."
    }

    $tempFile = [System.IO.Path]::GetTempFileName()
    try {
        Set-Content -Path $tempFile -Value $SecretValue -NoNewline
        Invoke-Checked -Command {
            gcloud secrets versions add $SecretName --data-file $tempFile --project $ProjectId
        } -ErrorMessage "Failed to upload a new version for secret '$SecretName'."
    }
    finally {
        Remove-Item $tempFile -ErrorAction SilentlyContinue
    }
}

function Ensure-ServiceAccount {
    param(
        [string]$ProjectId,
        [string]$ServiceAccountId
    )

    $serviceAccountEmail = "$ServiceAccountId@$ProjectId.iam.gserviceaccount.com"
    & gcloud iam service-accounts describe $serviceAccountEmail --project $ProjectId 2>$null | Out-Null
    if ($LASTEXITCODE -ne 0) {
        Invoke-Checked -Command {
            gcloud iam service-accounts create $ServiceAccountId --display-name "LeadCall backend runtime" --project $ProjectId
        } -ErrorMessage "Failed to create service account '$ServiceAccountId'."
    }
    return $serviceAccountEmail
}

function Grant-ProjectRole {
    param(
        [string]$ProjectId,
        [string]$Member,
        [string]$Role
    )

    Invoke-Checked -Command {
        gcloud projects add-iam-policy-binding $ProjectId --member $Member --role $Role --quiet
    } -ErrorMessage "Failed to grant '$Role' to '$Member'."
}

function Grant-ServiceAccountUserRole {
    param(
        [string]$ProjectId,
        [string]$ServiceAccountEmail,
        [string]$Member
    )

    Invoke-Checked -Command {
        gcloud iam service-accounts add-iam-policy-binding $ServiceAccountEmail --member $Member --role roles/iam.serviceAccountUser --project $ProjectId --quiet
    } -ErrorMessage "Failed to allow '$Member' to use service account '$ServiceAccountEmail'."
}

function Grant-SecretAccess {
    param(
        [string]$ProjectId,
        [string]$SecretName,
        [string]$Member
    )

    Invoke-Checked -Command {
        gcloud secrets add-iam-policy-binding $SecretName --member $Member --role roles/secretmanager.secretAccessor --project $ProjectId --quiet
    } -ErrorMessage "Failed to grant secret access for '$SecretName' to '$Member'."
}

function Ensure-FirebaseProject {
    param([string]$ProjectId)

    $output = cmd /c "firebase projects:addfirebase $ProjectId 2>&1"
    if ($LASTEXITCODE -eq 0) {
        return
    }

    $text = ($output | Out-String)
    if ($text -match "already" -or $text -match "is ready") {
        return
    }
}

function Ensure-FirebaseHostingSite {
    param([string]$ProjectId)

    $sitesOutput = Invoke-Captured -Command {
        firebase hosting:sites:list --project $ProjectId
    } -ErrorMessage "Unable to query Firebase Hosting sites for '$ProjectId'."

    if ($sitesOutput -match [regex]::Escape($ProjectId)) {
        return
    }

    $createOutput = cmd /c "firebase hosting:sites:create $ProjectId --project $ProjectId 2>&1"
    if ($LASTEXITCODE -eq 0) {
        return
    }

    $text = ($createOutput | Out-String)
    if ($text -match "already exists") {
        return
    }

    throw "Firebase Hosting site creation failed for '$ProjectId'."
}

function Ensure-CloudRunPublicAccess {
    param(
        [string]$ServiceName,
        [string]$Region
    )

    Invoke-Checked -Command {
        gcloud run services add-iam-policy-binding $ServiceName --region $Region --member "allUsers" --role "roles/run.invoker"
    } -ErrorMessage "Failed to make Cloud Run service '$ServiceName' publicly invokable."
}

function Write-ProductionFrontendEnv {
    param(
        [string]$BackendUrl,
        [string]$DemoApiKey
    )

    $envPath = Join-Path $PSScriptRoot "frontend/.env.production.local"
    $content = @(
        "VITE_API_BASE_URL=$BackendUrl"
        "VITE_APP_NAME=LeadCall"
        "VITE_DEMO_API_KEY=$DemoApiKey"
    ) -join [Environment]::NewLine
    Set-Content -Path $envPath -Value $content
    return $envPath
}

function Invoke-SmokeChecks {
    param(
        [string]$BackendUrl,
        [string]$FrontendUrl,
        [string]$DemoApiKey
    )

    $health = Invoke-RestMethod -Uri "$BackendUrl/health" -Method Get
    if ($health.status -ne "ok") {
        throw "Backend health check failed."
    }

    $dashboard = Invoke-RestMethod -Uri "$BackendUrl/api/dashboard/stats" -Method Get
    if (-not $dashboard) {
        throw "Dashboard stats check failed."
    }

    $frontendResponse = Invoke-WebRequest -Uri $FrontendUrl -Method Get -UseBasicParsing
    if ($frontendResponse.StatusCode -lt 200 -or $frontendResponse.StatusCode -ge 400) {
        throw "Frontend smoke check failed."
    }
}

Get-RequiredCommand -Name "gcloud" | Out-Null
Get-RequiredCommand -Name "firebase" | Out-Null
Get-RequiredCommand -Name "npm" | Out-Null

if (-not $ProjectId) {
    $ProjectId = Get-ConfigValue -Name "GOOGLE_CLOUD_PROJECT"
}
if (-not $ProjectId) {
    throw "Could not determine GOOGLE_CLOUD_PROJECT. Pass -ProjectId explicitly."
}

if (-not $Region) {
    $Region = Get-ConfigValue -Name "GOOGLE_CLOUD_REGION" -Default "us-central1"
}
if (-not $QueueName) {
    $QueueName = Get-ConfigValue -Name "CLOUD_TASKS_QUEUE" -Default "leadcall-queue"
}
if (-not $FirestoreDatabase) {
    $FirestoreDatabase = Get-ConfigValue -Name "FIRESTORE_DATABASE" -Default "(default)"
}

$geminiApiKey = Get-ConfigValue -Name "GEMINI_API_KEY"
$geminiLiveModel = Get-ConfigValue -Name "GEMINI_LIVE_MODEL" -Default "gemini-2.5-flash-native-audio-preview-12-2025"
$geminiProModel = Get-ConfigValue -Name "GEMINI_PRO_MODEL" -Default "gemini-2.5-flash"
$googleCalendarId = Get-ConfigValue -Name "GOOGLE_CALENDAR_ID" -Default "primary"
$secretKey = Get-ConfigValue -Name "SECRET_KEY"
$demoApiKey = Get-ConfigValue -Name "DEMO_API_KEY" -Default "leadcall-demo-2026"
$configuredCorsOrigins = Get-ConfigValue -Name "CORS_ORIGINS" -Default "http://localhost:5173"

if (-not $secretKey -or $secretKey -eq "replace-me-with-a-long-secret") {
    throw "SECRET_KEY is missing or still set to the example value in backend/.env."
}

Push-Location $PSScriptRoot
try {
    Ensure-GcloudAuthentication
    Ensure-FirebaseAuthentication

    Invoke-Checked -Command {
        gcloud config set project $ProjectId
    } -ErrorMessage "Failed to set the active gcloud project to '$ProjectId'."

    Ensure-ProjectServices -ProjectId $ProjectId
    Ensure-FirestoreDatabase -ProjectId $ProjectId -Region $Region -DatabaseName $FirestoreDatabase
    Ensure-CloudTasksQueue -ProjectId $ProjectId -Region $Region -QueueName $QueueName
    Ensure-SecretVersion -ProjectId $ProjectId -SecretName $SecretName -SecretValue $geminiApiKey

    $backendServiceAccountEmail = Ensure-ServiceAccount -ProjectId $ProjectId -ServiceAccountId $BackendServiceAccountId
    $backendMember = "serviceAccount:$backendServiceAccountEmail"
    Grant-ProjectRole -ProjectId $ProjectId -Member $backendMember -Role "roles/datastore.user"
    Grant-ProjectRole -ProjectId $ProjectId -Member $backendMember -Role "roles/cloudtasks.enqueuer"
    Grant-SecretAccess -ProjectId $ProjectId -SecretName $SecretName -Member $backendMember

    $projectNumber = Invoke-Captured -Command {
        gcloud projects describe $ProjectId "--format=value(projectNumber)"
    } -ErrorMessage "Failed to resolve project number for '$ProjectId'."
    $cloudBuildServiceAccount = "serviceAccount:$projectNumber@cloudbuild.gserviceaccount.com"
    Grant-ProjectRole -ProjectId $ProjectId -Member $cloudBuildServiceAccount -Role "roles/run.admin"
    Grant-ServiceAccountUserRole -ProjectId $ProjectId -ServiceAccountEmail $backendServiceAccountEmail -Member $cloudBuildServiceAccount

    $backendUrlPlaceholder = "https://placeholder.invalid"
    $substitutions = @(
        "_REGION=$Region",
        "_SERVICE_NAME=$BackendService",
        "_QUEUE_NAME=$QueueName",
        "_FIRESTORE_DATABASE=$FirestoreDatabase",
        "_GEMINI_LIVE_MODEL=$geminiLiveModel",
        "_GEMINI_PRO_MODEL=$geminiProModel",
        "_GOOGLE_CALENDAR_ID=$googleCalendarId",
        "_SECRET_KEY=$secretKey",
        "_DEMO_API_KEY=$demoApiKey",
        "_BACKEND_URL=$backendUrlPlaceholder",
        "_SECRET_NAME=$SecretName",
        "_BACKEND_SERVICE_ACCOUNT=$backendServiceAccountEmail"
    ) -join ","

    Invoke-Checked -Command {
        gcloud builds submit --config infrastructure/cloudbuild.yaml --substitutions $substitutions .
    } -ErrorMessage "Cloud Build failed while deploying the backend."

    $backendUrl = Invoke-Captured -Command {
        gcloud run services describe $BackendService --region $Region "--format=value(status.url)"
    } -ErrorMessage "Cloud Run deployed, but no backend URL was returned."

    $frontendOrigin = "https://$ProjectId.web.app"
    $frontendAltOrigin = "https://$ProjectId.firebaseapp.com"
    $corsOrigins = Merge-CommaSeparatedValues -Values @(
        $configuredCorsOrigins,
        $frontendOrigin,
        $frontendAltOrigin
    )

    Invoke-Checked -Command {
        gcloud run services update $BackendService --region $Region --quiet --update-env-vars "^@@^BACKEND_URL=$backendUrl@@CORS_ORIGINS=$corsOrigins"
    } -ErrorMessage "Failed to update BACKEND_URL and CORS_ORIGINS on Cloud Run."

    Ensure-CloudRunPublicAccess -ServiceName $BackendService -Region $Region

    $frontendEnvPath = Write-ProductionFrontendEnv -BackendUrl $backendUrl -DemoApiKey $demoApiKey

    Push-Location (Join-Path $PSScriptRoot "frontend")
    try {
        Invoke-Checked -Command {
            firebase use $ProjectId
        } -ErrorMessage "Failed to select Firebase project '$ProjectId'."

        Ensure-FirebaseProject -ProjectId $ProjectId
        Ensure-FirebaseHostingSite -ProjectId $ProjectId

        Invoke-Checked -Command {
            npm ci
        } -ErrorMessage "Frontend dependency install failed."

        Invoke-Checked -Command {
            npm run build
        } -ErrorMessage "Frontend build failed."

        Invoke-Checked -Command {
            firebase deploy --only hosting
        } -ErrorMessage "Firebase Hosting deploy failed."
    }
    finally {
        Pop-Location
    }

    if (-not $SkipSmokeChecks) {
        Invoke-SmokeChecks -BackendUrl $backendUrl -FrontendUrl $frontendOrigin -DemoApiKey $demoApiKey
    }

    Write-Host ""
    Write-Host "LeadCall deployment complete."
    Write-Host "Frontend URL: $frontendOrigin"
    Write-Host "Frontend alt URL: $frontendAltOrigin"
    Write-Host "Backend URL: $backendUrl"
    Write-Host "Runtime service account: $backendServiceAccountEmail"
    Write-Host "Frontend env written to: $frontendEnvPath"
}
finally {
    Pop-Location
}
