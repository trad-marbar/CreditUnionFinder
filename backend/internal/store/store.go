// Package store concentra as consultas SQL. Toda entrada do usuário entra
// como parâmetro (?), nunca concatenada no texto da query.
package store

import (
	"database/sql"
	"errors"
)

var ErrNotFound = errors.New("registro não encontrado")

type Store struct {
	db *sql.DB
}

func New(db *sql.DB) *Store {
	return &Store{db: db}
}

func nullFloat(n sql.NullFloat64) *float64 {
	if !n.Valid {
		return nil
	}
	v := n.Float64
	return &v
}

func boolFromInt(i int) bool {
	return i != 0
}
