// Package config lê as configurações do processo a partir de variáveis de ambiente.
package config

import (
	"os"
	"strconv"
)

type Config struct {
	Port        string
	DBPath      string
	CORSOrigins string // lista separada por vírgula; vazio = CORS desligado
	Version     string
}

func Load() Config {
	return Config{
		Port:        getEnv("PORT", "8080"),
		DBPath:      getEnv("DB_PATH", "data/creditunions.db"),
		CORSOrigins: getEnv("CORS_ORIGINS", ""),
		Version:     getEnv("APP_VERSION", "0.1.0"),
	}
}

func getEnv(key, fallback string) string {
	if v, ok := os.LookupEnv(key); ok && v != "" {
		return v
	}
	return fallback
}

// Int lê uma variável inteira; retorna fallback se ausente ou inválida.
func Int(key string, fallback int) int {
	v, err := strconv.Atoi(os.Getenv(key))
	if err != nil {
		return fallback
	}
	return v
}
