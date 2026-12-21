package httpapi

import (
	"encoding/json"
	"errors"
	"log"
	"net/http"

	"creditunionfinder/internal/service"
	"creditunionfinder/internal/store"
)

type apiError struct {
	Error errorBody `json:"error"`
}

type errorBody struct {
	Code    string            `json:"code"`
	Message string            `json:"message"`
	Details map[string]string `json:"details,omitempty"`
}

func writeJSON(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(body); err != nil {
		log.Printf("erro ao escrever resposta: %v", err)
	}
}

func writeError(w http.ResponseWriter, status int, code, message string, details map[string]string) {
	writeJSON(w, status, apiError{Error: errorBody{Code: code, Message: message, Details: details}})
}

// writeServiceError traduz erros de domínio em respostas HTTP.
// Erros internos viram mensagem genérica; o detalhe vai só para o log.
func writeServiceError(w http.ResponseWriter, err error) {
	var verr *service.ValidationError
	switch {
	case errors.As(err, &verr):
		writeError(w, http.StatusBadRequest, "invalid_parameters", "Há parâmetros inválidos.", verr.Fields)
	case errors.Is(err, store.ErrNotFound):
		writeError(w, http.StatusNotFound, "not_found", "Registro não encontrado.", nil)
	default:
		log.Printf("erro interno: %v", err)
		writeError(w, http.StatusInternalServerError, "internal_error", "Erro interno. Tente novamente.", nil)
	}
}
