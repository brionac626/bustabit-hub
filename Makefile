.PHONY: validate serve-dashboard

HUB_VEC := specs/game-math-and-vectors.json
BACKEND_VEC := ../bustabit-backend/internal/fairness/testdata/game-math-and-vectors.json
FRONTEND_VEC := ../bustabit-frontend/tests/fixtures/game-math-and-vectors.json

validate:
	@echo "==> Checking JSON syntax..."
	@node -e 'JSON.parse(require("fs").readFileSync("specs/game-math-and-vectors.json","utf8")); JSON.parse(require("fs").readFileSync("dashboard/progress.json","utf8")); console.log("JSON OK");'
	@echo "==> Checking dashboard JS syntax and FALLBACK_DATA parity..."
	@node --check dashboard/app.js
	@node -e 'const fs=require("fs"),vm=require("vm"); const p=JSON.parse(fs.readFileSync("dashboard/progress.json","utf8")); const a=fs.readFileSync("dashboard/app.js","utf8"); const m=a.match(/^  const FALLBACK_DATA = (\{[\s\S]*?^  \});/m); if(!m) throw new Error("FALLBACK_DATA not found"); const f=vm.runInNewContext("("+m[1]+")"); if(JSON.stringify(f)!==JSON.stringify(p)) throw new Error("FALLBACK_DATA mismatch with progress.json"); console.log("FALLBACK_DATA OK:", p.project.overallProgressPct + "%");'
	@echo "==> Checking shell script syntax..."
	@bash -n prod-quickstart/scripts/prod-preflight.sh prod-quickstart/scripts/demo-smoke.sh
	@echo "==> Checking OpenAPI & prod-quickstart YAML syntax..."
	@ruby -ryaml -e 'data = YAML.safe_load(File.read("specs/api-openapi.yaml"), aliases: true); raise "expected OpenAPI 3.1" unless data["openapi"].to_s.start_with?("3.1"); raise "missing paths" unless data["paths"].is_a?(Hash) && !data["paths"].empty?; puts "YAML OK: #{data["openapi"]} paths: #{data["paths"].size}"; %w[prod-quickstart/docker-compose.demo.yml prod-quickstart/docker-compose.prod.yml prod-quickstart/demo/merchants.demo.yaml prod-quickstart/monitoring/prometheus.yml prod-quickstart/monitoring/grafana/provisioning/datasources/prometheus.yml].each { |f| YAML.safe_load(File.read(f), aliases: true); puts "YAML OK: #{f}" }'
	@echo "==> Checking cross-repo golden test vector parity..."
	@H=$$(sha256sum "$(HUB_VEC)" | awk '{print $$1}'); \
	if [ -f "$(BACKEND_VEC)" ]; then \
		B=$$(sha256sum "$(BACKEND_VEC)" | awk '{print $$1}'); \
		test "$$H" = "$$B" || (echo "MISMATCH backend vector: $$H vs $$B" && exit 1); \
		echo "Backend vector match: $$B"; \
	fi; \
	if [ -f "$(FRONTEND_VEC)" ]; then \
		F=$$(sha256sum "$(FRONTEND_VEC)" | awk '{print $$1}'); \
		test "$$H" = "$$F" || (echo "MISMATCH frontend vector: $$H vs $$F" && exit 1); \
		echo "Frontend vector match: $$F"; \
	fi
	@echo "==> All hub validations passed."

serve-dashboard:
	@echo "Serving dashboard at http://localhost:4173"
	@python3 -m http.server 4173 --directory dashboard
