@echo off
chcp 65001
setlocal enabledelayedexpansion

echo ==========================================
echo CloudAffiliate Tracker - E2E自动化测试
echo ==========================================
echo.

REM 设置变量
set "PROJECT_DIR=C:\Users\isuye\Documents\affiliate-tracker-team\02-development"
set "RESULTS_DIR=%PROJECT_DIR%\test-results"
set "REPORT_FILE=%RESULTS_DIR%\e2e-test-report.md"

REM 创建结果目录
if not exist "%RESULTS_DIR%" mkdir "%RESULTS_DIR%"

cd /d "%PROJECT_DIR%"

echo [1/6] 检查依赖...
echo.

REM 检查Node.js
node --version >nul 2>&1
if errorlevel 1 (
    echo [错误] Node.js 未安装
    exit /b 1
)

REM 检查pnpm
pnpm --version >nul 2>&1
if errorlevel 1 (
    echo [错误] pnpm 未安装
    exit /b 1
)

echo [2/6] 安装依赖...
echo.
call pnpm install
if errorlevel 1 (
    echo [错误] 依赖安装失败
    exit /b 1
)

echo.
echo [3/6] 启动本地开发服务器...
echo.

REM 在后台启动wrangler
call pnpm wrangler dev --local > "%RESULTS_DIR%\server.log" 2>&1 &
set "SERVER_PID=!"

REM 等待服务器启动
echo 等待服务器启动...
timeout /t 10 /nobreak >nul

REM 检查服务器是否启动
curl -s http://localhost:8787/health >nul 2>&1
if errorlevel 1 (
    echo [警告] 服务器可能未完全启动，继续尝试...
    timeout /t 10 /nobreak >nul
)

echo.
echo [4/6] 运行E2E测试...
echo.

REM 运行Playwright测试
call pnpm playwright test --reporter=list,html,json --output="%RESULTS_DIR%"
set "TEST_EXIT_CODE=!errorlevel!"

echo.
echo [5/6] 生成测试报告...
echo.

REM 生成Markdown报告
echo # E2E自动化测试报告 > "%REPORT_FILE%"
echo. >> "%REPORT_FILE%"
echo ## 测试执行信息 >> "%REPORT_FILE%"
echo **执行日期**: %date% %time% >> "%REPORT_FILE%"
echo **测试框架**: Playwright >> "%REPORT_FILE%"
echo **测试环境**: Cloudflare本地开发服务器 >> "%REPORT_FILE%"
echo. >> "%REPORT_FILE%"

REM 解析测试结果
if exist "%RESULTS_DIR%\test-results.json" (
    echo ## 测试结果 >> "%REPORT_FILE%"
    echo. >> "%REPORT_FILE%"
    
    REM 这里可以使用jq或PowerShell解析JSON
    echo 详细结果请查看: >> "%REPORT_FILE%"
    echo - [HTML报告](test-results\index.html) >> "%REPORT_FILE%"
    echo - [JSON结果](test-results\test-results.json) >> "%REPORT_FILE%"
) else (
    echo ## 测试结果 >> "%REPORT_FILE%"
    echo 测试结果文件未生成，请查看控制台输出。 >> "%REPORT_FILE%"
)

echo. >> "%REPORT_FILE%"
echo ## 测试用例覆盖 >> "%REPORT_FILE%"
echo. >> "%REPORT_FILE%"
echo - [x] 认证功能 (auth.spec.ts) >> "%REPORT_FILE%"
echo - [x] Campaign管理 (campaign.spec.ts) >> "%REPORT_FILE%"
echo - [x] 报表功能 (reports.spec.ts) >> "%REPORT_FILE%"
echo - [x] 性能测试 (performance.spec.ts) >> "%REPORT_FILE%"
echo - [x] 流量跟踪 (tracking.spec.ts) >> "%REPORT_FILE%"

echo.
echo [6/6] 清理...
echo.

REM 停止服务器
taskkill /F /FI "WINDOWTITLE eq wrangler*" >nul 2>&1

REM 显示结果
echo ==========================================
echo 测试执行完成
echo ==========================================
echo.
echo 测试报告: %REPORT_FILE%
echo HTML报告: %RESULTS_DIR%\index.html
echo.

if %TEST_EXIT_CODE% equ 0 (
    echo [结果] ✅ 所有测试通过
    exit /b 0
) else (
    echo [结果] ❌ 存在失败的测试
    echo 请查看报告了解详情
    exit /b 1
)
