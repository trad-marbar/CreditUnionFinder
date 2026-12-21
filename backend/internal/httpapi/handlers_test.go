package httpapi

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"

	"creditunionfinder/internal/db"
	"creditunionfinder/internal/seed"
	"creditunionfinder/internal/service"
	"creditunionfinder/internal/store"
)

func newTestHandler(t *testing.T) http.Handler {
	t.Helper()
	conn, err := db.Open(filepath.Join(t.TempDir(), "api.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { conn.Close() })
	if err := seed.Populate(conn, seed.Options{Seed: 1, CreditUnions: 15}); err != nil {
		t.Fatal(err)
	}
	svc := service.New(store.New(conn))
	return NewRouter(svc, Options{Version: "test", CORSOrigins: "http://localhost:5173", OpenAPIPath: "../../../contracts/openapi.yaml"})
}

func do(t *testing.T, h http.Handler, method, target string, headers map[string]string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(method, target, nil)
	for k, v := range headers {
		req.Header.Set(k, v)
	}
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	return rec
}

func TestHealthReturnsOK(t *testing.T) {
	h := newTestHandler(t)
	rec := do(t, h, "GET", "/api/v1/health", nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("status %d: %s", rec.Code, rec.Body.String())
	}
	var body map[string]string
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatal(err)
	}
	if body["status"] != "ok" || body["version"] != "test" {
		t.Fatalf("health inesperado: %v", body)
	}
}

func TestListReturnsEnvelope(t *testing.T) {
	h := newTestHandler(t)
	rec := do(t, h, "GET", "/api/v1/credit-unions?per_page=5", nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("status %d: %s", rec.Code, rec.Body.String())
	}
	var body struct {
		Data []map[string]any `json:"data"`
		Meta map[string]any   `json:"meta"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatal(err)
	}
	if len(body.Data) != 5 || body.Meta["total"].(float64) != 15 {
		t.Fatalf("envelope inesperado: itens=%d meta=%v", len(body.Data), body.Meta)
	}
}

func TestInvalidParamsReturn400WithDetails(t *testing.T) {
	h := newTestHandler(t)
	rec := do(t, h, "GET", "/api/v1/credit-unions?per_page=5000&sort=drop", nil)
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("esperava 400, veio %d", rec.Code)
	}
	if !strings.Contains(rec.Body.String(), `"per_page"`) || !strings.Contains(rec.Body.String(), `"sort"`) {
		t.Fatalf("detalhes ausentes: %s", rec.Body.String())
	}
}

func TestDetailNotFoundAndBadID(t *testing.T) {
	h := newTestHandler(t)
	if rec := do(t, h, "GET", "/api/v1/credit-unions/999999", nil); rec.Code != http.StatusNotFound {
		t.Fatalf("esperava 404, veio %d", rec.Code)
	}
	if rec := do(t, h, "GET", "/api/v1/credit-unions/abc", nil); rec.Code != http.StatusBadRequest {
		t.Fatalf("esperava 400 para id inválido, veio %d", rec.Code)
	}
}

func TestDetailOKAndSecurityHeaders(t *testing.T) {
	h := newTestHandler(t)
	rec := do(t, h, "GET", "/api/v1/credit-unions/1", nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("status %d", rec.Code)
	}
	if rec.Header().Get("X-Content-Type-Options") != "nosniff" {
		t.Error("cabeçalho nosniff ausente")
	}
	if rec.Header().Get("Cache-Control") != "no-store" {
		t.Error("cache-control ausente")
	}
}

func TestCORSOnlyForConfiguredOrigin(t *testing.T) {
	h := newTestHandler(t)
	ok := do(t, h, "GET", "/api/v1/health", map[string]string{"Origin": "http://localhost:5173"})
	if ok.Header().Get("Access-Control-Allow-Origin") != "http://localhost:5173" {
		t.Error("origem configurada deveria ser liberada")
	}
	other := do(t, h, "GET", "/api/v1/health", map[string]string{"Origin": "https://evil.example"})
	if other.Header().Get("Access-Control-Allow-Origin") != "" {
		t.Error("origem não configurada não deveria ser liberada")
	}
}

func TestMethodNotAllowed(t *testing.T) {
	h := newTestHandler(t)
	if rec := do(t, h, "POST", "/api/v1/credit-unions", nil); rec.Code != http.StatusMethodNotAllowed {
		t.Fatalf("esperava 405, veio %d", rec.Code)
	}
}

func TestOpenAPISpecServed(t *testing.T) {
	h := newTestHandler(t)
	rec := do(t, h, "GET", "/openapi.yaml", nil)
	if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), "openapi:") {
		t.Fatalf("contrato não servido: status %d", rec.Code)
	}
}
