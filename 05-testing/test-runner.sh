#!/bin/bash
# test-runner.sh - 全面系统测试执行脚本

set -e

echo "=========================================="
echo "CloudAffiliate Tracker - 全面系统测试"
echo "=========================================="
echo ""

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# 测试计数器
TOTAL_TESTS=0
PASSED_TESTS=0
FAILED_TESTS=0

# 测试函数
run_test() {
    local test_name=$1
    local test_command=$2
    
    TOTAL_TESTS=$((TOTAL_TESTS + 1))
    echo -n "Testing: $test_name ... "
    
    if eval $test_command > /dev/null 2>&1; then
        echo -e "${GREEN}PASSED${NC}"
        PASSED_TESTS=$((PASSED_TESTS + 1))
        return 0
    else
        echo -e "${RED}FAILED${NC}"
        FAILED_TESTS=$((FAILED_TESTS + 1))
        return 1
    fi
}

# 启动本地开发服务器
echo "[1/5] 启动本地开发服务器..."
cd /Users/isuye/Documents/affiliate-tracker-team/02-development

# 检查wrangler是否安装
if ! command -v wrangler &> /dev/null; then
    echo -e "${RED}Error: wrangler not found. Please install wrangler.${NC}"
    exit 1
fi

# 启动D1本地数据库
echo "  - 初始化D1数据库..."
wrangler d1 execute cat-tracker-db --local --file=./src/db/migrations/0001_initial.sql --file=./src/db/migrations/0002_precompute_tables.sql || true

# 启动Workers开发服务器（后台）
echo "  - 启动Workers开发服务器..."
wrangler dev --local &
WORKERS_PID=$!
sleep 5

# 等待服务器启动
echo "  - 等待服务器启动..."
for i in {1..30}; do
    if curl -s http://localhost:8787/health > /dev/null; then
        echo -e "${GREEN}  - 服务器已启动${NC}"
        break
    fi
    sleep 1
done

echo ""
echo "=========================================="
echo "[2/5] 健康检查测试"
echo "=========================================="

run_test "Health Check" "curl -s http://localhost:8787/health | grep -q 'healthy'"
run_test "API Version" "curl -s http://localhost:8787/health | grep -q 'v1'"

echo ""
echo "=========================================="
echo "[3/5] Campaign API测试"
echo "=========================================="

# 创建测试Campaign
CAMPAIGN_RESPONSE=$(curl -s -X POST http://localhost:8787/api/campaigns \
  -H "Content-Type: application/json" \
  -d '{"name":"Test Campaign","type":"redirect"}')

CAMPAIGN_ID=$(echo $CAMPAIGN_RESPONSE | grep -o '"id":[0-9]*' | cut -d':' -f2)

run_test "Create Campaign" "[ ! -z '$CAMPAIGN_ID' ]"
run_test "Get Campaign List" "curl -s http://localhost:8787/api/campaigns | grep -q 'campaigns'"
run_test "Get Campaign Detail" "curl -s http://localhost:8787/api/campaigns/$CAMPAIGN_ID | grep -q 'Test Campaign'"

echo ""
echo "=========================================="
echo "[4/5] 跟踪功能测试"
echo "=========================================="

# 获取Campaign slug
CAMPAIGN_SLUG=$(curl -s http://localhost:8787/api/campaigns/$CAMPAIGN_ID | grep -o '"slug":"[^"]*"' | cut -d'"' -f4)

run_test "Click Tracking" "curl -s -o /dev/null -w '%{http_code}' http://localhost:8787/click/$CAMPAIGN_SLUG | grep -q '302'"
run_test "Click with Params" "curl -s 'http://localhost:8787/click/$CAMPAIGN_SLUG?utm_source=test' | grep -q 'subid'"

echo ""
echo "=========================================="
echo "[5/5] 报表功能测试"
echo "=========================================="

run_test "Daily Report" "curl -s 'http://localhost:8787/api/reports?from=2024-01-01&to=2024-01-31' | grep -q 'data'"
run_test "Campaign Stats" "curl -s http://localhost:8787/api/reports/stats | grep -q 'clicks'"

echo ""
echo "=========================================="
echo "性能测试"
echo "=========================================="

# API响应时间测试
echo "Testing API response times..."

RESPONSE_TIME=$(curl -s -o /dev/null -w '%{time_total}' http://localhost:8787/api/campaigns)
echo "  - GET /api/campaigns: ${RESPONSE_TIME}s"

if (( $(echo "$RESPONSE_TIME < 0.2" | bc -l) )); then
    echo -e "  ${GREEN}PASSED${NC} (< 200ms)"
    PASSED_TESTS=$((PASSED_TESTS + 1))
else
    echo -e "  ${RED}FAILED${NC} (> 200ms)"
    FAILED_TESTS=$((FAILED_TESTS + 1))
fi
TOTAL_TESTS=$((TOTAL_TESTS + 1))

echo ""
echo "=========================================="
echo "测试结果汇总"
echo "=========================================="
echo -e "总测试数: $TOTAL_TESTS"
echo -e "通过: ${GREEN}$PASSED_TESTS${NC}"
echo -e "失败: ${RED}$FAILED_TESTS${NC}"
echo -e "通过率: $(echo "scale=2; $PASSED_TESTS * 100 / $TOTAL_TESTS" | bc)%"

# 清理
kill $WORKERS_PID 2>/dev/null || true

echo ""
if [ $FAILED_TESTS -eq 0 ]; then
    echo -e "${GREEN}所有测试通过!${NC}"
    exit 0
else
    echo -e "${RED}存在失败的测试，请检查。${NC}"
    exit 1
fi
