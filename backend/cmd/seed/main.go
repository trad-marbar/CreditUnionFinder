// Comando seed: recria o banco SQLite e o popula com dados mock.
//
// Uso: go run ./cmd/seed [-db data/creditunions.db] [-n 80] [-seed 42]
package main

import (
	"flag"
	"log"
	"os"
	"path/filepath"

	"creditunionfinder/internal/db"
	"creditunionfinder/internal/seed"
)

func main() {
	dbPath := flag.String("db", "data/creditunions.db", "caminho do arquivo SQLite")
	n := flag.Int("n", 80, "quantidade de credit unions mock")
	seedVal := flag.Int64("seed", 42, "seed do gerador (mesmo valor = mesmos dados)")
	flag.Parse()

	if err := os.MkdirAll(filepath.Dir(*dbPath), 0o755); err != nil {
		log.Fatalf("criar pasta do banco: %v", err)
	}
	// Recria o banco do zero para não duplicar dados.
	for _, suffix := range []string{"", "-wal", "-shm"} {
		if err := os.Remove(*dbPath + suffix); err != nil && !os.IsNotExist(err) {
			log.Fatalf("remover banco antigo: %v", err)
		}
	}

	conn, err := db.Open(*dbPath)
	if err != nil {
		log.Fatalf("abrir banco: %v", err)
	}
	defer conn.Close()

	if err := seed.Populate(conn, seed.Options{Seed: *seedVal, CreditUnions: *n}); err != nil {
		log.Fatalf("popular banco: %v", err)
	}

	var count int
	if err := conn.QueryRow(`SELECT COUNT(*) FROM credit_unions`).Scan(&count); err != nil {
		log.Fatalf("contar registros: %v", err)
	}
	log.Printf("seed concluído: %d credit unions em %s", count, *dbPath)
}
