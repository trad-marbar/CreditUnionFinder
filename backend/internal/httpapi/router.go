// Package httpapi expõe a API REST v1 em net/http.
package httpapi

import (
	"net/http"
	"time"

	"creditunionfinder/internal/service"
)

type Options struct {
	Version     string
	CORSOrigins string
	OpenAPIPath string
	Timeout     time.Duration
}

// NewRouter monta as rotas e a cadeia de middlewares.
// Ordem (de fora para dentro): CORS → log → recover → headers → rotas.
func NewRouter(svc *service.Service, opt Options) http.Handler {
	h := &handlers{svc: svc, version: opt.Version, openapi: opt.OpenAPIPath}

	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/v1/health", h.health)
	mux.HandleFunc("GET /api/v1/credit-unions", h.listCreditUnions)
	mux.HandleFunc("GET /api/v1/credit-unions/{id}", h.getCreditUnion)
	mux.HandleFunc("GET /api/v1/credit-unions/{id}/branches", h.listBranches)
	mux.HandleFunc("GET /api/v1/facets", h.facets)
	mux.HandleFunc("GET /openapi.yaml", h.openAPISpec)

	var handler http.Handler = securityHeaders(mux)
	handler = recoverPanic(handler)
	if opt.Timeout > 0 {
		handler = http.TimeoutHandler(handler, opt.Timeout, `{"error":{"code":"timeout","message":"Tempo esgotado."}}`)
	}
	handler = requestLog(handler)
	handler = cors(opt.CORSOrigins)(handler)
	return handler
}
