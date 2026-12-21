package httpapi

import (
	"net/http"
	"os"
	"strconv"

	"creditunionfinder/internal/service"
)

type handlers struct {
	svc     *service.Service
	version string
	openapi string // caminho do openapi.yaml no disco
}

type listEnvelope struct {
	Data any `json:"data"`
}

func (h *handlers) health(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok", "version": h.version})
}

func (h *handlers) listCreditUnions(w http.ResponseWriter, r *http.Request) {
	res, err := h.svc.List(r.Context(), r.URL.Query())
	if err != nil {
		writeServiceError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, res)
}

func (h *handlers) getCreditUnion(w http.ResponseWriter, r *http.Request) {
	id, ok := parseID(w, r)
	if !ok {
		return
	}
	detail, err := h.svc.Detail(r.Context(), id)
	if err != nil {
		writeServiceError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"data": detail})
}

func (h *handlers) listBranches(w http.ResponseWriter, r *http.Request) {
	id, ok := parseID(w, r)
	if !ok {
		return
	}
	branches, err := h.svc.Branches(r.Context(), id, r.URL.Query())
	if err != nil {
		writeServiceError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, listEnvelope{Data: branches})
}

func (h *handlers) facets(w http.ResponseWriter, r *http.Request) {
	f, err := h.svc.Facets(r.Context())
	if err != nil {
		writeServiceError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"data": f})
}

func (h *handlers) openAPISpec(w http.ResponseWriter, _ *http.Request) {
	body, err := os.ReadFile(h.openapi)
	if err != nil {
		writeError(w, http.StatusNotFound, "not_found", "Contrato da API não encontrado.", nil)
		return
	}
	w.Header().Set("Content-Type", "application/yaml; charset=utf-8")
	_, _ = w.Write(body)
}

// parseID lê o path param {id}; responde 400 se não for inteiro positivo.
func parseID(w http.ResponseWriter, r *http.Request) (int64, bool) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil || id <= 0 {
		writeError(w, http.StatusBadRequest, "invalid_parameters", "Há parâmetros inválidos.",
			map[string]string{"id": "deve ser um inteiro positivo"})
		return 0, false
	}
	return id, true
}
