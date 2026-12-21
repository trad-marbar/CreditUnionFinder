package service

import (
	"errors"
	"net/url"
	"testing"
)

func TestParseListDefaults(t *testing.T) {
	f, page, perPage, err := parseList(url.Values{})
	if err != nil {
		t.Fatalf("erro inesperado: %v", err)
	}
	if page != 1 || perPage != DefaultPerPage || f.Sort != "name" {
		t.Fatalf("defaults errados: page=%d per_page=%d sort=%s", page, perPage, f.Sort)
	}
}

func TestParseListRejectsBadInput(t *testing.T) {
	cases := map[string]url.Values{
		"per_page grande":        {"per_page": {"5000"}},
		"per_page zero":          {"per_page": {"0"}},
		"sort inválido":          {"sort": {"drop table"}},
		"estado inválido":        {"state": {"TEXAS"}},
		"idioma inválido":        {"language": {"../x"}},
		"categoria inválida":     {"product_category": {"crypto"}},
		"rating fora":            {"min_rating": {"6"}},
		"ativos invertidos":      {"min_assets": {"100"}, "max_assets": {"10"}},
		"parâmetro desconhecido": {"foo": {"bar"}},
		"distance sem coords":    {"sort": {"distance"}},
		"raio sem lat/lng":       {"radius_km": {"10"}},
		"lat fora":               {"lat": {"100"}, "lng": {"0"}, "radius_km": {"10"}},
		"page zero":              {"page": {"0"}},
		"número quebrado":        {"min_assets": {"12abc"}},
	}
	for name, q := range cases {
		t.Run(name, func(t *testing.T) {
			_, _, _, err := parseList(q)
			var verr *ValidationError
			if !errors.As(err, &verr) {
				t.Fatalf("esperava ValidationError, veio %v", err)
			}
		})
	}
}

func TestParseListAcceptsValidNearQuery(t *testing.T) {
	q := url.Values{
		"state":     {"tx"},
		"language":  {"es"},
		"lat":       {"32.78"},
		"lng":       {"-96.8"},
		"radius_km": {"100"},
		"sort":      {"distance"},
	}
	f, _, _, err := parseList(q)
	if err != nil {
		t.Fatalf("erro inesperado: %v", err)
	}
	if f.State != "TX" || f.Language != "es" || f.Near == nil || f.Near.RadiusKm != 100 {
		t.Fatalf("filtros não normalizados: %+v", f)
	}
}

func TestParseListSQLInjectionStringIsJustValue(t *testing.T) {
	// Texto com aspas é aceito como busca literal; o SQL usa placeholders.
	f, _, _, err := parseList(url.Values{"q": {"' OR 1=1 --"}})
	if err != nil {
		t.Fatalf("busca literal deveria ser aceita: %v", err)
	}
	if f.Query != "' OR 1=1 --" {
		t.Fatalf("query alterada: %q", f.Query)
	}
}
