// Comando server: sobe a API REST v1 sobre o banco SQLite mock.
//
// Variáveis de ambiente: PORT (8080), DB_PATH (data/creditunions.db),
// CORS_ORIGINS (vazio = desligado), OPENAPI_PATH (../contracts/openapi.yaml), APP_VERSION.
package main

import (
	"context"
	"errors"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"creditunionfinder/internal/config"
	"creditunionfinder/internal/db"
	"creditunionfinder/internal/httpapi"
	"creditunionfinder/internal/service"
	"creditunionfinder/internal/store"
)

func main() {
	cfg := config.Load()
	openapiPath := os.Getenv("OPENAPI_PATH")
	if openapiPath == "" {
		openapiPath = "../contracts/openapi.yaml"
	}

	conn, err := db.Open(cfg.DBPath)
	if err != nil {
		log.Fatalf("abrir banco: %v", err)
	}
	defer conn.Close()

	svc := service.New(store.New(conn))
	handler := httpapi.NewRouter(svc, httpapi.Options{
		Version:     cfg.Version,
		CORSOrigins: cfg.CORSOrigins,
		OpenAPIPath: openapiPath,
		Timeout:     10 * time.Second,
	})

	// Escuta só em localhost por padrão; o front em outra origem acessa via CORS.
	srv := &http.Server{
		Addr:              "127.0.0.1:" + cfg.Port,
		Handler:           handler,
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       10 * time.Second,
		WriteTimeout:      15 * time.Second,
		IdleTimeout:       60 * time.Second,
		MaxHeaderBytes:    16 << 10,
	}

	go func() {
		log.Printf("API em http://%s (banco: %s)", srv.Addr, cfg.DBPath)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatalf("servidor: %v", err)
		}
	}()

	stop := make(chan os.Signal, 1)
	signal.Notify(stop, os.Interrupt, syscall.SIGTERM)
	<-stop

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	if err := srv.Shutdown(ctx); err != nil {
		log.Printf("desligamento forçado: %v", err)
	}
}
